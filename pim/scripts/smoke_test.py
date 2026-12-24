#!/usr/bin/env python3
"""Смоук-тест Reslex PIM на эмуляторе: обход всех модулей, скриншоты, проверка падений."""
import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

APK, OUT = sys.argv[1], sys.argv[2]
PKG = "io.github.reslex.pim"
NS = "io.github.reslex.pim"  # пакет классов (namespace), с 2.1 совпадает с applicationId
os.makedirs(OUT, exist_ok=True)
failures = []

# все аннотации (::notice/::warning/::error) дублируются в файл: GitHub показывает не больше 10 на шаг
LOG = os.path.join(OUT, "smoke_log.txt")
open(LOG, "w", encoding="utf-8").close()
_print = print


def print(*a, **k):  # noqa: A001
    _print(*a, **k)
    s = " ".join(map(str, a))
    if s.startswith("::"):
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(s + "\n")



def sh(cmd):
    return subprocess.run(cmd, shell=True, capture_output=True, text=True).stdout


def adb(c):
    return sh(f"adb {c}")


def dump():
    for _ in range(4):
        adb("shell uiautomator dump /sdcard/ui.xml")
        x = adb("shell cat /sdcard/ui.xml")
        if "<hierarchy" in x:
            try:
                root = ET.fromstring(x[x.index("<hierarchy"):].encode("utf-8"))
            except ET.ParseError:
                time.sleep(1)
                continue
            if dismiss_anr(root):
                continue
            return root
        time.sleep(1)
    return None


def dismiss_anr(root):
    """Закрывает системный диалог «System UI isn't responding» эмулятора (кнопка Wait)."""
    texts = [n.get("text", "") for n in root.iter("node")]
    if not any("isn't responding" in t or "не отвечает" in t for t in texts):
        return False
    for n in root.iter("node"):
        if n.get("text", "") in ("Wait", "Подождать"):
            x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
            adb(f"shell input tap {(x1 + x2) // 2} {(y1 + y2) // 2}")
            print("::notice::Закрыт системный диалог эмулятора «не отвечает»")
            time.sleep(2)
            return True
    return False


def tap(label, exact=True, timeout=8, ci=False):
    end = time.time() + timeout
    while time.time() < end:
        root = dump()
        if root is not None:
            found = None
            for n in root.iter("node"):
                t, d = n.get("text", ""), n.get("content-desc", "")
                if ci:  # без учёта регистра (в WebView подписи часто в верхнем регистре через CSS)
                    t, d, lb = t.casefold(), d.casefold(), label.casefold()
                else:
                    lb = label
                if t == lb or d == lb or (not exact and (lb in t or lb in d)):
                    found = n  # берём последний (верхний слой, например боковое меню)
            if found is not None:
                x1, y1, x2, y2 = map(int, re.findall(r"\d+", found.get("bounds")))
                adb(f"shell input tap {(x1 + x2) // 2} {(y1 + y2) // 2}")
                time.sleep(1.5)
                return True
        time.sleep(1)
    print(f"WARN Элемент не найден: {label}")
    return False


def shot(name):
    time.sleep(1)
    dump()  # закрывает системный ANR-диалог эмулятора, если он появился
    sh(f"adb exec-out screencap -p > '{OUT}/{name}.png'")
    check(name)


def back():
    adb("shell input keyevent 4")
    time.sleep(1.5)


def alive():
    return adb(f"shell pidof {PKG}").strip() != ""


def check(step):
    if not alive():
        failures.append(step)
        print(f"::error::Приложение не запущено после шага {step}")
        report_crash(step)
        adb("logcat -c")
        adb(f"shell am start -n {PKG}/{NS}.MainActivity")
        time.sleep(5)


def swipe_up(n=1):
    for _ in range(n):
        adb("shell input swipe 540 1900 540 700 300")
        time.sleep(0.8)


def find_scrolling(label, max_swipes=6):
    """Прокручивает экран вниз, пока элемент не появится, затем нажимает его."""
    for _ in range(max_swipes):
        if tap(label, timeout=2):
            return True
        adb("shell input swipe 540 1700 540 1000 300")
        time.sleep(0.8)
    print(f"::warning::Элемент не найден при прокрутке: {label}")
    return False


def hide_keyboard():
    if "mInputShown=true" in adb("shell dumpsys input_method"):
        back()


def type_into(label, text):
    tap(label)
    adb(f"shell input text '{text}'")
    time.sleep(0.8)


def restart():
    adb(f"shell am force-stop {PKG}")
    time.sleep(1)
    adb(f"shell am start -n {PKG}/{NS}.MainActivity")
    time.sleep(6)


def bounds_of(label):
    root = dump()
    if root is None:
        return None
    for n in root.iter("node"):
        if n.get("text", "") == label or n.get("content-desc", "") == label:
            return list(map(int, re.findall(r"\d+", n.get("bounds"))))
    return None


def check_wysiwyg_table():
    """Визуальный редактор: таблица заметки «Добро пожаловать» — сетка полей-ячеек, без «|» в тексте."""
    edits, cells, raw = [], [], []
    for k in range(5):
        root = dump()
        if root is None:
            return
        edits = [n.get("text", "") for n in root.iter("node") if n.get("class", "").endswith("EditText")]
        cells = [t for t in edits if t in ("Формат", "ICS", "VCF", "Импорт")]
        raw = [t for t in edits if "|---" in t or "| ICS" in t]
        if raw or len(cells) >= 3:
            break
        adb("shell input swipe 540 1700 540 1100 300"); time.sleep(0.8)
    shot("15d_note_table_grid")
    if raw:
        print("::error::В визуальном редакторе таблица показана текстом Markdown")
        failures.append("wysiwyg_table")
    elif len(cells) >= 3:
        print(f"::notice::Визуальный редактор: таблица — сетка ячеек ({len(edits)} полей, ячейки {', '.join(cells)})")
    else:
        print(f"::warning::Ячейки таблицы не найдены на экране (полей: {len(edits)})")


def swipe_row_left(label, times=1):
    """Прокручивает горизонтальный ряд (например, панель форматирования), где находится элемент."""
    b = bounds_of(label)
    if b:
        y = (b[1] + b[3]) // 2
        for _ in range(times):
            adb(f"shell input swipe 1000 {y} 150 {y} 400")
            time.sleep(1)


