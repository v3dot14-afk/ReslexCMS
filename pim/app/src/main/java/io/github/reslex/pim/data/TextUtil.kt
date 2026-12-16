package io.github.reslex.pim.data

import java.io.ByteArrayOutputStream

/** Вспомогательные функции разбора текста (vCard, общий доступ). */
object TextUtil {

    /**
     * Текст файла импорта в любой распространённой кодировке (UTF-8, UTF-16, Windows-1251, KOI8-R, CP866,
     * смешанные файлы) с исправлением «кракозябр». См. [Encodings].
     */
    fun decodeBytes(bytes: ByteArray, repair: Boolean = true): String = Encodings.decode(bytes, repair)

    /** Снятие экранирования iCalendar/vCard (\\n, \\, \\; \\\\) за один проход. */
    fun unescapeValue(s: String): String {
        if ('\\' !in s) return s
        val sb = StringBuilder(s.length)
        var i = 0
        while (i < s.length) {
            val c = s[i]
            if (c == '\\' && i + 1 < s.length) {
                when (val n = s[i + 1]) {
                    'n', 'N' -> sb.append('\n')
                    else -> sb.append(n)
                }
                i += 2
            } else { sb.append(c); i++ }
        }
        return sb.toString()
    }

    /** Свёртка строки iCalendar/vCard: не больше 75 байт UTF-8, суррогатные пары не разрываются. */
    fun foldLine(line: String): String {
        if (line.length <= 18 || (line.length <= 75 && line.all { it.code < 0x80 })) return line
        val sb = StringBuilder()
        var bytes = 0
        var limit = 75
        var i = 0
        while (i < line.length) {
            val cp = line.codePointAt(i)
            val n = Character.charCount(cp)
            val len = when { cp < 0x80 -> 1; cp < 0x800 -> 2; cp < 0x10000 -> 3; else -> 4 }
            if (bytes + len > limit) { sb.append("\r\n "); bytes = 0; limit = 74 }
            sb.appendCodePoint(cp); bytes += len; i += n
        }
        return sb.toString()
    }

    fun decodeQuotedPrintable(s: String, charset: String): String = runCatching {
        val src = s.replace("=\r\n", "").replace("=\n", "")
        val out = ByteArrayOutputStream()
        var i = 0
        while (i < src.length) {
            val c = src[i]
            if (c == '=' && i + 3 <= src.length) {
                val b = src.substring(i + 1, i + 3).toIntOrNull(16)
                if (b != null) { out.write(b); i += 3; continue }
            }
            val bytes = c.toString().toByteArray(Charsets.UTF_8)
            out.write(bytes, 0, bytes.size)
            i++
        }
        // корректный UTF-8 важнее заявленной кодировки; затем исправление уже испорченного текста
        Encodings.repairMojibake(Encodings.decodeWith(out.toByteArray(), charset))
    }.getOrDefault(s)

    fun emailsIn(s: String): List<String> =
        Regex("[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+").findAll(s).map { it.value.lowercase() }.distinct().toList()

    fun phonesIn(s: String): List<String> =
        Regex("(?<![\\w])\\+?\\d[\\d ()\\-]{8,}\\d").findAll(s).map { it.value.trim() }.distinct().toList()

    fun urlsIn(s: String): List<String> =
        Regex("https?://[^\\s<>\"]+").findAll(s).map { it.value.trimEnd('.', ',', ')', ';') }.distinct().toList()
}
