package io.github.reslex.pim.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Визуальный редактор заметок: разбивка Markdown на текст, таблицы и картинки и обратная
 * сборка. Запуск: ./gradlew testReleaseUnitTest
 */
class MdDocTest {
    private var id = 0L
    private val newId = { ++id }
    private fun split(s: String) = MdSegments.split(s, newId)
    private fun roundTrip(s: String) = assertEquals(s, MdSegments.join(split(s)))
    private fun kinds(segs: List<MdSeg>) = segs.joinToString(",") {
        when (it) { is TextSeg -> if (it.virtual) "_" else "T"; is TableSeg -> "Tab"; is ImageSeg -> "Img" }
    }

    private val welcome = """
        # Reslex PIM
        Текст **жирный**.

        > Цитата

        | Формат | Импорт | Экспорт |
        |---|---|---|
        | ICS | да | да |
        | VCF | да | да |
    """.trimIndent()

    @Test fun plainTextIsOneSegment() {
        val s = split("Привет\n\nмир")
        assertEquals("T", kinds(s))
        roundTrip("Привет\n\nмир")
        roundTrip("")
        roundTrip("\n")
        roundTrip("строка\n")
    }

    @Test fun tableBecomesBlock() {
        val s = split(welcome)
        assertEquals("T,Tab,_", kinds(s))
        val t = (s[1] as TableSeg).table
        assertEquals(listOf("Формат", "Импорт", "Экспорт"), t.rows[0])
        assertEquals(3, t.rows.size)
        assertEquals(3, t.cols)
        assertTrue((s[1] as TableSeg).padBefore)
        roundTrip(welcome)
        roundTrip(welcome + "\n")
        roundTrip(welcome + "\n\nПосле таблицы")
    }

    @Test fun imageBecomesBlock() {
        val src = "До\n\n![Фото](att:abc){width=50%}\n\nПосле"
        val s = split(src)
        assertEquals("T,Img,T", kinds(s))
        val img = (s[1] as ImageSeg).image
        assertEquals("Фото", img.alt); assertEquals("att:abc", img.src); assertEquals(50, img.width)
        roundTrip(src)
        roundTrip("![](att:1)")
        roundTrip("![](att:1)\n![](att:2)")
        roundTrip("\n\n![x](https://example.com/a.png)\n\n\n")
    }

    @Test fun blocksInsideCodeStayText() {
        val src = "```\n| a | b |\n|---|---|\n![x](att:1)\n```"
        assertEquals("T", kinds(split(src)))
        roundTrip(src)
    }

    @Test fun pipeLinesWithoutSeparatorStayText() {
        val src = "| просто | текст |\nдальше"
        assertEquals("T", kinds(split(src)))
        roundTrip(src)
    }

    @Test fun adjacentBlocksGetPlaceholders() {
        val src = "| a |\n|---|\n| 1 |\n![](att:1)"
        val s = split(src)
        assertEquals("_,Tab,_,Img,_", kinds(s))
        roundTrip(src)
    }

    @Test fun editedTableIsSeparatedFromText() {
        val s = split("Текст\n| a | b |\n|:-:|--:|\n| 1 | 2 |\nДальше")
        assertEquals("T,Tab,T", kinds(s))
        val tab = s[1] as TableSeg
        assertEquals(listOf(MdAlign.CENTER, MdAlign.RIGHT), tab.table.aligns)
        val edited = MdSegments.replace(s, tab.edit(tab.table.setCell(1, 0, "x|y")))
        assertEquals("Текст\n\n| a | b |\n|:---:|---:|\n| x\\|y | 2 |\n\nДальше", MdSegments.join(edited))
        val again = split(MdSegments.join(edited))
        assertEquals("x|y", (again[1] as TableSeg).table.cell(1, 0))
    }

    @Test fun insertTableInTheMiddleOfText() {
        val s = split("первая\nвторая\nтретья")
        val text = (s[0] as TextSeg)
        // курсор внутри «второй» строки — таблица встаёт после неё
        val (res, afterId) = MdSegments.insertBlock(s, text.id, 9, TableSeg(newId(), MdTableData.blank()), newId)
        assertEquals("T,Tab,T", kinds(res))
        assertEquals(afterId, res[2].id)
        assertEquals("первая\nвторая\n\n| Столбец 1 | Столбец 2 |\n|---|---|\n|  |  |\n\nтретья", MdSegments.join(res))
        // в начале строки — перед ней
        val (res2, _) = MdSegments.insertBlock(s, text.id, 0, ImageSeg(newId(), MdImageData("", "att:1")), newId)
        assertEquals("_,Img,T", kinds(res2))
        assertEquals("![](att:1)\n\nпервая\nвторая\nтретья", MdSegments.join(res2))
        // в конце — после текста, место для курсора после блока
        val (res3, _) = MdSegments.insertBlock(s, text.id, text.text.length, ImageSeg(newId(), MdImageData("", "att:1")), newId)
        assertEquals("T,Img,_", kinds(res3))
        assertEquals("первая\nвторая\nтретья\n\n![](att:1)", MdSegments.join(res3))
    }