def nav(item):
    tap("Меню")
    time.sleep(0.5)
    tap(item)


# Эмулятор после загрузки часто показывает «System UI isn't responding» — ждём и закрываем
time.sleep(20)
for _ in range(3):
    adb("shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS")
    dump()
    time.sleep(2)
adb("logcat -G 16M")
adb("logcat -c")
print(adb(f"install -r -g {APK}"))
adb(f"shell am start -n {PKG}/{NS}.MainActivity")
time.sleep(8)
adb("shell input keyevent 4") if "Разрешить" in adb("shell dumpsys window | grep mCurrentFocus") else None



def report_crash(tag):
    """Печатает стек первого падения приложения из logcat (если было). Возвращает True при падении."""
    lines = adb("logcat -d").splitlines()
    idx = [i for i, l in enumerate(lines) if "FATAL EXCEPTION" in l and i + 1 < len(lines) and PKG in lines[i + 1]]
    if not idx:
        return False
    i = idx[0]
    msg = "%0A".join(l.split("AndroidRuntime:", 1)[-1].strip() for l in lines[i:i + 60] if "AndroidRuntime" in l)
    print(f"::error title=Crash ({tag})::{msg}")
    return True


shot("01_today")
if report_crash("запуск") or not alive():
    # без работающего приложения остальные шаги бессмысленны — завершаем быстро
    sh(f"adb exec-out screencap -p > '{OUT}/01_today.png'")
    print("::error::Приложение не запускается — смоук-тест прерван")
    sys.exit(1)

# «Поделиться» → Reslex из другого приложения и «В Reslex» для выделенного текста
adb(f"shell am start -n {PKG}/{NS}.ShareActivity -a android.intent.action.SEND -t text/plain "
    "--es android.intent.extra.SUBJECT 'Shared-article' --es android.intent.extra.TEXT 'Read-later-https://example.com/article'")
time.sleep(3); shot("02_share_sheet")
tap("Сохранить"); time.sleep(2); check("02_share_saved")
adb(f"shell am start -n {PKG}/{NS}.ShareActivity -a android.intent.action.PROCESS_TEXT -t text/plain "
    "--es android.intent.extra.PROCESS_TEXT 'Call-the-dentist'")
time.sleep(3); tap("Задача"); shot("03_process_text")
tap("Сохранить"); time.sleep(2); check("03_process_text_saved")
adb(f"shell am start -n {PKG}/{NS}.MainActivity"); time.sleep(3)
nav("Календарь")
tap("Месяц"); shot("04_calendar_month")
tap("Неделя"); shot("05_calendar_week")
tap("День"); shot("06_calendar_day")
tap("Год"); shot("07_calendar_year")
tap("Повестка"); shot("08_calendar_agenda")
tap("Месяц")
tap("Новое событие"); shot("09_event_editor"); back()
nav("Задачи")
tap("Дерево"); shot("10_tasks_tree")
tap("Канбан"); shot("11_tasks_kanban")
tap("Список"); shot("12_tasks_list")
tap("Дерево")
tap("Подготовить отчёт по проекту Альфа"); shot("13_task_editor"); swipe_up(3); shot("13b_task_tags_links"); back()
nav("Заметки")
tap("Дерево")
tap("Добро пожаловать в Reslex PIM"); shot("14_note_preview")
tap("Редактировать", timeout=3); shot("15_note_edit")
hide_keyboard()
find_scrolling("Визуально"); shot("15b_note_code"); tap("Markdown")
hide_keyboard(); check_wysiwyg_table()
swipe_up(4); shot("15c_note_attachments"); hide_keyboard(); back()
tap("Карточки"); shot("16_notes_cards"); tap("Дерево")
nav("Контакты"); shot("17_contacts")
tap("Иван Петров"); shot("18_contact_view"); swipe_up(3); shot("18b_contact_tags_links"); back()
nav("Пароли"); shot("19_passwords")
tap("Генератор паролей"); shot("20_password_generator"); back()
tap("Почта"); shot("21_password_editor"); back()
nav("Поиск"); shot("22_search"); hide_keyboard()
nav("Корзина"); shot("23_trash")
nav("Настройки"); shot("24_settings")
find_scrolling("Названия категорий"); shot("24b_categories"); back()
nav("Сегодня")
tap("Меню"); shot("25_drawer"); back()

# Сайты ReslexCMS: список → «Добавить сайт» → окно сайта (WebView с приложением редакции из APK)
def focus():
    return adb("shell dumpsys window | grep mCurrentFocus")


def screen_text():
    root = dump()
    return " ".join(n.get("text", "") + " " + n.get("content-desc", "") for n in root.iter("node")) if root is not None else ""


