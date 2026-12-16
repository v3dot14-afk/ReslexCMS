package io.github.reslex.pim.data

import java.io.ByteArrayOutputStream
import java.nio.charset.Charset

/**
 * Определение кодировки импортируемых файлов и исправление «кракозябр».
 *
 * Поддерживаются UTF-8 (с BOM и без), UTF-16 LE/BE (с BOM и без), Windows-1251, KOI8-R и CP866,
 * в том числе **смешанные** файлы (часть строк в UTF-8, часть — в однобайтовой кодировке),
 * строки vCard/iCalendar, свёрнутые посреди многобайтного символа, и текст, уже испорченный
 * другим приложением: UTF-8, прочитанный как Windows-1251 («Р›СЃСЂ» → «Лср») или как Latin-1 («Ð›Ñ» → «Лс»).
 */
object Encodings {
    private val CP1251: Charset = Charset.forName("windows-1251")
    private val singleByte: List<Charset> = listOfNotNull(
        CP1251,
        runCatching { Charset.forName("KOI8-R") }.getOrNull(),
        runCatching { Charset.forName("IBM866") }.getOrNull(),
    )

    // ---------------- UTF-8 ----------------

    /** Длина корректной последовательности UTF-8 с позиции i или -1. */
    private fun utf8Len(b: ByteArray, i: Int, end: Int): Int {
        val c = b[i].toInt() and 0xFF
        val n = when {
            c < 0x80 -> return 1
            c in 0xC2..0xDF -> 2
            c in 0xE0..0xEF -> 3
            c in 0xF0..0xF4 -> 4
            else -> return -1
        }
        if (i + n > end) return -1
        for (k in 1 until n) if ((b[i + k].toInt() and 0xC0) != 0x80) return -1
        val c1 = b[i + 1].toInt() and 0xFF
        if (c == 0xE0 && c1 < 0xA0) return -1 // избыточная запись
        if (c == 0xED && c1 > 0x9F) return -1 // суррогаты
        if (c == 0xF0 && c1 < 0x90) return -1
        if (c == 0xF4 && c1 > 0x8F) return -1
        return n
    }

    fun isValidUtf8(b: ByteArray, from: Int = 0, to: Int = b.size): Boolean {
        var i = from
        while (i < to) {
            val n = utf8Len(b, i, to)
            if (n < 0) return false
            i += n
        }
        return true
    }

    private fun hasHighBytes(b: ByteArray, from: Int = 0, to: Int = b.size): Boolean {
        for (i in from until to) if (b[i] < 0) return true
        return false
    }

    // ---------------- однобайтовые кодировки ----------------

    /** Оценка «похожести на русский текст»: строчные буквы — основной признак верной кодировки. */
    private fun score(s: String): Int {
        var sc = 0
        for (ch in s) sc += when {
            ch.code < 0x80 -> 0
            ch in 'а'..'я' || ch == 'ё' -> 3
            ch in 'А'..'Я' || ch == 'Ё' -> 1
            ch == '«' || ch == '»' || ch == '№' || ch == '—' || ch == '–' || ch == '\u00A0' || ch == '…' -> 1
            ch in 'і'..'ї' || ch in 'Ѐ'..'Џ' || ch == 'ґ' || ch == 'Ґ' -> 0
            else -> -4
        }
        return sc
    }

    /** Самая вероятная однобайтовая кодировка кириллицы для фрагмента. */
    fun bestSingleByte(sample: ByteArray): Charset =
        singleByte.maxByOrNull { cs -> score(String(sample, cs)) } ?: CP1251

    /** Байты в заявленной кодировке; корректный многобайтный UTF-8 важнее заявленной (частая ошибка экспортёров). */
    fun decodeWith(bytes: ByteArray, declared: String?): String {
        if (!hasHighBytes(bytes)) return String(bytes, Charsets.US_ASCII)
        if (isValidUtf8(bytes)) return String(bytes, Charsets.UTF_8)
        val cs = declared?.trim('"', ' ', '\'')?.takeIf { it.isNotEmpty() && !it.equals("UTF-8", true) && !it.equals("UTF8", true) }
            ?.let { runCatching { Charset.forName(it) }.getOrNull() }
        return String(bytes, cs ?: bestSingleByte(bytes))
    }

