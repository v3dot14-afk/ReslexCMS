#!/usr/bin/env python3
"""Генерация тестовых данных для стресс-теста импорта Reslex PIM.

vCard и iCalendar «как из реальной жизни»: кириллица, quoted-printable (vCard 2.1 из старых
телефонов), несколько адресов, разные форматы дат рождения, повторяющиеся события с TZID,
исключениями (EXDATE), перенесёнными экземплярами (RECURRENCE-ID), напоминаниями, отменёнными
событиями и задачами. Также — сценарий заполнения адресной книги Android через `content insert`.
"""
import quopri
import random

FIRST = ["Иван", "Пётр", "Анна", "Мария", "Сергей", "Ольга", "Дмитрий", "Елена", "Алексей", "Наталья", "John", "Emma", "Lukas", "Sofía"]
LAST = ["Петров", "Иванова", "Смирнов", "Кузнецова", "Попов", "Соколова", "Лебедев", "Новикова", "Smith", "Müller", "García"]
ORGS = ["ООО «Ромашка»", "АО Северсталь", "ИП Иванов", "Yandex", "Acme, Inc.", "НИИ; отдел 5"]
CITIES = ["Санкт-Петербург", "Москва", "Казань", "Новосибирск", "Berlin"]


def fold(line):
    """Перенос длинных строк по RFC (75 октетов), как делают реальные экспортёры."""
    b = line.encode("utf-8")
    if len(b) <= 75:
        return line
    out, cur = [], b""
    for ch in line:
        e = ch.encode("utf-8")
        if len(cur) + len(e) > (75 if not out else 74):
            out.append(cur.decode("utf-8"))
            cur = b""
        cur += e
    out.append(cur.decode("utf-8"))
    return "\r\n ".join(out)


def esc(s):
    return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def vcf(n, seed=1):
    r = random.Random(seed)
    cards = []
    for i in range(n):
        fn, ln = r.choice(FIRST), r.choice(LAST)
        ln = f"{ln}{i}"  # уникальные фамилии
        phone = f"+7 9{r.randint(10, 99)} {r.randint(100, 999)}-{r.randint(10, 99)}-{i % 100:02d}"
        if i % 10 == 0:
            # vCard 2.1 со старого телефона: quoted-printable, мягкие переносы
            name = quopri.encodestring(f"{ln};{fn};;;".encode("utf-8")).decode("ascii").replace("\n", "")
            note = quopri.encodestring(("Заметка номер %d, достаточно длинная, чтобы её пришлось переносить по строкам quoted-printable" % i).encode("utf-8")).decode("ascii")
            note = note.replace("=\n", "=\r\n")
            cards.append("\r\n".join([
                "BEGIN:VCARD", "VERSION:2.1",
                f"N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:{name}",
                f"TEL;CELL;PREF:{phone}",
                f"NOTE;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:{note.strip()}",
                f"BDAY:19{r.randint(50, 99)}{r.randint(1, 12):02d}{r.randint(1, 28):02d}",
                "END:VCARD"]))
            continue
        lines = ["BEGIN:VCARD", "VERSION:3.0", f"UID:stress-contact-{i}", f"N:{esc(ln)};{esc(fn)};;;", f"FN:{esc(fn)} {esc(ln)}",
                 f"ORG:{esc(r.choice(ORGS))};Отдел {i % 7}", f"TITLE:Должность {i % 13}",
                 f"TEL;TYPE=CELL:{phone}", f"TEL;TYPE=WORK,VOICE:+7 (812) {r.randint(100, 999)}-{r.randint(10, 99)}-{r.randint(10, 99)}",
                 f"EMAIL;TYPE=INTERNET,HOME:user{i}@example.com"]
        if i % 3 == 0:
            lines.append(f"EMAIL;TYPE=WORK:user{i}@work.example.org")
        lines.append(f"ADR;TYPE=HOME,PREF:;;ул. Садовая\\, д. {i % 90 + 1};{r.choice(CITIES)};;19{i % 1000:04d};Россия")
        if i % 4 == 0:
            lines.append(f"ADR;TYPE=WORK:;;Невский пр.\\, {i % 150};Санкт-Петербург;;191025;Россия")
        bd = [f"19{r.randint(50, 99)}-{r.randint(1, 12):02d}-{r.randint(1, 28):02d}", f"--{r.randint(1, 12):02d}{r.randint(1, 28):02d}",
              f"19{r.randint(50, 99)}{r.randint(1, 12):02d}{r.randint(1, 28):02d}T000000Z"][i % 3]
        lines.append(f"BDAY:{bd}")
        if i % 5 == 0:
            lines += [f"NICKNAME:{fn[:3]}{i}", f"X-TELEGRAM:@user{i}", f"URL:https://example.com/u/{i}", f"URL:https://blog.example.com/{i}"]
        if i % 6 == 0:
            lines.append(f"CATEGORIES:Группа {i % 4},Коллеги")
        lines.append(f"NOTE:Строка 1\\nСтрока 2 с запятой\\, и точкой с запятой\\; контакт {i}")
        lines.append("END:VCARD")
        cards.append("\r\n".join(fold(x) for x in lines))
    return "\r\n".join(cards) + "\r\n"