nav("Сайты"); shot("25b_sites")
if tap("Добавить сайт") or tap("Подключить сайт"):
    time.sleep(8)
    shot("25c_site_login")
    if "SiteActivity" not in focus():
        failures.append("sites")
        print("::error title=Сайты::Окно сайта не открылось: " + focus().strip()[:200])
    else:
        txt = screen_text()
        # язык веб-части — как в системе (на эмуляторе обычно английский)
        en = "site address" in txt.casefold() and "адрес сайта" not in txt.casefold()
        L = (lambda ru, eng: eng if en else ru)
        if "адрес сайта" in txt.casefold() or "site address" in txt.casefold():
            print("::notice title=Сайты::Окно сайта открыто, форма входа веб-приложения видна (%s)" % ("en" if en else "ru"))
            # HTTP-адрес отклоняется: веб-приложение получает флаг httpsOnly через мост
            if tap(L("Адрес сайта", "Site address"), exact=False, ci=True):
                adb("shell input text 'http://example.org'"); time.sleep(0.5)
                if tap(L("Логин", "User name"), exact=False, ci=True):
                    adb("shell input text 'editor'"); time.sleep(0.5)
                if tap(L("Пароль", "Password"), exact=False, ci=True):
                    adb("shell input text 'secret12'"); time.sleep(0.5)
                hide_keyboard()
                tap(L("Войти", "Sign in"), ci=True); time.sleep(2)
                need = L("Нужен адрес с HTTPS", "An HTTPS address is required").casefold()
                seen, txt = False, ""
                for _ in range(4):  # дерево доступности WebView обновляется с задержкой
                    txt = screen_text()
                    if need in txt.casefold():
                        seen = True
                        break
                    time.sleep(1.5)
                shot("25d_site_https_only")
                if seen:
                    print("::notice title=Сайты::HTTP-адрес отклонён: нужен HTTPS")
                else:
                    print("::warning title=Сайты::Не видно сообщения о том, что нужен HTTPS (проверьте скриншот 25d): "
                          + " ".join(txt.split())[:300])
        else:
            print("::warning title=Сайты::Форма входа в WebView не распознана (проверьте скриншот 25c): " + txt[:200])
        # кнопка ☰ веб-приложения открывает боковое меню Reslex PIM
        hide_keyboard()
        if tap(L("Меню", "Menu"), timeout=4):
            time.sleep(1); shot("25e_site_menu")
            menu_txt = screen_text()
            if "Календарь" in menu_txt and "Сайты" in menu_txt:
                print("::notice title=Сайты::Кнопка ☰ в окне сайта открывает боковое меню PIM")
            else:
                failures.append("site menu")
                print("::error title=Сайты::Кнопка ☰ не открыла боковое меню (25e): " + " ".join(menu_txt.split())[:200])
            back(); time.sleep(1)
            if "Календарь" in screen_text():
                print("::warning title=Сайты::«Назад» не закрыл боковое меню окна сайта")
        else:
            print("::warning title=Сайты::Кнопка ☰ в окне сайта не найдена")
    hide_keyboard()
    back(); time.sleep(2)
    if "SiteActivity" in focus():
        back(); time.sleep(2)
    if "SiteActivity" in focus():
        print("::warning title=Сайты::Кнопка «Назад» не закрыла окно сайта")
        adb(f"shell am start -n {PKG}/{NS}.MainActivity"); time.sleep(2)
    if report_crash("сайты"):
        failures.append("sites-crash")
    check("25e_sites_back")
else:
    failures.append("sites")
    print("::error title=Сайты::Нет кнопки «Добавить сайт»")
nav("Сегодня")

# Теги: менеджер, проект по тегу, фильтр модуля
nav("Теги"); shot("26_tags")
tap("Проект Альфа"); shot("27_tag_project"); back()
nav("Задачи"); tap("Фильтр по тегу"); tap("#Проект Альфа"); shot("28_tasks_tag_filter"); tap("Сбросить фильтр")

# Файл базы данных SQLite
nav("База данных"); shot("29_database")
swipe_up(1); shot("29b_database_transfer")
swipe_up(2); shot("30_database_files")
# заметка, созданная через «Поделиться», найдена поиском
# ---------- Версия 1.3: новые функции ----------
nav("Сегодня"); tap("Настроить экран"); shot("35_today_setup"); back()
tap("Период…"); shot("36_today_range"); back()
nav("Календарь"); tap("Повестка недели"); shot("37_calendar_week_agenda")
tap("Неделя"); shot("38_calendar_week_numbers"); tap("Месяц")
tap("Новое событие"); swipe_up(1); shot("39_event_recurrence"); back()
nav("Задачи"); tap("Ещё"); tap("Фильтр…"); shot("40_tasks_filter"); back()
tap("Ещё"); tap("Поля в списке…"); shot("41_tasks_columns"); back()
tap("Ещё"); tap("Печать и экспорт…"); shot("42_tasks_print"); back()
nav("Заметки"); tap("Добро пожаловать в Reslex PIM"); tap("Редактировать", timeout=3)
shot("43_note_toolbar"); swipe_row_left("Визуально", times=3); shot("43b_note_toolbar_end")
if tap("Таблица", timeout=3):
    # в визуальном режиме таблица вставляется в текст и правится сеткой ячеек
    time.sleep(1); adb("shell input text Format"); time.sleep(1)
    shot("44_note_table_inline"); hide_keyboard()
if tap("Рисунок", timeout=3):
    adb("shell input swipe 300 1100 800 1400 500"); adb("shell input swipe 300 1400 800 1100 500")
    shot("45_note_drawing"); tap("Вставить"); time.sleep(2); shot("46_note_drawing_inserted")
hide_keyboard(); back()
nav("Контакты"); tap("Ещё"); shot("47_contacts_menu")
tap("Слияние: письма по шаблону", exact=False); shot("48_mail_merge"); back()
tap("Ещё"); tap("Печать наклеек"); shot("49_labels"); back()
nav("Пароли"); shot("50_passwords_groups")
nav("Поиск"); hide_keyboard(); tap("Расширенный поиск"); shot("51_advanced_search"); back()
nav("База данных"); find_scrolling("Синхронизация по Wi-Fi"); shot("52_wifi_sync"); back()
find_scrolling("Архивировать старые данные"); shot("53_archive"); back()
nav("Настройки"); find_scrolling("Включить автозаполнение", max_swipes=8); time.sleep(2); shot("54_autofill_settings"); back(); time.sleep(1)
adb(f"shell am start -n {PKG}/{NS}.MainActivity"); time.sleep(3)

nav("Поиск"); type_into("Поиск во всех модулях или #тег", "Shared"); shot("30b_search_shared"); hide_keyboard()

# ---------- Версия 1.4: темы Reslex ----------
nav("Настройки"); shot("55_settings_themes")
tap("Кармин"); time.sleep(1); shot("56_theme_carmine")
nav("Заметки"); shot("57_theme_carmine_notes")
for name, swipes, module, sname in [("Бордо", 1, "Календарь", "58_theme_bordeaux"), ("Сливки", 1, "Задачи", "59_theme_cream"),
                                    ("Графит", 1, "Контакты", "60_theme_graphite"), ("Полночь", 2, "Сегодня", "61_theme_midnight")]:
    nav("Настройки"); time.sleep(1)
    swipe_row_left("Reslex светлая", times=swipes)
    tap(name); time.sleep(1)
    nav(module); shot(sname)
nav("Настройки"); time.sleep(1); tap("Reslex светлая"); time.sleep(1)
find_scrolling("Режим редактора"); shot("62_editor_settings")

# ---------- Версия 1.5: карты мыслей ----------
nav("Карты мыслей"); time.sleep(2); shot("63_mindmaps_list")
tap("Проект Альфа"); time.sleep(3); shot("64_mindmap_editor")
adb("shell input tap 540 1316"); time.sleep(1.5)  # центр холста — корневой узел (карта вписана при открытии)
shot("65_mindmap_node_selected")
if tap("Дочерний", timeout=3):
    adb("shell input text 'Widgets'"); time.sleep(1); shot("66_mindmap_inline_edit")
    tap("Готово", timeout=3); hide_keyboard(); time.sleep(1); shot("67_mindmap_node_added")
