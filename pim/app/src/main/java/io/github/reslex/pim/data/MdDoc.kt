package io.github.reslex.pim.data

/*
 * Markdown заметки как последовательность блоков для визуального редактора:
 * текст, таблица, картинка. Только Kotlin, без Android — проверяется unit-тестами.
 *
 * Разбивка и сборка обратимы: join(split(s)) == s, пока блоки отделены от текста пустыми
 * строками (так их всегда записывает редактор). После правки блок, стоящий вплотную к тексту,
 * получает пустую строку до и после — так таблицу и картинку одинаково понимают любые
 * программы для Markdown.
 */

/** Выравнивание столбца таблицы (строка-разделитель `:---`, `:---:`, `---:`). */
enum class MdAlign { NONE, LEFT, CENTER, RIGHT }

/** Таблица Markdown: первая строка — заголовок, у всех строк одинаковое число ячеек. */
data class MdTableData(val rows: List<List<String>>, val aligns: List<MdAlign>) {
    val cols: Int get() = aligns.size

    fun cell(r: Int, c: Int): String = rows.getOrNull(r)?.getOrNull(c) ?: ""

    fun setCell(r: Int, c: Int, v: String): MdTableData {
        if (r !in rows.indices || c !in 0 until cols) return this
        val clean = v.replace("\r", "").replace('\n', ' ')
        return copy(rows = rows.mapIndexed { i, row -> if (i == r) row.mapIndexed { j, x -> if (j == c) clean else x } else row })
    }

    /** Новая пустая строка после строки [after] (-1 — в начало тела, сразу под заголовком). */
    fun insertRow(after: Int): MdTableData {
        val at = (after + 1).coerceIn(1, rows.size)
        return copy(rows = rows.take(at) + listOf(List(cols) { "" }) + rows.drop(at))
    }

    /** Новый столбец справа от [after]. */
    fun insertCol(after: Int): MdTableData {
        val at = (after + 1).coerceIn(0, cols)
        return MdTableData(
            rows.mapIndexed { r, row -> row.take(at) + (if (r == 0) "Столбец ${cols + 1}" else "") + row.drop(at) },
            aligns.take(at) + MdAlign.NONE + aligns.drop(at),
        )
    }

    /** Удаляет строку; последняя строка не удаляется (null — удалить таблицу целиком). */
    fun deleteRow(r: Int): MdTableData? = when {
        rows.size <= 1 -> null
        r !in rows.indices -> this
        else -> copy(rows = rows.filterIndexed { i, _ -> i != r })
    }

    /** Удаляет столбец; последний столбец не удаляется (null — удалить таблицу целиком). */
    fun deleteCol(c: Int): MdTableData? = when {
        cols <= 1 -> null
        c !in 0 until cols -> this
        else -> MdTableData(rows.map { row -> row.filterIndexed { i, _ -> i != c } }, aligns.filterIndexed { i, _ -> i != c })
    }

    fun setAlign(c: Int, a: MdAlign): MdTableData =
        if (c !in 0 until cols) this else copy(aligns = aligns.mapIndexed { i, x -> if (i == c) a else x })

    fun toLines(): List<String> {
        fun row(r: List<String>) = "| " + r.joinToString(" | ") { escapeCell(it) } + " |"
        val sep = "|" + aligns.joinToString("|") {
            when (it) { MdAlign.NONE -> "---"; MdAlign.LEFT -> ":---"; MdAlign.CENTER -> ":---:"; MdAlign.RIGHT -> "---:" }
        } + "|"
        val out = ArrayList<String>(rows.size + 1)
        rows.forEachIndexed { i, r -> out += row(r); if (i == 0) out += sep }
        if (rows.isEmpty()) out += sep
        return out
    }

    fun toMarkdown(): String = toLines().joinToString("\n")

