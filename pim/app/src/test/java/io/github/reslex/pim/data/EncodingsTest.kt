package io.github.reslex.pim.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream
import java.nio.charset.Charset

/**
 * Кириллица в импортируемых файлах: разные кодировки, смешанные файлы, свёртки посреди символа
 * и уже испорченный («кракозябры») текст. Запуск: ./gradlew testReleaseUnitTest
 */
class EncodingsTest {
    private val cp1251 = Charset.forName("windows-1251")
    private val koi8 = Charset.forName("KOI8-R")
    private val cp866 = Charset.forName("IBM866")

    /** Как Windows показывает UTF-8, прочитанный в кодировке 1251 (неопределённый байт 0x98 → U+0098). */
    private fun mojibake1251(s: String): String =
        s.toByteArray(Charsets.UTF_8).joinToString("") { b ->
            val x = b.toInt() and 0xFF
            if (x == 0x98) "\u0098" else String(byteArrayOf(b), cp1251)
        }

    private fun mojibakeLatin(s: String): String = String(s.toByteArray(Charsets.UTF_8), Charsets.ISO_8859_1)

    private val card = "BEGIN:VCARD\r\nVERSION:3.0\r\nN:Иванов;Пётр;Сергеевич;;\r\nFN:Пётр Сергеевич Иванов\r\n" +
        "ORG:ООО «Ромашка»\r\nTITLE:Главный инженер\r\nTEL;TYPE=CELL:+7 921 000-00-01\r\nADR;TYPE=HOME:;;ул. Ленина, д. 5;Санкт-Петербург;;190000;Россия\r\n" +
        "NOTE:Съешь же ещё этих мягких французских булок, да выпей чаю — №1\r\nEND:VCARD\r\n"

    private fun check(c: Contact) {
        assertEquals("Пётр", c.firstName)
        assertEquals("Сергеевич", c.middleName)
        assertEquals("Иванов", c.lastName)
        assertEquals("ООО «Ромашка»", c.company)
        assertEquals("Главный инженер", c.jobTitle)
        assertTrue(c.address, c.address.contains("Санкт-Петербург"))
        assertEquals("Съешь же ещё этих мягких французских булок, да выпей чаю — №1", c.notes)
    }

    private fun vcf(bytes: ByteArray): Contact = Vcf.import(TextUtil.decodeBytes(bytes)).single()

    @Test fun userExample() {
        assertEquals("Лср Про Дисп", Encodings.repairMojibake("Р›СЃСЂ РџСЂРѕ Р”РёСЃРї"))
        val c = Vcf.import(TextUtil.decodeBytes("BEGIN:VCARD\nVERSION:3.0\nFN:Р›СЃСЂ РџСЂРѕ Р”РёСЃРї\nN:Р”РёСЃРї;Р›СЃСЂ РџСЂРѕ;;;\nEND:VCARD\n".toByteArray())).single()
        assertEquals("Лср Про Дисп", c.fullName)
    }

    @Test fun utf8() = check(vcf(card.toByteArray(Charsets.UTF_8)))
    @Test fun utf8Bom() = check(vcf(byteArrayOf(0xEF.toByte(), 0xBB.toByte(), 0xBF.toByte()) + card.toByteArray(Charsets.UTF_8)))
    @Test fun windows1251() = check(vcf(card.toByteArray(cp1251)))
    private fun plain(s: String) = s.replace("«", "\"").replace("»", "\"").replace("—", "-").replace("№", "N")
    @Test fun koi8r() {
        val c = vcf(plain(card).toByteArray(koi8))
        assertEquals("Пётр Сергеевич Иванов", c.fullName); assertEquals("ООО \"Ромашка\"", c.company); assertEquals("Главный инженер", c.jobTitle)
    }
    @Test fun cp866() {
        val c = vcf(plain(card).toByteArray(cp866))
        assertEquals("Иванов", c.lastName); assertEquals("Главный инженер", c.jobTitle)
    }
    @Test fun utf16leBom() = check(vcf(byteArrayOf(0xFF.toByte(), 0xFE.toByte()) + card.toByteArray(Charsets.UTF_16LE)))
    @Test fun utf16beBom() = check(vcf(card.toByteArray(Charsets.UTF_16))) // Java пишет BOM FE FF
    @Test fun utf16leNoBom() = check(vcf(card.toByteArray(Charsets.UTF_16LE)))
    @Test fun utf16beNoBom() = check(vcf(card.toByteArray(Charsets.UTF_16BE)))