if tap("Свойства", timeout=3):
    time.sleep(1); shot("68_mindmap_node_props"); tap("Отмена", timeout=3)
if tap("Структура", timeout=3):
    shot("69_mindmap_outline"); tap("Карта", timeout=3)
for _ in range(3):
    if bounds_of("Новая карта") or bounds_of("Меню"):
        break
    back()
if not bounds_of("Новая карта"):
    adb(f"shell am start -n {PKG}/{NS}.MainActivity"); time.sleep(2); nav("Карты мыслей"); time.sleep(1)
for attempt in range(3):
    b = bounds_of("Новая карта")
    if b:
        adb(f"shell input tap {(b[0] + b[2]) // 2} {(b[1] + b[3]) // 2}")
    else:
        adb("shell input tap 840 2150")  # FAB в правом нижнем углу
    time.sleep(2)
    if bounds_of("Новая карта мыслей") or bounds_of("SWOT-анализ"):
        break
else:
    r = dump()
    seen = [n.get("text") or n.get("content-desc") for n in r.iter("node")] if r is not None else []
    print("::warning title=Шаблоны::Диалог «Новая карта мыслей» не открылся; на экране: " + " | ".join(x for x in seen if x)[:400])
shot("70_mindmap_templates")
tap("SWOT-анализ"); time.sleep(3); shot("71_mindmap_swot"); back()

# ---------- Версия 1.5: виджеты ----------
def to_main():
    """Возвращает приложение на экран с кнопкой «Меню» (откуда работает nav)."""
    adb(f"shell am start -n {PKG}/{NS}.MainActivity"); time.sleep(3)
    for _ in range(4):
        if bounds_of("Меню"):
            return
        back()


def open_widgets():
    to_main(); nav("Настройки"); time.sleep(1)
    if not tap("Виджеты рабочего стола"):
        print("::warning::Не открылся экран «Виджеты»")
    time.sleep(2)


def pin_widget(title):
    """Прокручивает галерею до карточки, нажимает «На рабочий стол» и подтверждает в лаунчере."""
    open_widgets()
    btn = None
    for _ in range(8):
        root = dump()
        if root is not None:
            tb, btns = None, []
            for n in root.iter("node"):
                t = n.get("text", "")
                b = list(map(int, re.findall(r"\d+", n.get("bounds", "0,0,0,0"))))
                if t == title:
                    tb = b
                if t == "На рабочий стол":
                    btns.append(b)
            if tb:
                btn = next((b for b in sorted(btns, key=lambda x: x[1]) if b[1] > tb[1]), None)
                if btn and btn[3] < 2250:
                    break
                btn = None
        adb("shell input swipe 540 1700 540 1100 400"); time.sleep(1)
    if not btn:
        print(f"::warning::Кнопка добавления не найдена: {title}")
        return
    adb(f"shell input tap {(btn[0] + btn[2]) // 2} {(btn[1] + btn[3]) // 2}"); time.sleep(3)
    if not (tap("Add to home screen", exact=False, timeout=4) or tap("Add automatically", exact=False, timeout=2)
            or tap("ADD", exact=False, timeout=2) or tap("Добавить", exact=False, timeout=2)):
        print(f"::warning::Диалог лаунчера не появился: {title}")
    time.sleep(3)


open_widgets(); shot("72_widgets_gallery")
for title in ["Карта мыслей", "Быстрые действия"]:
    pin_widget(title)
placed = adb("shell dumpsys appwidget")
# каждый провайдер упоминается один раз и в списке объявлений — установленные виджеты = упоминания − 1
print("::notice::Виджеты на рабочем столе: " + ", ".join(
    f"{c}={max(0, placed.count('widget.' + c + '}') - 1)}" for c in ["MindMapWidget", "QuickWidget", "AgendaWidget", "TasksWidget"]))
open_widgets(); shot("77_widgets_counts")
adb("shell input keyevent 3"); time.sleep(5); dump()
sh(f"adb exec-out screencap -p > '{OUT}/73_home_widgets.png'")
open_widgets()
if tap("Тёмное"):
    time.sleep(2)
else:
    print("::warning::Не найдена тема виджетов «Тёмное»")
shot("76_widgets_theme_dark")
adb("shell input keyevent 3"); time.sleep(5)
sh(f"adb exec-out screencap -p > '{OUT}/75_home_widgets_dark.png'")
open_widgets(); tap("Как в системе"); time.sleep(1)
# 1.6: непрозрачность фона виджетов — ползунок на 50 %
b = bounds_of("Непрозрачность фона")
if b:
    y = b[3] + 70
    adb(f"shell input swipe 1000 {y} 560 {y} 600"); time.sleep(2)
    shot("90_widgets_alpha")
    adb("shell input keyevent 3"); time.sleep(5)
    sh(f"adb exec-out screencap -p > '{OUT}/91_home_widgets_alpha.png'")
else:
    print("::warning::Настройка «Непрозрачность фона» не найдена")
to_main()
# 1.6: цветовой круг для тега
nav("Теги"); time.sleep(1)
if tap("Проект Альфа") and tap("Изменить тег", timeout=4):
    if tap("Свой цвет", timeout=4):
        time.sleep(1)
        b = bounds_of("Яркость")
        if b:
            # центр круга (200 dp) примерно на 290 px выше подписи «Яркость»; касание ниже-левее центра — зелёно-голубой оттенок
            cy = b[1] - 290
            adb(f"shell input tap 420 {cy + 150}"); time.sleep(1)
        shot("89_tag_color_wheel")
    else:
        print("::warning::Кнопка «Свой цвет» не найдена")
    tap("Отмена", timeout=3)
else:
    print("::warning::Диалог тега не открылся")
to_main()

# ---------- Версия 1.6: стресс-тест «как пользователь» ----------
# Большие файлы vCard/iCalendar, повторный импорт (дубликатов быть не должно), импорт адресной книги
# телефона, прокрутка и поиск по тысячам записей; замеры времени и памяти выводятся в ::notice.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import stress_data  # noqa: E402

STRESS_N = 1500
timings = {}