    companion object {
        private val sepRe = Regex("^\\|?\\s*:?-+:?\\s*(\\|\\s*:?-+:?\\s*)*\\|?\\s*$")

        /** Строка-разделитель под заголовком таблицы: `|---|:---:|`. */
        fun isSeparator(line: String): Boolean {
            val t = line.trim()
            return t.contains('-') && t.contains('|') && sepRe.matches(t)
        }

        /** Новая таблица: заголовок и одна пустая строка. */
        fun blank(cols: Int = 2): MdTableData =
            MdTableData(listOf(List(cols) { "Столбец ${it + 1}" }, List(cols) { "" }), List(cols) { MdAlign.NONE })

        /** Из строк по одному ряду ячеек (первый — заголовок). */
        fun of(rows: List<List<String>>): MdTableData {
            val cols = rows.maxOfOrNull { it.size }?.coerceAtLeast(1) ?: 1
            return MdTableData(rows.map { r -> List(cols) { r.getOrElse(it) { "" } } }, List(cols) { MdAlign.NONE })
        }

        /** Ячейки строки таблицы: `|` внутри ячейки записывается как `\|`. */
        fun splitRow(line: String): List<String> {
            var t = line.trim()
            if (t.startsWith("|")) t = t.substring(1)
            if (t.endsWith("|") && !t.endsWith("\\|")) t = t.substring(0, t.length - 1)
            val cells = ArrayList<String>()
            val sb = StringBuilder()
            var i = 0
            while (i < t.length) {
                val ch = t[i]
                if (ch == '\\' && i + 1 < t.length && t[i + 1] == '|') { sb.append('|'); i += 2; continue }
                if (ch == '|') { cells += sb.toString().trim(); sb.setLength(0) } else sb.append(ch)
                i++
            }
            cells += sb.toString().trim()
            return cells
        }

        fun escapeCell(s: String): String = s.replace("\r", "").replace('\n', ' ').trim().replace("|", "\\|")

        private fun alignOf(spec: String): MdAlign {
            val s = spec.trim()
            val l = s.startsWith(":"); val r = s.endsWith(":")
            return when { l && r -> MdAlign.CENTER; l -> MdAlign.LEFT; r -> MdAlign.RIGHT; else -> MdAlign.NONE }
        }

        /**
         * Таблица из строк Markdown: заголовок, разделитель, строки тела. Без разделителя
         * второй строкой — не таблица (null). Лишние разделители в теле пропускаются.
         */
        fun parse(lines: List<String>): MdTableData? {
            if (lines.size < 2 || !lines[0].trimStart().startsWith("|") || !isSeparator(lines[1])) return null
            val specs = splitRow(lines[1])
            val rows = ArrayList<List<String>>()
            rows += splitRow(lines[0])
            for (k in 2 until lines.size) if (!isSeparator(lines[k])) rows += splitRow(lines[k])
            val cols = maxOf(rows.maxOf { it.size }, specs.size).coerceAtLeast(1)
            return MdTableData(
                rows.map { r -> List(cols) { r.getOrElse(it) { "" } } },
                List(cols) { alignOf(specs.getOrElse(it) { "" }) },
            )
        }

        /** Таблица в стиле «строки с |» без разделителя (как её показывал прежний просмотр). */
        fun parseLoose(lines: List<String>): MdTableData {
            parse(lines)?.let { return it }
            return of(lines.filter { !isSeparator(it) }.map { splitRow(it) })
        }
    }
}

/** Картинка: `![подпись](att:<id>)` или `![подпись](https://…)`, ширина — `{width=50%}`. */
data class MdImageData(val alt: String, val src: String, val width: Int = 0, val extra: String = "") {
    /** Ширина в процентах (1–100) или 0 — естественный размер, но не шире текста. */
    fun withWidth(w: Int) = copy(width = if (w in 1..99) w else if (w >= 100) 100 else 0)

    fun withAlt(a: String) = copy(alt = cleanAlt(a))

    fun toLine(): String {
        val attrs = listOfNotNull(if (width > 0) "width=$width%" else null, extra.trim().ifEmpty { null }).joinToString(" ")
        return "![${cleanAlt(alt)}]($src)" + if (attrs.isEmpty()) "" else "{$attrs}"
    }