    @Test fun mojibakeFile1251() = check(vcf(mojibake1251(card).toByteArray(Charsets.UTF_8)))
    @Test fun mojibakeFileLatin() = check(vcf(mojibakeLatin(card).toByteArray(Charsets.UTF_8)))

    @Test fun mixedLines() {
        // одна строка в UTF-8, остальные — в Windows-1251 (склейка файлов из разных программ)
        val lines = card.split("\r\n")
        val out = ByteArrayOutputStream()
        lines.forEachIndexed { i, l ->
            out.write((if (l.startsWith("ORG")) l.toByteArray(Charsets.UTF_8) else l.toByteArray(cp1251)))
            if (i < lines.lastIndex) out.write("\r\n".toByteArray())
        }
        check(vcf(out.toByteArray()))
    }

    @Test fun foldInsideUtf8Char() {
        // свёртка RFC 6350 по 75 байтам, разрезающая двухбайтные буквы
        val b = card.toByteArray(Charsets.UTF_8)
        val out = ByteArrayOutputStream()
        var col = 0
        for (x in b) {
            if (x.toInt() == 0x0A) { out.write(0x0A); col = 0; continue }
            if (col == 20) { out.write("\r\n ".toByteArray()); col = 1 }
            out.write(x.toInt()); col++
        }
        check(vcf(out.toByteArray()))
    }

    private fun qp(bytes: ByteArray) = bytes.joinToString("") { "=%02X".format(it.toInt() and 0xFF) }

    @Test fun quotedPrintable() {
        val name = "Иванов;Пётр;Сергеевич;;"
        val u = "BEGIN:VCARD\r\nVERSION:2.1\r\nN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:${qp(name.toByteArray())}\r\nEND:VCARD\r\n"
        assertEquals("Пётр Сергеевич Иванов", vcf(u.toByteArray()).fullName)
        val w = "BEGIN:VCARD\r\nVERSION:2.1\r\nN;CHARSET=WINDOWS-1251;ENCODING=QUOTED-PRINTABLE:${qp(name.toByteArray(cp1251))}\r\nEND:VCARD\r\n"
        assertEquals("Пётр Сергеевич Иванов", vcf(w.toByteArray()).fullName)
        // заявлена 1251, а байты — UTF-8 (частая ошибка экспортёров)
        val m = "BEGIN:VCARD\r\nVERSION:2.1\r\nN;CHARSET=WINDOWS-1251;ENCODING=QUOTED-PRINTABLE:${qp(name.toByteArray())}\r\nEND:VCARD\r\n"
        assertEquals("Пётр Сергеевич Иванов", vcf(m.toByteArray()).fullName)
        // без CHARSET, байты в 1251
        val n = "BEGIN:VCARD\r\nVERSION:2.1\r\nN;ENCODING=QUOTED-PRINTABLE:${qp(name.toByteArray(cp1251))}\r\nEND:VCARD\r\n"
        assertEquals("Пётр Сергеевич Иванов", vcf(n.toByteArray()).fullName)
        // QP с «кракозябрами» внутри
        val k = "BEGIN:VCARD\r\nVERSION:2.1\r\nN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:${qp(mojibake1251(name).toByteArray())}\r\nEND:VCARD\r\n"
        assertEquals("Пётр Сергеевич Иванов", vcf(k.toByteArray()).fullName)
    }

    @Test fun realRussianTextIsUntouched() {
        val texts = listOf(
            "Съешь же ещё этих мягких французских булок, да выпей чаю.", "СССР", "РФ", "Рёбра", "Сёма", "Рязань, СПб",
            "ООО «Ромашка» №5 — тест…", "Café, naïve, Müller", "Ñandú, Ðurić", "Р. С. Иванов", "ЁЖ", "Їжак і ґанок",
        )
        texts.forEach { assertEquals(it, Encodings.repairMojibake(it)) }
    }