def meminfo():
    m = re.search(r"TOTAL(?: PSS)?:?\s+(\d+)", adb(f"shell dumpsys meminfo {PKG}"))
    return int(m.group(1)) // 1024 if m else -1


def wait_share_closed(timeout=180):
    """Ждёт, пока окно ShareActivity закроется (импорт завершён). Возвращает секунды."""
    t0 = time.time()
    while time.time() - t0 < timeout:
        top = adb("shell dumpsys activity activities | grep -E 'topResumedActivity|mResumedActivity'")
        if "ShareActivity" not in top:
            return time.time() - t0
        time.sleep(0.5)
    print("::warning title=Стресс::Импорт не завершился за %d с" % timeout)
    return -1


def share_import(path, mime, button, tag):
    adb(f"shell am start -n {PKG}/{NS}.ShareActivity -a android.intent.action.SEND -t {mime} --eu android.intent.extra.STREAM file://{path}")
    time.sleep(3)
    adb("logcat -c")
    if not tap(button, timeout=10):
        print(f"::warning title=Стресс::Кнопка «{button}» не найдена ({tag})")
        back(); return -1
    # итог показывается в окне («Готово»); время импорта приложение пишет в logcat
    line, t0 = "", time.time()
    while time.time() - t0 < 180:
        line = adb("logcat -d -s ReslexImport:I")
        if "done ms=" in line:
            break
        time.sleep(0.5)
    m = re.search(r"done ms=(\d+) \| (.*)", line)
    time.sleep(0.5)
    sh(f"adb exec-out screencap -p > '{OUT}/{tag}.png'")  # окно с итогом импорта
    check(tag)
    if not m:
        print(f"::warning title=Стресс ({tag})::Импорт не завершился за 180 с")
        back(); return -1
    tap("Готово", timeout=5)
    time.sleep(1)
    if "Ошибка импорта" in m.group(2):
        print(f"::warning title=Стресс ({tag})::{m.group(2)}")
        return "ошибка"
    return round(int(m.group(1)) / 1000, 1)


mem0 = meminfo()
open("/tmp/stress.vcf", "w", encoding="utf-8", newline="").write(stress_data.vcf(STRESS_N))
open("/tmp/stress.ics", "w", encoding="utf-8", newline="").write(stress_data.ics(STRESS_N))
# файлы кладутся во внутреннюю папку приложения (adb root на образе AOSP) и передаются как file:// —
# так же, как их передал бы файловый менеджер; общий /sdcard приложению без разрешений недоступен
adb("root"); time.sleep(4); adb("wait-for-device")
uid = adb(f"shell stat -c %u /data/data/{PKG}").strip()
files_dir = f"/data/data/{PKG}/files/inbox"  # единственная папка приложения, из которой «Поделиться» принимает file://
for f in ["stress.vcf", "stress.ics"]:
    adb(f"push /tmp/{f} /data/local/tmp/{f}")
adb(f"shell 'mkdir -p {files_dir} && cp /data/local/tmp/stress.vcf /data/local/tmp/stress.ics {files_dir}/ && chown -R {uid}:{uid} {files_dir} && restorecon -R {files_dir}'")
ls = adb(f"shell ls -l {files_dir}")
if "stress.vcf" not in ls or not uid.isdigit():
    print("::warning title=Стресс::Не удалось подготовить файлы (нужен adb root): " + (uid + " " + ls).strip()[:300])
else:
    timings["vCard 1500 (первый импорт), с"] = share_import(f"{files_dir}/stress.vcf", "text/x-vcard", "Импортировать контакты", "78_stress_vcf")
    timings["vCard 1500 (повторный — без дублей), с"] = share_import(f"{files_dir}/stress.vcf", "text/x-vcard", "Импортировать контакты", "79_stress_vcf_again")
    timings["iCalendar 1500+500 (первый импорт), с"] = share_import(f"{files_dir}/stress.ics", "text/calendar", "Импортировать в календарь", "80_stress_ics")
    timings["iCalendar (повторный — без дублей), с"] = share_import(f"{files_dir}/stress.ics", "text/calendar", "Импортировать в календарь", "81_stress_ics_again")
if report_crash("стресс: импорт файлов"):
    failures.append("stress_import")

# кириллица в разных кодировках: UTF-8 со свёрткой посреди буквы, Windows-1251, KOI8-R, CP866, UTF-16,
# quoted-printable в 1251 и «кракозябры» (пример пользователя «Р›СЃСЂ РџСЂРѕ Р”РёСЃРї»)
enc = stress_data.encoding_files()
for name, data in enc.items():
    open(f"/tmp/{name}", "wb").write(data)
    adb(f"push /tmp/{name} /data/local/tmp/{name}")
adb(f"shell 'mkdir -p {files_dir} && cp /data/local/tmp/enc_* {files_dir}/ && chown -R {uid}:{uid} {files_dir} && restorecon -R {files_dir}'")
enc_results = []
for name in enc:
    vcard = name.endswith(".vcf")
    r = share_import(f"{files_dir}/{name}", "text/x-vcard" if vcard else "text/calendar",
                     "Импортировать контакты" if vcard else "Импортировать в календарь", f"enc_{name.replace('.', '_')}")
    enc_results.append(f"{name}: {r}")
    os.remove(f"{OUT}/enc_{name.replace('.', '_')}.png") if os.path.exists(f"{OUT}/enc_{name.replace('.', '_')}.png") else None
print("::notice title=Кодировки::" + " · ".join(enc_results))


def screen_texts():
    root = dump()
    return [n.get("text", "") for n in root.iter("node")] if root is not None else []


to_main(); nav("Контакты"); time.sleep(1)
if tap("Поиск контактов", timeout=4):
    adb("shell input text enctest"); time.sleep(2); hide_keyboard()
    shot("92_enc_contacts")
    texts = " | ".join(screen_texts())
    adb("shell input swipe 540 1700 540 900 300"); time.sleep(1.5)  # последние контакты списка — ниже экрана
    texts += " | " + " | ".join(screen_texts())
    miss = [v for v in stress_data.ENC_CONTACTS.values() if v not in texts]
    if miss:
        print("::warning title=Кодировки::Не найдены контакты: " + ", ".join(miss) + " · на экране: " + texts[:600])
    else:
        print(f"::notice title=Кодировки::Все {len(stress_data.ENC_CONTACTS)} контактов из файлов в разных кодировках прочитаны верно")