    companion object {
        // ICU (Android) не принимает «}» без экранирования — все скобки-литералы экранированы
        private val re = Regex("^!\\[([^\\]\\n]*)\\]\\(([^)\\s]+)\\)(\\{([^\\}\\n]*)\\})?\\s*$")
        private val widthRe = Regex("(^|\\s)width\\s*=\\s*(\\d{1,3})%(?=\\s|$)")

        fun cleanAlt(s: String) = s.replace('\n', ' ').replace("[", "(").replace("]", ")").trim()

        fun parse(line: String): MdImageData? {
            val m = re.find(line.trim()) ?: return null
            val attrs = m.groupValues[4]
            val w = widthRe.find(attrs)
            val width = w?.groupValues?.get(2)?.toIntOrNull()?.coerceIn(0, 100) ?: 0
            val extra = if (w != null) attrs.removeRange(w.range).trim() else attrs.trim()
            return MdImageData(m.groupValues[1], m.groupValues[2], if (width >= 100) 100 else width, extra)
        }
    }
}

/** Сегмент визуального редактора. */
sealed class MdSeg { abstract val id: Long }

/**
 * Текст между блоками. [virtual] — пустое место для курсора между двумя блоками или
 * в начале/конце заметки, которого нет в Markdown (пока в него ничего не ввели).
 */
data class TextSeg(override val id: Long, val text: String, val virtual: Boolean = false) : MdSeg()

/**
 * Таблица. [raw] — исходные строки, пока таблицу не правили (тогда Markdown не меняется);
 * [padBefore]/[padAfter] — пустые строки, которые стояли до и после неё.
 */
data class TableSeg(
    override val id: Long, val table: MdTableData, val raw: List<String>? = null,
    val padBefore: Boolean = false, val padAfter: Boolean = false,
) : MdSeg() {
    fun lines(): List<String> = raw ?: table.toLines()
    fun edit(t: MdTableData) = copy(table = t, raw = null)
}

data class ImageSeg(
    override val id: Long, val image: MdImageData, val raw: String? = null,
    val padBefore: Boolean = false, val padAfter: Boolean = false,
) : MdSeg() {
    fun line(): String = raw ?: image.toLine()
    fun edit(i: MdImageData) = copy(image = i, raw = null)
}

object MdSegments {
    private fun fence(line: String) = line.trimStart().startsWith("```")

    /**
     * Разбивает Markdown на сегменты. Всегда начинается и кончается текстом, между двумя
     * блоками тоже есть текст (возможно, пустой «виртуальный»). Внутри блоков кода
     * таблицы и картинки остаются текстом.
     */
    fun split(src: String, newId: () -> Long): List<MdSeg> {
        val lines = src.split('\n')
        val out = ArrayList<MdSeg>()
        val buf = ArrayList<String>()
        var inCode = false
        var i = 0
        fun flush() {
            out += if (buf.isEmpty()) TextSeg(newId(), "", virtual = true) else TextSeg(newId(), buf.joinToString("\n"))
            buf.clear()
        }
        while (i < lines.size) {
            val l = lines[i]
            if (fence(l)) { inCode = !inCode; buf += l; i++; continue }
            if (!inCode) {
                var block: MdSeg? = null
                var next = i
                val img = if (l.startsWith("    ")) null else MdImageData.parse(l)
                if (img != null) {
                    block = ImageSeg(0, img, raw = l); next = i + 1
                } else if (l.trimStart().startsWith("|") && i + 1 < lines.size && MdTableData.isSeparator(lines[i + 1])) {
                    var j = i + 2
                    while (j < lines.size && lines[j].trimStart().startsWith("|")) j++
                    val t = MdTableData.parse(lines.subList(i, j))
                    if (t != null) { block = TableSeg(0, t, raw = lines.subList(i, j).toList()); next = j }
                }
                if (block != null) {
                    val padBefore = buf.isNotEmpty() && buf.last().isBlank()
                    if (padBefore) buf.removeAt(buf.lastIndex)
                    flush()
                    val padAfter = next < lines.size && lines[next].isBlank()
                    if (padAfter) next++
                    out += when (block) {
                        is ImageSeg -> block.copy(id = newId(), padBefore = padBefore, padAfter = padAfter)
                        is TableSeg -> block.copy(id = newId(), padBefore = padBefore, padAfter = padAfter)
                        else -> block
                    }
                    i = next
                    continue
                }
            }
            buf += l
            i++
        }
        flush()
        return out
    }