    // ---------------- файл целиком ----------------

    /**
     * Текст файла импорта. [repair] — исправлять «кракозябры» (для vCard, iCalendar, CSV;
     * для резервной копии JSON не нужно).
     */
    fun decode(bytes: ByteArray, repair: Boolean = true): String {
        fun b(i: Int) = bytes[i].toInt() and 0xFF
        val text = when {
            bytes.size >= 3 && b(0) == 0xEF && b(1) == 0xBB && b(2) == 0xBF -> decodeUtf8Body(bytes.copyOfRange(3, bytes.size))
            bytes.size >= 2 && b(0) == 0xFF && b(1) == 0xFE -> String(bytes, 2, bytes.size - 2, Charsets.UTF_16LE)
            bytes.size >= 2 && b(0) == 0xFE && b(1) == 0xFF -> String(bytes, 2, bytes.size - 2, Charsets.UTF_16BE)
            else -> utf16WithoutBom(bytes) ?: decodeUtf8Body(bytes)
        }
        return if (repair) repairMojibake(text) else text
    }

    /** UTF-16 без BOM: много нулей на чётных или нечётных позициях. */
    private fun utf16WithoutBom(bytes: ByteArray): String? {
        val probe = minOf(bytes.size, 512)
        if (probe < 4) return null
        var evenZero = 0; var oddZero = 0
        for (i in 0 until probe) if (bytes[i].toInt() == 0) { if (i % 2 == 0) evenZero++ else oddZero++ }
        if (oddZero > probe / 4 && evenZero == 0) return String(bytes, Charsets.UTF_16LE)
        if (evenZero > probe / 4 && oddZero == 0) return String(bytes, Charsets.UTF_16BE)
        return null
    }

    private fun decodeUtf8Body(bytes0: ByteArray): String {
        if (isValidUtf8(bytes0)) return String(bytes0, Charsets.UTF_8)
        // vCard/iCalendar: строки, свёрнутые посреди символа UTF-8, — склеиваем на уровне байтов
        val bytes = if (looksLikeCalendarOrCard(bytes0)) joinSplitFolds(bytes0) else bytes0
        if (isValidUtf8(bytes)) return String(bytes, Charsets.UTF_8)
        return mixedDecode(bytes)
    }

    private fun looksLikeCalendarOrCard(b: ByteArray): Boolean {
        val head = String(b, 0, minOf(b.size, 64), Charsets.ISO_8859_1).trimStart()
        return head.startsWith("BEGIN:", ignoreCase = true)
    }

    /**
     * Удаляет перенос «CRLF + пробел» (свёртку RFC), если за ним идёт байт-продолжение UTF-8:
     * такой перенос разрезал многобайтный символ. Для прочих свёрток результат тот же, что при
     * обычном разворачивании строк, а мягкие переносы quoted-printable (ASCII) не затрагиваются.
     */
    fun joinSplitFolds(b: ByteArray): ByteArray {
        val out = ByteArrayOutputStream(b.size)
        var i = 0
        fun ws(k: Int) = k < b.size && (b[k].toInt() == 0x20 || b[k].toInt() == 0x09)
        fun cont(k: Int) = k < b.size && (b[k].toInt() and 0xC0) == 0x80
        while (i < b.size) {
            val c = b[i].toInt()
            if (c == 0x0D && i + 1 < b.size && b[i + 1].toInt() == 0x0A && ws(i + 2) && cont(i + 3)) { i += 3; continue }
            if (c == 0x0A && ws(i + 1) && cont(i + 2)) { i += 2; continue }
            out.write(c)
            i++
        }
        return out.toByteArray()
    }