to_main(); nav("Поиск"); time.sleep(1); adb("shell input text enctest"); time.sleep(3); hide_keyboard()
shot("93_enc_events")
texts = " | ".join(screen_texts())
miss = [v for v in stress_data.ENC_EVENTS.values() if v not in texts]
if miss:
    print("::warning title=Кодировки::Не найдены события: " + ", ".join(miss) + " · на экране: " + texts[:600])
else:
    print(f"::notice title=Кодировки::Все {len(stress_data.ENC_EVENTS)} события из iCalendar в разных кодировках прочитаны верно")
if report_crash("кодировки"):
    failures.append("encodings")
to_main()

# адресная книга телефона: 60 контактов с разными типами данных
before = adb("shell content query --uri content://com.android.contacts/raw_contacts --projection _id")
ids = [int(x) for x in re.findall(r"_id=(\d+)", before)]
open("/tmp/seed_contacts.sh", "w", encoding="utf-8").write(stress_data.phone_contacts_script(60, (max(ids) if ids else 0) + 1))
adb("push /tmp/seed_contacts.sh /data/local/tmp/seed_contacts.sh")
t0 = time.time()
seeded = adb("shell sh /data/local/tmp/seed_contacts.sh")
cnt = len(re.findall(r"_id=", adb("shell content query --uri content://com.android.contacts/contacts --projection _id")))
print(f"::notice title=Стресс::В адресной книге эмулятора {cnt} контактов (заполнение {time.time() - t0:.0f} с, {'OK' if 'SEEDED' in seeded else 'ошибка'})")


def wait_text(pred, timeout=30):
    end = time.time() + timeout
    while time.time() < end:
        root = dump()
        if root is not None:
            for n in root.iter("node"):
                if pred(n.get("text", "")):
                    return n.get("text", "")
        time.sleep(1)
    return None


# как у пользователя без выданного разрешения (установка с -g его выдавала): сначала отказ «навсегда»,
# затем обычный запрос системы. pm revoke перезапускает процесс приложения.
adb(f"shell pm revoke {PKG} android.permission.READ_CONTACTS")
adb(f"shell pm set-permission-flags {PKG} android.permission.READ_CONTACTS user-set user-fixed")
time.sleep(1); adb(f"shell am start -n {PKG}/{NS}.MainActivity"); time.sleep(5)
to_main(); nav("Контакты"); time.sleep(1)
tap("Ещё")
if tap("Импорт из телефонной книги", timeout=5):
    if wait_text(lambda t: t == "Нужно разрешение «Контакты»", 10):
        shot("94_phone_perm_settings")
        print("::notice title=Телефонная книга::Отказ «навсегда»: показан диалог с переходом в настройки")
        tap("Отмена")
    else:
        shot("94_phone_perm_settings")
        print("::warning title=Телефонная книга::Нет диалога «Нужно разрешение» при отказе навсегда")
adb(f"shell pm clear-permission-flags {PKG} android.permission.READ_CONTACTS user-set user-fixed")
time.sleep(1)


def tap_allow():
    root = dump()
    if root is None:
        return False
    for n in root.iter("node"):
        rid, t = n.get("resource-id", ""), n.get("text", "")
        if rid.endswith("permission_allow_button") or t in ("Разрешить", "Allow", "ALLOW", "РАЗРЕШИТЬ"):
            x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
            adb(f"shell input tap {(x1 + x2) // 2} {(y1 + y2) // 2}")
            return True
    return False


for tag in ["82_phone_import", "83_phone_import_again"]:
    tap("Ещё")
    if tap("Импорт из телефонной книги", timeout=5):
        t0 = time.time()
        if tag.startswith("82"):
            time.sleep(2)
            shot("95_phone_perm_request")  # системный запрос разрешения
            if tap_allow():
                print("::notice title=Телефонная книга::Системный запрос разрешения показан, нажато «Разрешить»")
            else:
                print("::warning title=Телефонная книга::Системный запрос разрешения не найден")
        msg = wait_text(lambda t: "добавлено" in t or "Ошибка импорта" in t or "не найдено контактов" in t, 40)
        timings[("Телефонная книга (первый импорт)" if tag.startswith("82") else "Телефонная книга (повторный)") + ", с"] = round(time.time() - t0, 1)
        sh(f"adb exec-out screencap -p > '{OUT}/{tag}.png'")
        check(tag)
        if msg and "добавлено" in msg:
            print(f"::notice title=Телефонная книга ({tag})::" + msg.replace("\n", " · "))
        else:
            print(f"::warning title=Телефонная книга ({tag})::" + (msg or "нет результата за 40 с").replace("\n", " · "))
        tap("OK", timeout=5)
        time.sleep(1)
    else:
        print("::warning title=Стресс::Пункт «Импорт из телефонной книги» не найден"); back()
# как на Xiaomi: разрешение выдано, но система/прошивка запрещает чтение (AppOps) — нужен понятный ответ, а не тишина
adb(f"shell appops set --uid {PKG} READ_CONTACTS ignore")
adb(f"shell appops set {PKG} READ_CONTACTS ignore")
time.sleep(1)
tap("Ещё")
if tap("Импорт из телефонной книги", timeout=5):
    msg = wait_text(lambda t: "не найдено контактов" in t or "не отдал" in t or "добавлено" in t, 45)
    time.sleep(2)
    shot("101_phone_blocked")
    adb("shell input swipe 540 1500 540 700 300")
    rep = wait_text(lambda t: "AppOps" in t and "Сбор" not in t, 15)
    shot("102_phone_blocked_report")
    ok = bool(msg) and "добавлено" not in msg and bool(rep) and "ЗАПРЕЩЕНО" in rep
    print(("::notice" if ok else "::warning") + " title=Телефонная книга (запрет системой)::"
          + (msg or "нет ответа за 45 с").split("\n")[0] + " | отчёт: " + (rep or "нет").replace("\n", " · "))
    tap("OK", timeout=5)
    time.sleep(1)
adb(f"shell appops set --uid {PKG} READ_CONTACTS allow")
adb(f"shell appops set {PKG} READ_CONTACTS allow")
if report_crash("стресс: телефонная книга"):
    failures.append("stress_phone")