    @Test fun wholeAlphabetRepairs() {
        val a = "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ абвгдеёжзийклмнопрстуфхцчшщъыьэюя «Ромашка» №5 — тест…"
        assertEquals(a, Encodings.repairMojibake(mojibake1251(a)))
        assertEquals(a, Encodings.repairMojibake(mojibakeLatin(a)))
    }

    @Test fun icsEncodings() {
        val ics = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:enc-1\r\nDTSTART:20261210T100000\r\nDTEND:20261210T110000\r\n" +
            "SUMMARY:Совещание по бюджету\r\nLOCATION:Переговорная «Нева»\r\nDESCRIPTION:Обсудить смету\\, сроки\r\nEND:VEVENT\r\n" +
            "BEGIN:VTODO\r\nUID:enc-2\r\nSUMMARY:Позвонить Ёжикову\r\nEND:VTODO\r\nEND:VCALENDAR\r\n"
        val variants = listOf(
            ics.toByteArray(), ics.toByteArray(cp1251), ics.toByteArray(Charsets.UTF_16LE),
            byteArrayOf(0xFF.toByte(), 0xFE.toByte()) + ics.toByteArray(Charsets.UTF_16LE), mojibake1251(ics).toByteArray(),
        )
        variants.forEachIndexed { i, b ->
            val (ev, ts) = Ics.import(TextUtil.decodeBytes(b))
            assertEquals("вариант $i", "Совещание по бюджету", ev.single().title)
            assertEquals("вариант $i", "Переговорная «Нева»", ev.single().location)
            assertEquals("вариант $i", "Позвонить Ёжикову", ts.single().title)
        }
    }

    @Test fun csvEncodings() {
        val csv = "Имя;Фамилия;Компания;Телефон;E-mail\r\nАнна;Смирнова;ЗАО «Север»;+7 921 111-22-33;anna@example.ru\r\n"
        val tsv = csv.replace(';', '\t')
        val variants = listOf(
            csv.toByteArray(), csv.toByteArray(cp1251), byteArrayOf(0xEF.toByte(), 0xBB.toByte(), 0xBF.toByte()) + csv.toByteArray(),
            byteArrayOf(0xFF.toByte(), 0xFE.toByte()) + tsv.toByteArray(Charsets.UTF_16LE), // Excel: «Текст Юникод»
            tsv.toByteArray(Charsets.UTF_16LE), mojibake1251(csv).toByteArray(), csv.replace("«", "").replace("»", "").toByteArray(koi8), csv.replace("«", "").replace("»", "").toByteArray(cp866),
        )
        variants.forEachIndexed { i, b ->
            val c = CsvImport.contacts(TextUtil.decodeBytes(b)).single()
            assertEquals("вариант $i", "Анна Смирнова", c.fullName)
            assertTrue("вариант $i: ${c.company}", c.company.startsWith("ЗАО"))
        }
    }

    @Test fun mergeRepairsPreviouslyImported() {
        val broken = Contact(firstName = mojibake1251("Лср Про"), lastName = mojibake1251("Дисп"), phones = listOf(LV("Мобильный", "+79210000001")))
        val fresh = Contact(firstName = "Лср Про", lastName = "Дисп", phones = listOf(LV("Мобильный", "+7 921 000-00-01")))
        val m = ImportMerge.mergeContact(broken, fresh)
        assertEquals("Лср Про Дисп", m.fullName)
        val (db, n) = ImportMerge.repairDb(Db(contacts = listOf(broken)))
        assertEquals(1, n); assertEquals("Лср Про Дисп", db.contacts.single().fullName)
    }

    @Test fun jsonBackupNotRepaired() {
        val s = "{\"title\":\"Р›СЃСЂ\"}"
        assertEquals(s, TextUtil.decodeBytes(s.toByteArray(), repair = false))
    }
}