    /** Строки — корректный UTF-8 декодируются как UTF-8, остальные — лучшей однобайтовой кодировкой. */
    private fun mixedDecode(b: ByteArray): String {
        val lines = ArrayList<IntArray>() // [начало, конец без \n, есть ли \n]
        var start = 0
        for (i in b.indices) if (b[i].toInt() == 0x0A) { lines += intArrayOf(start, i, 1); start = i + 1 }
        if (start <= b.size) lines += intArrayOf(start, b.size, 0)
        val bad = ByteArrayOutputStream()
        val valid = BooleanArray(lines.size)
        lines.forEachIndexed { k, l ->
            valid[k] = isValidUtf8(b, l[0], l[1])
            if (!valid[k]) bad.write(b, l[0], l[1] - l[0])
        }
        val cs = bestSingleByte(bad.toByteArray())
        val sb = StringBuilder(b.size)
        lines.forEachIndexed { k, l ->
            sb.append(String(b, l[0], l[1] - l[0], if (valid[k]) Charsets.UTF_8 else cs))
            if (l[2] == 1) sb.append('\n')
        }
        return sb.toString()
    }

    // ---------------- «кракозябры» ----------------

    /** Символ → байт для кодировки (обратная таблица верхней половины). */
    private fun table(vararg cs: Charset): Map<Char, Int> {
        val m = HashMap<Char, Int>()
        for (c in cs) for (x in 0x80..0xFF) {
            val ch = String(byteArrayOf(x.toByte()), c).single()
            if (ch != '\uFFFD') m.putIfAbsent(ch, x)
        }
        // неопределённые байты при «прочтении» обычно превращаются в одноимённые управляющие символы
        for (x in 0x80..0x9F) m.putIfAbsent(x.toChar(), x)
        return m
    }

    private val table1251: Map<Char, Int> by lazy { table(CP1251) }
    private val tableLatin: Map<Char, Int> by lazy {
        table(runCatching { Charset.forName("windows-1252") }.getOrDefault(Charsets.ISO_8859_1), Charsets.ISO_8859_1)
    }

    private fun isTargetChar(ch: Char): Boolean =
        ch in '\u0410'..'\u044F' || ch == 'Ё' || ch == 'ё' || ch in "ЄІЇЎєіїўҐґ" ||
            ch in "«»—–№…“”„‘’\u00A0€"

    private fun repairRun(run: String, t: Map<Char, Int>): String? {
        val bytes = ByteArray(run.length)
        for (i in run.indices) bytes[i] = (t[run[i]] ?: return null).toByte()
        if (!isValidUtf8(bytes)) return null
        val r = String(bytes, Charsets.UTF_8)
        if (r.isEmpty() || !r.all { isTargetChar(it) }) return null
        // только знаки («№», «—», «…») — лишь из трёхбайтных символов: короткие группы могут быть настоящим текстом
        if (r.none { it in '\u0410'..'\u044F' || it == 'Ё' || it == 'ё' } && run.length < 3) return null
        return r
    }

    /**
     * Исправляет UTF-8, ошибочно прочитанный как Windows-1251 или Latin-1. Проверяется каждая
     * непрерывная группа не-ASCII символов: она заменяется, только если её байты образуют корректный
     * UTF-8 и дают обычную кириллицу (у настоящего русского текста так не бывает).
     */
    fun repairMojibake(s: String): String {
        var hint1251 = false; var hintLatin = false
        for (ch in s) {
            if (ch == 'Р' || ch == 'С') hint1251 = true
            else if (ch == 'Ð' || ch == 'Ñ') hintLatin = true
            if (hint1251 && hintLatin) break
        }
        if (!hint1251 && !hintLatin) return s
        val sb = StringBuilder(s.length)
        var i = 0
        var changed = false
        while (i < s.length) {
            if (s[i].code < 0x80) { sb.append(s[i]); i++; continue }
            var j = i
            while (j < s.length && s[j].code >= 0x80) j++
            val run = s.substring(i, j)
            val fixed = if (run.length < 2) null
            else (if (hint1251) repairRun(run, table1251) else null) ?: (if (hintLatin) repairRun(run, tableLatin) else null)
            if (fixed != null) { sb.append(fixed); changed = true } else sb.append(run)
            i = j
        }
        return if (changed) sb.toString() else s
    }
}