# работа с большой базой: прокрутка, поиск, календарь
to_main(); nav("Контакты"); time.sleep(1)
t0 = time.time()
for _ in range(12):
    adb("shell input swipe 540 1900 540 400 120")
timings["Прокрутка 12 экранов контактов, с"] = round(time.time() - t0, 1)
shot("84_stress_contacts_scrolled")
adb("shell input swipe 540 500 540 2000 80"); adb("shell input swipe 540 500 540 2000 80"); time.sleep(1)
if tap("Поиск контактов", timeout=4):
    t0 = time.time()
    adb("shell input text user77")  # input text не поддерживает кириллицу
    time.sleep(2); timings["Поиск по контактам, с"] = round(time.time() - t0, 1)
shot("85_stress_search"); hide_keyboard()
to_main(); nav("Календарь"); tap("Месяц"); time.sleep(1)
for _ in range(6):
    adb("shell input swipe 900 1200 150 1200 200"); time.sleep(0.6)
shot("86_stress_calendar_month"); tap("Повестка"); time.sleep(1); shot("87_stress_agenda"); tap("Месяц")
to_main(); nav("Поиск"); time.sleep(1); adb("shell input text example.com")
time.sleep(3); shot("88_stress_global_search"); hide_keyboard()

# холодный запуск с большой базой и память
adb(f"shell am force-stop {PKG}"); time.sleep(1)
w = adb(f"shell am start -W -n {PKG}/{NS}.MainActivity")
m = re.search(r"TotalTime:\s+(\d+)", w)
timings["Холодный запуск с большой базой, мс"] = int(m.group(1)) if m else -1
time.sleep(5)
mem1 = meminfo()
print("::notice title=Стресс-тест::" + " · ".join(f"{k}: {v}" for k, v in timings.items()) + f" · Память (PSS): {mem0} → {mem1} МБ")
if report_crash("стресс: работа с большой базой") or not alive():
    failures.append("stress")
anr = adb("shell dumpsys activity processes | grep -i 'notResponding=true'")
if PKG in anr:
    print("::warning title=Стресс::Приложение было в состоянии ANR")
to_main()

# Режим выбора: долгое нажатие → выбор нескольких → «Выбрать все» → удалить в корзину → «Отменить»
def long_press(label):
    b = bounds_of(label)
    if not b:
        print(f"WARN Элемент не найден: {label}")
        return False
    x, y = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
    adb(f"shell input swipe {x} {y} {x} {y} 900")
    time.sleep(1.5)
    return True


def texts_now():
    root = dump()
    return [n.get("text", "") for n in root.iter("node")] if root is not None else []


to_main(); nav("Контакты"); time.sleep(1)
if tap("Поиск контактов", timeout=4):
    adb("shell input text enctest"); time.sleep(2); hide_keyboard()
    sel_res = []
    if long_press("Анна Утфова"):
        tap("Борис Виндоусов")
        shot("96_select_two")
        sel_res.append(next((x for x in texts_now() if x.startswith("Выбрано")), "нет заголовка «Выбрано»"))
        tap("Выбрать все")
        shot("97_select_all")
        sel_res.append("«Выбрать все» → " + next((x for x in texts_now() if x.startswith("Выбрано")), "нет заголовка"))
        tap("Удалить выбранное")
        time.sleep(1)
        shot("98_select_confirm")
        tap("Удалить")
        # сразу, без лишних дампов экрана (каждый — несколько секунд на эмуляторе), пока видна кнопка «Отменить»
        sh(f"adb exec-out screencap -p > '{OUT}/99_deleted_undo.png'")
        b = None
        root = dump()  # один дамп и для проверки списка, и для кнопки
        t = " | ".join(n.get("text", "") for n in root.iter("node")) if root is not None else ""
        sel_res.append("удалены в корзину" if not any(v in t for v in stress_data.ENC_CONTACTS.values()) else "НЕ удалились")
        for n in (root.iter("node") if root is not None else []):
            if n.get("text", "") == "Отменить":
                b = list(map(int, re.findall(r"\d+", n.get("bounds"))))
        if b:
            adb(f"shell input tap {(b[0] + b[2]) // 2} {(b[1] + b[3]) // 2}")
            time.sleep(1.5)
            t = " | ".join(texts_now())
            sel_res.append("«Отменить» вернул контакты" if all(v in t for v in ["Анна Утфова", "Борис Виндоусов"]) else "после «Отменить» контакты НЕ вернулись")
        else:
            sel_res.append("НЕТ кнопки «Отменить»")
        shot("100_after_undo")
    else:
        sel_res.append("долгое нажатие: контакт не найден")
    bad = any(("НЕ" in r or "НЕТ" in r or "нет " in r) for r in sel_res)
    print(("::warning" if bad else "::notice") + " title=Режим выбора::" + " · ".join(sel_res))
    hide_keyboard()
if report_crash("режим выбора"):
    failures.append("selection")
to_main()

# ---------- 1.6.5: энергопотребление ----------
# 1) Будильники приложения в системе: с пробуждением телефона должны быть только напоминания,
#    виджеты обновляются будильником без пробуждения. 2) Простой с выключенным экраном «от батареи»
#    (большая база, виджеты на рабочем столе): приложение не должно будить телефон, держать блокировки
#    сна и работать процессором. Сводка — по batterystats (только раздел UID приложения).
pin_widget("Сегодня")  # виджет с часами: обновление в полночь и по окончании событий
to_main(); time.sleep(2)
adb("shell input keyevent 3"); time.sleep(3)  # домой: приложение уходит с экрана, отложенные обновления виджетов выполняются
shot("103_home_agenda_widget")
alarm_dump = adb("shell dumpsys alarm")
al = [l.strip() for l in alarm_dump.splitlines() if "tag=" in l and PKG in l]
wake_al = [l for l in al if "*walarm*" in l]
soft_al = [l for l in al if "*walarm*" not in l]
tick = any("TICK" in l or "WidgetTick" in l for l in soft_al)
dl = alarm_dump.splitlines()
ctx_lines = [x for i, l in enumerate(dl) if PKG in l for x in dl[max(0, i - 1):i + 2]]
# прямой вызов часов виджетов (adb root включён в стресс-тесте): журнал и будильник должны появиться сразу
adb(f"shell am broadcast -n {PKG}/{NS}.widget.WidgetTickReceiver -a io.github.reslex.pim.widget.TICK"); time.sleep(3)
alarm_dump2 = adb("shell dumpsys alarm")
tick_after = [l.strip() for l in alarm_dump2.splitlines() if "tag=" in l and PKG in l and "*walarm*" not in l]
wlog = adb("logcat -d -v brief ReslexWidgets:V ReslexAlarms:V *:S")
aw = adb("shell dumpsys appwidget")
aw_counts = ", ".join(f"{c}={max(0, aw.count('widget.' + c + '}') - 1)}" for c in ["AgendaWidget", "TasksWidget"])
open(os.path.join(OUT, "alarms_app.txt"), "w", encoding="utf-8").write(
    "\n".join(ctx_lines[:400]) + "\n\n--- logcat ---\n" + "\n".join(wlog.splitlines()[-80:]))
