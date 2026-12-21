package io.github.reslex.pim.data

import java.time.LocalDate
import java.time.LocalTime

/** Демонстрационные данные при первом запуске. */
object SampleData {
    fun create(): Db {
        val today = LocalDate.now(Fmt.zone)
        fun at(d: LocalDate, h: Int, m: Int = 0) = Fmt.ms(d.atTime(LocalTime.of(h, m)))

        val ivan = Contact(
            firstName = "Иван", lastName = "Петров", company = "ООО «Ромашка»", jobTitle = "Менеджер проектов",
            phones = listOf(LV("Мобильный", "+7 900 123-45-67")), emails = listOf(LV("Рабочий", "ivan.petrov@example.com")),
            address = "Санкт-Петербург, Невский пр., 1", group = "Работа", favorite = true,
            birthday = Fmt.ms(today.plusDays(3).withYear(1988)), tags = listOf("Проект Альфа"),
        )
        val maria = Contact(
            firstName = "Мария", lastName = "Иванова", phones = listOf(LV("Мобильный", "+7 911 765-43-21")),
            emails = listOf(LV("Личный", "maria@example.com")), group = "Семья", tags = listOf("Личное"),
        )
        val meeting = Event(
            title = "Встреча по проекту Альфа", location = "Переговорная 3", start = at(today, 11), end = at(today, 12, 30),
            category = 3, reminderMin = 15, tags = listOf("Проект Альфа"), links = listOf("C:${ivan.id}"),
        )
        val gym = Event(title = "Спортзал", start = at(today.plusDays(1), 19), end = at(today.plusDays(1), 20, 30), category = 1, recurrence = Recurrence.WEEKLY, tags = listOf("Личное", "Здоровье"))
        val vacation = Event(title = "Отпуск", start = Fmt.ms(today.plusDays(10)), end = Fmt.ms(today.plusDays(17)), allDay = true, category = 4, tags = listOf("Личное"))
        val parent = TaskItem(title = "Подготовить отчёт по проекту Альфа", priority = 2, status = TaskStatus.IN_PROGRESS, due = at(today.plusDays(2), 18), tags = listOf("Проект Альфа"), links = listOf("E:${meeting.id}"))
        val sub1 = TaskItem(parentId = parent.id, title = "Собрать данные", status = TaskStatus.DONE, percent = 100)
        val sub2 = TaskItem(parentId = parent.id, title = "Написать выводы", status = TaskStatus.IN_PROGRESS, percent = 40)
        val sub3 = TaskItem(parentId = parent.id, title = "Согласовать с Иваном", links = listOf("C:${ivan.id}"))
        val buy = TaskItem(title = "Купить продукты", priority = 1, due = at(today, 20), tags = listOf("Личное"))
        val call = TaskItem(title = "Позвонить в банк", priority = 3, due = at(today.minusDays(1), 12), tags = listOf("Финансы"))
        val welcome = NoteItem(
            title = "Добро пожаловать в Reslex PIM", pinned = true, color = 1,
            content = """
                # Reslex PIM
                Персональный информационный менеджер: **календарь, задачи, заметки, контакты и пароли** в одном приложении.

                ## Модули
                - **Сегодня** — сводка событий, задач и дней рождения
                - **Календарь** — виды День, Неделя, Месяц, Год и Повестка
                - **Задачи** — дерево, список и Канбан
                - **Заметки** — иерархия и *Markdown*
                - **Контакты** — группы, звонки, пользовательские поля
                - **Пароли** — генератор и шифрование AES-256

                ## Возможности
                - Перекрёстные ссылки между любыми элементами, файлами и веб-страницами
                - Теги с цветами для объединения элементов всех модулей в проекты
                - Все данные — в одном файле базы SQLite (*.rpim), можно вести несколько баз
                - Вложения (файлы, фото) в любом разделе хранятся внутри файла базы
                - Пункт «Reslex» в меню «Поделиться» любого приложения: текст, ссылки и файлы попадают в заметки, задачи, события
                - Шаблоны элементов и повторяющиеся задачи
                - [ ] Попробуйте отметить этот пункт в режиме просмотра

                > Установите мастер-пароль в разделе «База данных», чтобы зашифровать весь файл базы (SQLCipher, AES-256).

                | Формат | Импорт | Экспорт |
                |---|---|---|
                | ICS | да | да |
                | VCF | да | да |
                | JSON | да | да |
            """.trimIndent(),
        )
        val ideas = NoteItem(title = "Идеи", content = "Список идей для проекта", links = listOf("U:https://github.com/v3dot14-afk/ReslexCMS"))
        val ideaChild = NoteItem(parentId = ideas.id, title = "Мобильное приложение", content = "## Требования\n- Офлайн-режим\n- Перенос базы одним файлом", tags = listOf("Проект Альфа"))
        val pw = PasswordEntry(title = "Почта", login = "ivan@example.com", password = "Xk#9vQ!m2Lp", url = "https://mail.example.com", group = "Интернет", tags = listOf("Проект Альфа"))
        val pw2 = PasswordEntry(title = "Онлайн-банк", login = "client123", password = "S3cure-Pa55!", url = "https://bank.example.com", group = "Финансы", tags = listOf("Финансы"))
        val tplTask = TaskItem(title = "Еженедельный отчёт", notes = "- [ ] Собрать цифры\n- [ ] Написать выводы\n- [ ] Отправить руководителю", priority = 2, tags = listOf("Работа"), recurrence = Recurrence.WEEKLY)
        val tplNote = NoteItem(title = "Протокол встречи", content = "## Участники\n- \n\n## Решения\n1. \n\n## Задачи\n- [ ] ")

        // карта мыслей: узел «Подготовить отчёт» связан с задачей, узел «Идеи» — с заметкой
        var mm = MindOps.fromMarkdown(
            """
            # Проект Альфа
            - Цели
              - Запуск в марте
              - 1000 пользователей
            - Задачи
              - Подготовить отчёт
              - Дизайн экранов
              - Тестирование
            - Команда
              - Иван
              - Мария
            - Идеи
              - Офлайн-режим
              - Виджеты
            - Риски
              - Сроки
              - Бюджет
            """.trimIndent(), "Проект Альфа",
        ).copy(tags = listOf("Проект Альфа"))
        mm.nodes.firstOrNull { it.text == "Подготовить отчёт" }?.let { n -> mm = MindOps.update(mm, n.id) { it.copy(ref = "T:${parent.id}", icon = "🎯") } }
        mm.nodes.firstOrNull { it.text == "Идеи" }?.let { n -> mm = MindOps.update(mm, n.id) { it.copy(ref = "N:${ideas.id}") } }
        mm.nodes.firstOrNull { it.text == "Риски" }?.let { n -> mm = MindOps.update(mm, n.id) { it.copy(icon = "⚠️") } }
        mm = mm.copy(links = listOf("T:${parent.id}", "N:${ideas.id}"))

        return Db(
            events = listOf(meeting, gym, vacation),
            tasks = listOf(parent, sub1, sub2, sub3, buy, call),
            notes = listOf(welcome, ideas, ideaChild),
            contacts = listOf(ivan.copy(links = listOf("E:${meeting.id}", "T:${sub3.id}")), maria),
            passwords = listOf(pw, pw2),
            mindmaps = listOf(mm),
            templates = listOf(
                Template(type = ItemType.TASK, name = "Еженедельный отчёт", data = JsonCodec.encodeItem(tplTask).toString()),
                Template(type = ItemType.NOTE, name = "Протокол встречи", data = JsonCodec.encodeItem(tplNote).toString()),
            ),
            tagInfo = listOf(
                TagInfo("Проект Альфа", 0), TagInfo("Личное", 3), TagInfo("Финансы", 5), TagInfo("Здоровье", 2),
            ).associateBy { tagKey(it.name) },
        ).withLinks("E:${meeting.id}") { it + "T:${parent.id}" }
            .withLinks("T:${call.id}") { it + "P:${pw2.id}" }
            .withLinks("P:${pw2.id}") { it + "T:${call.id}" }
            .withLinks("T:${parent.id}") { it + mm.ref }
            .withLinks("N:${ideas.id}") { it + mm.ref }
    }
}