def ics(n, seed=2):
    r = random.Random(seed)
    out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Stress//RU",
           "BEGIN:VTIMEZONE", "TZID:Europe/Moscow", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0300", "TZOFFSETTO:+0300", "END:STANDARD", "END:VTIMEZONE"]
    for i in range(n):
        y, m, d = 2026, r.randint(1, 12), r.randint(1, 28)
        h = r.randint(7, 20)
        kind = i % 8
        ev = ["BEGIN:VEVENT", f"UID:stress-event-{i}@reslex.test", "DTSTAMP:20261201T000000Z", f"SUMMARY:{esc('Событие %d: встреча, обсуждение; итоги' % i)}"]
        if kind == 0:
            ev += [f"DTSTART;VALUE=DATE:{y}{m:02d}{d:02d}", f"DTEND;VALUE=DATE:{y}{m:02d}{d + 1:02d}"]
        elif kind == 1:
            ev += [f"DTSTART;TZID=Europe/Moscow:{y}{m:02d}{d:02d}T{h:02d}0000", "DURATION:PT1H30M", "RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR;UNTIL=20271231T000000Z",
                   f"EXDATE;TZID=Europe/Moscow:{y}{m:02d}{d:02d}T{h:02d}0000"]
        elif kind == 2:
            ev += [f"DTSTART:{y}{m:02d}{d:02d}T{h:02d}0000Z", f"DTEND:{y}{m:02d}{d:02d}T{h + 1:02d}0000Z", "RRULE:FREQ=MONTHLY;BYDAY=2TU;COUNT=12",
                   "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Напоминание", "TRIGGER:-PT15M", "END:VALARM"]
        elif kind == 3:
            ev += [f"DTSTART;TZID=\"Russian Standard Time\":{y}{m:02d}{d:02d}T{h:02d}3000", f"DTEND;TZID=\"Russian Standard Time\":{y}{m:02d}{d:02d}T{h + 1:02d}0000"]
        elif kind == 4:
            ev += [f"DTSTART:{y}{m:02d}{d:02d}T{h:02d}0000", f"DTEND:{y}{m:02d}{d:02d}T{h:02d}4500", "STATUS:CANCELLED"]
        else:
            ev += [f"DTSTART:{y}{m:02d}{d:02d}T{h:02d}0000", f"DTEND:{y}{m:02d}{d:02d}T{h + 2:02d}0000",
                   f"LOCATION:{esc('Офис, переговорная %d' % (i % 9))}", f"CATEGORIES:Работа,Проект {i % 5}",
                   "DESCRIPTION:" + esc("Подробное описание события, которое занимает больше 75 байт и должно переноситься по правилам RFC 5545. " * 2)]
        ev.append("END:VEVENT")
        out += [fold(x) for x in ev]
        if kind == 1 and i % 16 == 1:
            # перенесённый экземпляр серии
            out += [fold(x) for x in ["BEGIN:VEVENT", f"UID:stress-event-{i}@reslex.test", f"RECURRENCE-ID;TZID=Europe/Moscow:{y}{m:02d}{d:02d}T{h:02d}0000",
                                      f"DTSTART;TZID=Europe/Moscow:{y}{m:02d}{d:02d}T{(h + 3) % 24:02d}0000", "DURATION:PT1H", f"SUMMARY:Перенесено {i}", "END:VEVENT"]]
    for i in range(n // 3):
        out += [fold(x) for x in ["BEGIN:VTODO", f"UID:stress-task-{i}@reslex.test", f"SUMMARY:Задача {i}", f"DUE;VALUE=DATE:2026{(i % 12) + 1:02d}15",
                                  f"PRIORITY:{[1, 5, 9][i % 3]}", "STATUS:" + ("COMPLETED" if i % 4 == 0 else "NEEDS-ACTION"),
                                  *(["COMPLETED:20261101T100000Z"] if i % 4 == 0 else []),
                                  *([f"RELATED-TO:stress-task-{i - 1}@reslex.test"] if i % 5 == 1 else []), "END:VTODO"]]
    out.append("END:VCALENDAR")
    return "\r\n".join(out) + "\r\n"


def phone_contacts_script(n, first_raw_id):
    """sh-сценарий: n контактов в адресной книге Android (разные типы данных, как у реального пользователя)."""
    r = random.Random(3)
    lines = ["#!/system/bin/sh", "set +e"]
    u = "content://com.android.contacts"

    def data(rid, mime, **kw):
        binds = " ".join(f"--bind {k}:{t}:'{v}'" for k, (t, v) in kw.items())
        lines.append(f"content insert --uri {u}/data --bind raw_contact_id:i:{rid} --bind mimetype:s:{mime} {binds}")

    for i in range(n):
        rid = first_raw_id + i
        lines.append(f"content insert --uri {u}/raw_contacts --bind account_type:n: --bind account_name:n:")
        fn, ln = r.choice(FIRST), f"{r.choice(LAST)}Тел{i}"
        data(rid, "vnd.android.cursor.item/name", data1=("s", f"{fn} {ln}"), data2=("s", fn), data3=("s", ln))
        data(rid, "vnd.android.cursor.item/phone_v2", data1=("s", f"+7 921 555-{i // 100 % 10}{i % 100:02d}-0{i % 10}"), data2=("i", 2))
        if i % 2 == 0:
            data(rid, "vnd.android.cursor.item/phone_v2", data1=("s", f"8 (812) 333-0{i % 10}-{i % 100:02d}"), data2=("i", 3))
            data(rid, "vnd.android.cursor.item/email_v2", data1=("s", f"phone{i}@mail.ru"), data2=("i", 1))
        if i % 3 == 0:
            data(rid, "vnd.android.cursor.item/organization", data1=("s", r.choice(ORGS).replace("'", "")), data4=("s", "Инженер"))
            data(rid, "vnd.android.cursor.item/contact_event", data1=("s", f"--{(i % 12) + 1:02d}-{(i % 27) + 1:02d}"), data2=("i", 3))
        if i % 4 == 0:
            data(rid, "vnd.android.cursor.item/postal-address_v2", data1=("s", f"Санкт-Петербург, ул. Ленина, {i}"), data2=("i", 1))
            data(rid, "vnd.android.cursor.item/note", data1=("s", f"Заметка из телефона {i}"))
        if i % 5 == 0:
            data(rid, "vnd.android.cursor.item/nickname", data1=("s", f"Ник{i}"))
            data(rid, "vnd.android.cursor.item/website", data1=("s", f"https://site{i}.ru"))
    lines.append("echo SEEDED")
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    import sys
    open(sys.argv[1] if len(sys.argv) > 1 else "/tmp/stress.vcf", "w", encoding="utf-8", newline="").write(vcf(1500))
    open(sys.argv[2] if len(sys.argv) > 2 else "/tmp/stress.ics", "w", encoding="utf-8", newline="").write(ics(1500))


# ---------------- кириллица в разных кодировках ----------------

def _mojibake1251(s):
    """UTF-8, показанный как Windows-1251 (как его «видит» Блокнот/Excel), — пример пользователя «Р›СЃСЂ РџСЂРѕ Р”РёСЃРї»."""
    return "".join("\u0098" if b == 0x98 else bytes([b]).decode("cp1251") for b in s.encode("utf-8"))


def _card(first, last, tag, version="3.0", extra=""):
    return (f"BEGIN:VCARD\r\nVERSION:{version}\r\nN:{last};{first};;;\r\nFN:{first} {last}\r\n"
            f"ORG:ООО «Кодировка»\r\nTITLE:Проверка {tag}\r\nEMAIL:{tag}@enctest.ru\r\nTEL:+7 900 100-{sum(map(ord, tag)) % 1000:03d}-{len(tag):02d}\r\n{extra}END:VCARD\r\n")


def _event(title, tag, day):
    return (f"BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Тест//RU\r\nBEGIN:VEVENT\r\nUID:enc-{tag}\r\n"
            f"DTSTART:202612{day:02d}T100000\r\nDTEND:202612{day:02d}T110000\r\nSUMMARY:{title}\r\n"
            f"LOCATION:Переговорная enctest\r\nDESCRIPTION:Кодировка {tag}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n")


ENC_CONTACTS = {  # файл → (ожидаемое имя в приложении)
    "enc_utf8_folded.vcf": "Анна Утфова",
    "enc_cp1251.vcf": "Борис Виндоусов",
    "enc_koi8r.vcf": "Вера Коиева",
    "enc_cp866.vcf": "Глеб Досов",
    "enc_utf16.vcf": "Дарья Юникодова",
    "enc_qp1251.vcf": "Егор Кьюпиев",
    "enc_mojibake.vcf": "Лср Про Дисп",
}
ENC_EVENTS = {
    "enc_cp1251.ics": "Встреча Виндоус",
    "enc_utf16.ics": "Встреча Юникод",
    "enc_mojibake.ics": "Встреча Кракозябры",
}


def encoding_files():
    """Файлы с кириллицей в разных кодировках: имя → байты."""
    f = {}
    # UTF-8 со свёрткой строки посреди двухбайтной буквы (так режут некоторые экспортёры)
    raw = _card("Анна", "Утфова", "utf8", extra="NOTE:Длинная заметка, которая сворачивается посреди буквы — проверка склейки строк\r\n").encode("utf-8")
    note = raw.index(b"NOTE:")
    f["enc_utf8_folded.vcf"] = raw[:note + 21] + b"\r\n " + raw[note + 21:]
    f["enc_cp1251.vcf"] = _card("Борис", "Виндоусов", "cp1251", version="2.1").encode("cp1251")
    f["enc_koi8r.vcf"] = _card("Вера", "Коиева", "koi8r").replace("«", '"').replace("»", '"').encode("koi8_r")
    f["enc_cp866.vcf"] = _card("Глеб", "Досов", "cp866").replace("«", '"').replace("»", '"').encode("cp866")
    f["enc_utf16.vcf"] = b"\xff\xfe" + _card("Дарья", "Юникодова", "utf16").encode("utf-16-le")
    qp = "".join(f"={b:02X}" for b in "Кьюпиев;Егор;;;".encode("cp1251"))
    f["enc_qp1251.vcf"] = (f"BEGIN:VCARD\r\nVERSION:2.1\r\nN;CHARSET=WINDOWS-1251;ENCODING=QUOTED-PRINTABLE:{qp}\r\n"
                           f"EMAIL:qp1251@enctest.ru\r\nEND:VCARD\r\n").encode("ascii")
    f["enc_mojibake.vcf"] = _mojibake1251(_card("Лср Про", "Дисп", "mojibake")).encode("utf-8")
    f["enc_cp1251.ics"] = _event("Встреча Виндоус", "cp1251", 14).encode("cp1251")
    f["enc_utf16.ics"] = b"\xff\xfe" + _event("Встреча Юникод", "utf16", 15).encode("utf-16-le")
    f["enc_mojibake.ics"] = _mojibake1251(_event("Встреча Кракозябры", "mojibake", 16)).encode("utf-8")
    return f