last_clock = next((l for l in reversed(wlog.splitlines()) if "clock" in l), "нет записей")
last_rem = next((l for l in reversed(wlog.splitlines()) if "reminders=" in l), "нет записей")
print(("::notice" if tick and not any("TICK" in l or "WidgetTick" in l for l in wake_al) else "::warning")
      + f" title=Энергия: будильники::С пробуждением: {len(wake_al)} (напоминания) · без пробуждения: {len(soft_al)}"
      + (" (часы виджетов)" if tick else " — НЕТ часов виджетов")
      + " | " + last_clock.split(": ", 1)[-1][:160] + " | " + last_rem.split(": ", 1)[-1][:80]
      + f" | после прямого вызова: {len(tick_after)} без пробуждения · {aw_counts}")
adb("shell dumpsys battery unplug")
adb("shell dumpsys batterystats --reset")
adb("shell input keyevent 26")  # экран выключен
IDLE = 240
time.sleep(IDLE)
bs = adb(f"shell dumpsys batterystats {PKG}")
adb("shell input keyevent 26"); time.sleep(2)
adb("shell wm dismiss-keyguard"); adb("shell input keyevent 82"); time.sleep(1)
adb("shell dumpsys battery reset")
open(os.path.join(OUT, "batterystats_idle.txt"), "w", encoding="utf-8").write(bs[:60000])
# в отчёте есть и системный UID 1000 — берём только раздел приложения (u0aNNN)
m_uid = re.search(r"(?:userId|appId)=(\d+)", adb(f"shell dumpsys package {PKG}"))
uid_tag = f"u0a{int(m_uid.group(1)) - 10000}" if m_uid else None
if not uid_tag:  # запасной путь: в отчёте по пакету, кроме системного 1000, один раздел u0aNNN
    m2 = re.search(r"^  (u0a\d+):$", bs, re.M)
    uid_tag = m2.group(1) if m2 else None
sec = ""
if uid_tag:
    lines_bs = bs.splitlines()
    start = next((i for i, l in enumerate(lines_bs) if l.strip() == uid_tag + ":"), None)
    if start is not None:
        ind = len(lines_bs[start]) - len(lines_bs[start].lstrip())
        out_l = []
        for l in lines_bs[start + 1:]:
            if l.strip() and len(l) - len(l.lstrip()) <= ind:
                break
            out_l.append(l)
        sec = "\n".join(out_l)
wakeups = sum(int(n) for n in re.findall(r"Wakeup alarm \S*: (\d+) times", sec))
wls = re.findall(r"Wake lock (\S+)[^\n]*?: ([^\n]*?realtime)", sec)
cpu = re.search(r"Total cpu time: u=(\d+)ms s=(\d+)ms", sec)
cpu_ms = int(cpu.group(1)) + int(cpu.group(2)) if cpu else None
net = re.findall(r"(Wi-Fi|Mobile) network: ([^\n]+)", sec)
ok = bool(sec) and wakeups == 0 and not wls and (cpu_ms is None or cpu_ms < 1000)
print(("::notice" if ok else "::warning") + f" title=Энергия: простой {IDLE // 60} мин, экран выключен::"
      + (f"{uid_tag}: " if sec else "раздел приложения не найден: ")
      + f"пробуждений приложением: {wakeups} · блокировок сна: {len(wls)}"
      + (" (" + ", ".join(f"{n} {t}" for n, t in wls[:3]) + ")" if wls else "")
      + f" · процессор: {cpu_ms if cpu_ms is not None else 'нет данных'} мс"
      + (" · сеть: " + "; ".join(f"{k}: {v.strip()}" for k, v in net[:2]) if net else " · сеть: нет обмена"))
if report_crash("энергопотребление"):
    failures.append("energy")

# Данные читаются из файла базы после перезапуска
restart(); shot("31_after_restart")

# Шифрование файла базы мастер-паролем (SQLCipher) и разблокировка
nav("База данных")
if find_scrolling("Установить пароль"):
    type_into("Новый пароль", "test1234")
    type_into("Повторите пароль", "test1234")
    tap("Установить")
    time.sleep(4)
    shot("32_database_encrypted")
    restart(); shot("33_lock_screen")
    type_into("Мастер-пароль", "test1234")
    tap("Разблокировать")
    time.sleep(5)
    shot("34_unlocked")
    if tap("Сегодня", timeout=10) or tap("Меню", timeout=5):
        pass
    else:
        failures.append("unlock")
        print("::error::После ввода пароля база не открылась")

log = adb("logcat -d")
lines = log.splitlines()
crash_idx = [i for i, l in enumerate(lines) if "FATAL EXCEPTION" in l and i + 1 < len(lines) and PKG in lines[i + 1]]
if crash_idx:
    i = crash_idx[0]
    msg = "%0A".join(l.split("AndroidRuntime:", 1)[-1].strip() for l in lines[i:i + 50] if "AndroidRuntime" in l)
    print(f"::error title=Crash::{msg}")
    failures.append("crash")

# уменьшаем скриншоты
try:
    from PIL import Image
    for f in os.listdir(OUT):
        if f.endswith(".png"):
            p = os.path.join(OUT, f)
            im = Image.open(p)
            im.thumbnail((540, 1200))
            im.save(p, optimize=True)
except Exception as e:  # noqa
    print("resize skipped:", e)

print("Скриншотов:", len([f for f in os.listdir(OUT) if f.endswith(".png")]))
if failures:
    print("::error::Сбои: " + ", ".join(failures))
    sys.exit(1)
print("::notice::Смоук-тест пройден: все модули открываются без падений")