    @Test fun insertIntoEmptyNote() {
        val s = split("")
        val (res, _) = MdSegments.insertBlock(s, s[0].id, 0, ImageSeg(newId(), MdImageData("", "att:9")), newId)
        assertEquals("_,Img,_", kinds(res))
        assertEquals("![](att:9)", MdSegments.join(res))
    }

    @Test fun removeBlockJoinsText() {
        val s = split("A\n\n![](att:1)\n\nB")
        val (res, focus) = MdSegments.removeBlock(s, s[1].id, newId)
        assertEquals("T", kinds(res))
        assertEquals("A\n\nB", MdSegments.join(res))
        assertEquals(s[0].id, focus)
        val s2 = split("![](att:1)\n\n![](att:2)")
        val (res2, _) = MdSegments.removeBlock(s2, s2[1].id, newId)
        assertEquals("_,Img,_", kinds(res2))
        assertEquals("![](att:2)", MdSegments.join(res2))
    }

    @Test fun typingIntoPlaceholderAfterTable() {
        val s = split("| a |\n|---|\n| 1 |")
        val last = s.last() as TextSeg
        val res = MdSegments.replace(s, last.copy(text = "Дальше", virtual = false))
        assertEquals("| a |\n|---|\n| 1 |\n\nДальше", MdSegments.join(res))
        assertEquals("_,Tab,T", kinds(split(MdSegments.join(res))))
    }

    @Test fun tableOperations() {
        var t = MdTableData.blank(2)
        t = t.setCell(1, 1, "b\nc")
        assertEquals("b c", t.cell(1, 1))
        t = t.insertRow(1)
        assertEquals(3, t.rows.size)
        t = t.insertRow(-1)
        assertEquals(listOf("", ""), t.rows[1])
        t = t.insertCol(0)
        assertEquals(3, t.cols)
        assertEquals("Столбец 3", t.cell(0, 1))
        t = t.setAlign(2, MdAlign.RIGHT)
        t = t.deleteCol(0)!!
        assertEquals(listOf(MdAlign.NONE, MdAlign.RIGHT), t.aligns)
        assertNull(MdTableData.of(listOf(listOf("x"))).deleteCol(0))
        assertNull(MdTableData.of(listOf(listOf("x"))).deleteRow(0))
        assertEquals(t, MdTableData.parse(t.toLines()))
    }

    @Test fun rowsArePadded() {
        val t = MdTableData.parse(listOf("| a | b | c |", "|---|---|", "| 1 |"))!!
        assertEquals(3, t.cols)
        assertEquals(listOf("1", "", ""), t.rows[1])
        assertEquals(listOf("a", "b"), MdTableData.splitRow("|a|b|"))
        assertEquals(listOf("a|b", "c"), MdTableData.splitRow("| a\\|b | c |"))
        assertTrue(MdTableData.isSeparator("|:-|-:|"))
        assertTrue(MdTableData.isSeparator("| - |"))
        assertTrue(!MdTableData.isSeparator("| текст |"))
        assertTrue(!MdTableData.isSeparator("---"))
    }

    @Test fun imageAttributes() {
        assertEquals(MdImageData("a", "att:1"), MdImageData.parse("![a](att:1)"))
        assertEquals(MdImageData("a", "att:1", 75, "align=center"), MdImageData.parse("![a](att:1){width=75% align=center}"))
        assertEquals("![a](att:1){width=75% align=center}", MdImageData.parse("![a](att:1){width=75% align=center}")!!.toLine())
        assertEquals("![a](att:1)", MdImageData("a", "att:1", 75).withWidth(0).toLine())
        assertEquals("![a (b)](att:1){width=25%}", MdImageData("", "att:1").withAlt("a [b]").withWidth(25).toLine())
        assertNull(MdImageData.parse("текст ![a](att:1)"))
        assertNull(MdImageData.parse("![a](att 1)"))
    }
}