    private fun hasText(s: MdSeg?) = s is TextSeg && !s.virtual
    private fun firstLineFilled(s: MdSeg?) = s is TextSeg && !s.virtual && s.text.substringBefore('\n').isNotBlank()
    private fun lastLineFilled(s: MdSeg?) = s is TextSeg && !s.virtual && s.text.substringAfterLast('\n').isNotBlank()

    /** Собирает Markdown из сегментов. */
    fun join(segs: List<MdSeg>): String {
        val out = ArrayList<String>()
        segs.forEachIndexed { k, s ->
            val prev = segs.getOrNull(k - 1)
            val next = segs.getOrNull(k + 1)
            when (s) {
                is TextSeg -> if (!s.virtual) out.addAll(s.text.split('\n'))
                is TableSeg -> {
                    if (s.padBefore || lastLineFilled(prev)) out += ""
                    out.addAll(s.lines())
                    if (s.padAfter || firstLineFilled(next)) out += ""
                }
                is ImageSeg -> {
                    if (s.padBefore || lastLineFilled(prev)) out += ""
                    out += s.line()
                    if (s.padAfter || firstLineFilled(next)) out += ""
                }
            }
        }
        return out.joinToString("\n")
    }

    /**
     * Порядок «текст, блок, текст, …, текст»: соседние тексты объединяются (как отдельные
     * абзацы), недостающие пустые места для курсора добавляются.
     */
    fun normalize(segs: List<MdSeg>, newId: () -> Long): List<MdSeg> {
        val out = ArrayList<MdSeg>()
        for (s in segs) {
            val last = out.lastOrNull()
            if (s is TextSeg && last is TextSeg) {
                out[out.lastIndex] = when {
                    last.virtual -> s.copy(id = last.id)
                    s.virtual -> last
                    else -> last.copy(text = last.text + "\n\n" + s.text)
                }
            } else {
                if (s !is TextSeg && (last == null || last !is TextSeg)) out += TextSeg(newId(), "", virtual = true)
                out += s
            }
        }
        if (out.lastOrNull() !is TextSeg) out += TextSeg(newId(), "", virtual = true)
        return out
    }

    /**
     * Вставляет блок в текстовый сегмент [segId] у позиции [pos]: в начале строки — перед ней,
     * иначе после текущей строки. Возвращает новый список и id текста после блока.
     */
    fun insertBlock(segs: List<MdSeg>, segId: Long, pos: Int, block: MdSeg, newId: () -> Long): Pair<List<MdSeg>, Long> {
        val k = segs.indexOfFirst { it.id == segId && it is TextSeg }
        if (k < 0) {
            val after = TextSeg(newId(), "", virtual = true)
            return normalize(segs + block + after, newId) to after.id
        }
        val seg = segs[k] as TextSeg
        val t = seg.text
        val p = pos.coerceIn(0, t.length)
        val ls = t.lastIndexOf('\n', p - 1) + 1
        val le = t.indexOf('\n', p).let { if (it < 0) t.length else it }
        val cut = if (p == ls) ls else le
        val before = t.substring(0, cut).removeSuffix("\n")
        val afterText = t.substring(cut).removePrefix("\n")
        val first = TextSeg(seg.id, before, virtual = before.isEmpty())
        val after = TextSeg(newId(), afterText, virtual = afterText.isEmpty())
        val res = segs.take(k) + first + block + after + segs.drop(k + 1)
        return normalize(res, newId) to after.id
    }

    /** Удаляет блок; тексты вокруг него соединяются. Возвращает список и id текста на месте блока. */
    fun removeBlock(segs: List<MdSeg>, blockId: Long, newId: () -> Long): Pair<List<MdSeg>, Long?> {
        val k = segs.indexOfFirst { it.id == blockId }
        if (k < 0) return segs to null
        val res = normalize(segs.filterIndexed { i, _ -> i != k }, newId)
        val keep = segs.getOrNull(k - 1)?.id
        return res to (res.firstOrNull { it.id == keep }?.id ?: res.firstOrNull { it is TextSeg }?.id)
    }

    /** Заменяет сегмент с тем же id. */
    fun replace(segs: List<MdSeg>, seg: MdSeg): List<MdSeg> = segs.map { if (it.id == seg.id) seg else it }
}
