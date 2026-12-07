# ReslexCMS

ReslexCMS — система управления контентом на PHP/MySQL, построенная на основе
production-релиза **Textpattern CMS 4.9.3** (тег `4.9.3`, коммит `dcfe58b`,
2026-11-29).

ReslexCMS — самостоятельный форк: совместимость с плагинами и механизмом
обновлений оригинального Textpattern намеренно не поддерживается.

## Отличия от Textpattern 4.9.3

### Удалена система плагинов

- Панель «Плагины» (`include/txp_plugin.php`), класс `Textpattern\Plugin\Plugin`,
  таблица `txp_plugin` (`txp_plugin.table`), каталоги `textpattern/plugins/` и
  `sites/site1/admin/plugins/`.
- Загрузка плагинов на публичной стороне и в админке: `load_plugins()`,
  `load_plugin()`, `require_plugin()`, `include_plugin()`, `pluginErrorHandler()`.
- API расширения админки для плагинов: `register_tab()`,
  `register_page_extension()`, глобальная `$plugin_areas`, меню «Расширения»
  (`tab.extensions`), право `plugin`.
- Тег `<txp:if_plugin>`, функция `check_compatibility()`, устаревшая `trace_add()`.
- Константы `PLUGINPATH`, `PLUGIN_REPO_URL`, `PLUGIN_HAS_PREFS`,
  `PLUGIN_LIFECYCLE_NOTIFY`, `PLUGIN_RESERVED_FLAGS`, `PREF_PLUGIN`, `PREF_ADVANCED`.
- Настройки `use_plugins`, `admin_side_plugins`, `plugin_cache_dir`.
- Установка плагинов из темы при setup, установка textpack'ов плагинов,
  pophelp из каталогов плагинов, импорт XML в «таблицы плагинов» (теперь
  импорт пишет только в таблицы `txp_*`).
- Языковые строки и справка, относящиеся к плагинам.

Внутренняя система событий (`register_callback()` / `callback_event()` /
`pluggable_ui()`) **сохранена**: её использует само ядро (регистрация
текстовых фильтров, модуль справки, pre/post-хуки панелей). Глобальная
переменная обработчиков переименована из `$plugin_callback` в `$txp_callback`.
Внешний код в систему больше не загружается — кроме собственного кода сайта
(`<txp:php>`, если разрешён в настройках).

### Удалены обновления и проверка новых версий

- Каталог `textpattern/update/` целиком (`_update.php` и 18 миграций `_to_*.php`)
  и его автоматический запуск при несовпадении версии БД.
- `checkUpdates()` — запросы к `https://textpattern.com/version.json` с панели
  «Диагностика», `checkPluginUpdates()` — запросы к `plugins.textpattern.com`.
- Настройки `last_update_check`, `last_plugin_update_check`, `dbupdatetime`;
  строка «Last update» в диагностике; `updateErrorHandler()`.
- Миграции настроек старых версий (`renamed.prefs`, `deleted.prefs`), проверка
  `hasOwnerSupport()` для версий < 4.6.
- `UPGRADE.txt` и раздел об обновлениях в `INSTALL.txt`.

Значение настройки `version` при установке берётся из `$thisversion`
(`textpattern/lib/constants.php`), а не из `core.prefs`.

### Локализации: только English и Russian

- `textpattern/lang/`: `en.ini`, `en_pophelp.xml`, `ru.ini`, `ru_pophelp.xml`
  (было 57 языков, 115 файлов).
- `textpattern/setup/lang/`: `en.ini`, `ru.ini`; в `ru.ini` установщика
  добавлены недостающие `copied` и `copy_to_clipboard`.
- `Textpattern\L10n\Locale`: таблица локалей сокращена до `en` и `ru`;
  `en-gb`/`en-us` → `en`, `ru-ru` → `ru`.
- `textpack.txp` админ-тем (classic, hive, hiveneutral): английский блок
  (`en`) + русский перевод (`ru`).
- Удалены dev-скрипты `.github/get-textpacks.sh` и `.github/get-pophelp.sh`:
  они перезаписывали `lang/` всеми языками из upstream-репозиториев.

### Пользовательские поля: Meta Store (идея из Textpattern 5.0)

Десять фиксированных колонок `custom_1…custom_10` таблицы `textpattern` и
настройки `custom_N_set` удалены. Вместо них — собственная реализация идеи
Meta Store из ветки 5.0 (код 5.0 не переносился):

- Панель **Содержимое → Пользовательские поля** (`?event=meta`, права
  `meta`: Publisher и Managing Editor): создание, изменение, удаление полей.
- Количество полей не ограничено; поле привязывается к одному или нескольким
  типам содержимого: статьи, изображения, файлы, ссылки, панорамы.
- 13 типов: строка, многострочный текст, число, флажок, да/нет, вкл./выкл.,
  дата, дата и время, время, выпадающий список, переключатели, набор флажков,
  список с множественным выбором. Для списков — варианты `значение|Подпись`.
- Для текстовых полей можно выбрать текстовый фильтр (Textile, переводы
  строк); хранится исходный и обработанный текст.
- Заголовок и подсказка поля хранятся в `txp_lang` (owner `meta`), поэтому
  они переводятся вместе с интерфейсом.
- Значения хранятся в типизированных таблицах `txp_meta_value_{varchar, text,
  number, date, datetime, time}`; описание полей — `txp_meta`,
  `txp_meta_fieldsets`, `txp_meta_options` (всего в ядре 27 таблиц вместе с
  `txp_panorama`).
- Теги: `<txp:custom_field name="price" />`, `<txp:if_custom_field
  name="price" value="10">`; для изображений, файлов, ссылок и панорам —
  атрибут `type="image|file|link|panorama"` внутри `<txp:images>`,
  `<txp:file_download_list>`, `<txp:linklist>`, `<txp:panoramas>`. Поля статей работают как фильтры и в `sort`:
  `<txp:article_custom colour="blue" sort="price desc" />`.
- Поля с текстовым фильтром по умолчанию выводятся без экранирования (уже
  HTML), остальные — экранируются.
- Предпросмотр поля в «Написать», дублирование и удаление статей, удаление
  изображений, файлов и ссылок учитывают значения полей.

### Геолокация изображений и карты OpenStreetMap

- При загрузке и замене изображения координаты GPS (широта, долгота, высота)
  читаются из EXIF файлов JPEG, PNG (`eXIf`) и WebP собственным парсером на
  PHP (расширение `exif` не нужно) и сохраняются в `txp_image`: колонки
  `latitude`, `longitude` (`DECIMAL(10,7)`), `altitude` (`DECIMAL(8,2)`) и
  `geo_source` (0 — нет, 1 — EXIF, 2 — указано вручную), индекс `geo_idx`.
  Нулевые координаты и `GPSStatus = V` отбрасываются.
- Настройки (Администрирование): «Считывать геолокацию из EXIF загружаемых
  изображений?», «URL сервера тайлов карты» (по умолчанию
  `https://tile.openstreetmap.org/{z}/{x}/{y}.png`), «Атрибуция карты (HTML)».
- Страница изображения: блок «Геолокация» (широта, долгота, высота, источник,
  ссылка «Открыть в OpenStreetMap») и карта Leaflet 1.9.4 (лежит локально в
  `vendors/leaflet/`, CDN не используется). Щелчок по карте или перетаскивание
  маркера записывает координаты в поля, ввод в поля двигает маркер; кнопки
  «Очистить координаты» и «Прочитать из файла (EXIF)». Изменения сохраняются
  кнопкой «Сохранить»; источник становится «вручную» только если координаты
  действительно изменены. Неверные значения не сохраняются (предупреждение).
- При замене файла: новые координаты из EXIF заменяют старые; если в новом
  файле координат нет, указанные вручную сохраняются, а взятые из EXIF
  старого файла удаляются.
- Список изображений: колонка «Геолокация» (с сортировкой) и групповое
  действие «Очистить координаты».
- Теги для сайта:
  - `<txp:images geo="1">` — только изображения с координатами (`geo="0"` —
    без них); работает вместе с остальными фильтрами.
  - `<txp:image_info type="latitude, longitude, altitude, osm_url" />`.
  - `<txp:if_image_geo>…<txp:else />…</txp:if_image_geo>` (текущее
    изображение или `id`/`name`).
  - `<txp:image_map />` — карта OSM. Внутри `<txp:images>` или на странице
    изображения показывает текущее изображение; с атрибутами выбора (`id`,
    `name`, `category`, `author`, `realname`, `extension`, `size`, `month`,
    `time`, `exclude`, `auto_detect`, `limit`, `offset`, `sort` — как у
    `<txp:images>`) — все подходящие изображения с координатами. Атрибуты
    карты: `zoom` (15), `height` (`300px`), `link` (1 — ссылка на файл в
    подсказке), `thumbnail` (1 — миниатюра в подсказке), `tiles`,
    `attribution`, `label`, `class` (`image-map`), `html_id`, `assets`
    (1 — один раз вывести Leaflet и `geomap.js`; 0 — если тема подключает их
    сама). В парной форме содержимое тега становится подсказкой маркера:

    ```
    <txp:image_map category="travel" limit="100" zoom="12">
        <txp:image thumbnail="1" /><br><txp:image_info type="caption" />
    </txp:image_map>
    ```
- Скрипты не используют встроенный JavaScript: всё передаётся через
  `data-*`, поэтому строгая CSP допустима. Если сайт отправляет CSP, разрешите
  хост тайлов в `img-src`. Активное использование `tile.openstreetmap.org`
  должно соответствовать правилам OSM — для нагруженных сайтов укажите свой
  сервер тайлов.
- Приватность: координаты публикуются только там, где шаблон выводит эти
  теги, но сам исходный файл не изменяется — если в нём есть EXIF GPS, он
  доступен любому, кто скачает оригинал.

### Панорамы 360° (Panolens.js)

- Панель **Содержимое → Панорамы** (`?event=panorama`): загрузка одной или
  нескольких эквидистантных панорам 360° (JPEG, PNG, WebP; соотношение 2:1,
  иначе предупреждение), замена файла, список с поиском, сортировкой,
  категориями и групповыми действиями (категория, автор, статус, пересоздать
  миниатюры, очистить координаты, удалить).
- Хранение: таблица `txp_panorama` (создаётся при установке, а на уже
  установленных сайтах — при первом открытии панели), файлы
  `images/panoramas/{id}.{ext}` и миниатюры `{id}t.{ext}` шириной 640 px
  (GD, с проверкой `memory_limit`; для изображений больше 120 Мпикс
  миниатюра не создаётся). Настройка «Максимальный размер загружаемой панорамы» —
  100 МБ по умолчанию, но не больше лимитов PHP.
- Новые панорамы получают статус «Отложенная»; публикует пользователь с правом
  `panorama.publish` (все роли, кроме Freelancer и Designer). Права как у
  изображений: `panorama.edit`/`.edit.own`, `panorama.delete`/`.delete.own`.
- Редактор: заголовок, имя для тегов, категория, описание, дата, статус,
  пользовательские поля, геолокация (EXIF при загрузке, карта Leaflet — общие
  с изображениями помощники) и **начальный вид**: поворот (yaw), наклон
  (pitch), угол обзора, автовращение, вступление «маленькая планета».
  Предпросмотр в Panolens: кнопка «Взять текущий вид» переносит направление
  камеры в поля, «Показать этот вид» — наоборот; Ctrl+щелчок по панораме
  выдаёт готовый тег `<txp:panorama_spot yaw="…" pitch="…" />`.
- Если в файле есть XMP Google Photo Sphere (GPano), начальный вид берётся из
  `InitialViewHeadingDegrees − PoseHeadingDegrees` и
  `InitialViewPitchDegrees`.
- Panolens.js 0.12.1 и three.js r105 лежат локально в `vendors/panolens/`
  (MIT, CDN не используется; `npm run copy:panolens`). Видео- и
  кубические панорамы не поддерживаются.
- Углы в тегах: yaw 0 — центр изображения, положительные значения — вправо;
  pitch 0 — горизонт, +90 — вверх.
- Теги для сайта:
  - `<txp:panorama id="1" />` (или `name`, или текущая панорама внутри
    `<txp:panoramas>`) — просмотрщик. Атрибуты: `width`, `height` (`480px`),
    `yaw`, `pitch`, `fov`, `min_fov` (30), `max_fov` (120), `autorotate`,
    `autorotate_speed`, `autorotate_delay`, `little_planet`, `controls`
    (`fullscreen, setting, video`), `control_bar`, `autohide_controls`,
    `autohide_spots`, `reticle`, `dwell_time`, `indicator`, `mode`
    (`normal`/`cardboard`/`stereo`), `control` (`orbit`/`gyro`),
    `horizontal`, `reverse_drag`, `start` (`visible` — при появлении на
    экране, `auto`, `click` — по кнопке `start_label`), `poster` (миниатюра
    до запуска), `assets`, `class`, `html_id`. Одновременно активно не
    больше 4 просмотрщиков (лимит WebGL-контекстов браузера).
  - `<txp:panorama_spot />` внутри `<txp:panorama>…</txp:panorama>` —
    хотспот: `yaw`, `pitch`, `text`, `url`, `image` (URL или ID изображения),
    `scale`, `animated`, `link` — ID или имя другой панорамы (переход,
    виртуальный тур), `from` — на какой панораме тура находится хотспот:

    ```
    <txp:panorama name="hall" start="click">
        <txp:panorama_spot yaw="35" pitch="-5" text="В сад" link="garden" />
        <txp:panorama_spot yaw="-150" text="Назад" link="hall" from="garden" />
    </txp:panorama>
    ```
  - `<txp:panoramas>` — список опубликованных панорам: `id`, `name`,
    `category`, `author`, `realname`, `geo`, `month`, `time`, `exclude`,
    `sort`, `limit`, `offset`, `pageby`, `form`, `break`, `wraptag`;
    `<txp:if_first_panorama>`, `<txp:if_last_panorama>`.
  - `<txp:panorama_info type="title, caption, latitude, osm_url, yaw…" />`,
    `<txp:panorama_thumbnail link="file" />`,
    `<txp:if_panorama_geo>…<txp:else />…</txp:if_panorama_geo>`.
  - `<txp:panorama_map />` — карта OSM с панорамами (как `<txp:image_map>`:
    без атрибутов выбора внутри `<txp:panoramas>` — текущая панорама; парная
    форма задаёт подсказку маркера; `link="/pano/{id}"` или `link="file"`).
- Контекст `panorama` поддерживают `custom_field type="panorama"`, категории
  (`category_list type="panorama"`) и построитель тегов (группы «Теги панорам»
  и «Панорамы»). Конфигурация просмотрщика передаётся через `data-panorama`
  (JSON), встроенного JavaScript нет; URL `javascript:` в хотспотах
  отбрасываются, текст хотспотов не интерпретируется как HTML.

### Служба поддержки: регистрация, личный кабинет, заявки и онлайн-чат

Собственная реализация в духе osTicket, встроенная в ядро (без плагинов и
внешних сервисов).

- **Панель управления** (`?event=dashboard`) — новая стартовая страница
  админки (настройка «Страница по умолчанию»): быстрые действия, сводка по
  заявкам (открытые, без ответственного, мои, срочные, ожидают клиента,
  новые за сутки) со списком последних, состояние чата и операторов,
  участники (всего, ожидают одобрения, новые за неделю), последние статьи и
  сведения о сайте. Каждый блок виден только при наличии прав.
- **Меню «Поддержка»**: Заявки, Чат, Участники, Отделы и шаблоны.
- **Участники** (посетители сайта, не пользователи админки): регистрация с
  подтверждением email (ссылка на 24 ч), необязательное одобрение
  модератором, вход, восстановление пароля (ссылка на 1 ч), профиль, смена
  пароля, удаление учётной записи. Пароли — `password_hash()`, сессии — в
  `txp_member_session` (cookie `reslex_member` с HMAC), смена пароля
  завершает остальные сессии. Панель **Участники**: поиск, статусы
  (не подтверждён, активен, ожидает одобрения, заблокирован), групповые
  действия, отправка ссылки сброса, выход на всех устройствах, заявки
  участника.
- **Заявки**: шестизначный номер, отделы (у каждого может быть свой адрес
  уведомлений), приоритеты 1–4, статусы «Открыта / Отвечена / Ожидание /
  Закрыта», ответственный сотрудник, внутренние заметки (клиент их не видит),
  шаблоны ответов с подстановками `{name}` и `{number}`. Заявку можно
  создать на сайте (участник или гость), из офлайн-чата или в админке.
  Гости следят за заявкой по секретной ссылке из письма; после регистрации и
  подтверждения email их заявки привязываются к учётной записи. Письма
  уведомлений: клиенту — о создании и ответах, сотрудникам — о новых заявках
  и ответах клиентов.
- **Онлайн-чат**: плавающая кнопка или встроенный виджет на сайте,
  операторы отвечают на панели **Поддержка → Чат** (список диалогов,
  непрочитанные, «на месте / отошёл»). Оператор считается в сети, пока
  открыта панель (окно 75 с). Без операторов чат предлагает оставить
  сообщение, которое становится заявкой. Обновление — опрос сервера
  (настройка 2–60 с, в фоне реже), WebSocket не нужен.
- **Настройки** (группа «Поддержка»): регистрация, подтверждение email,
  одобрение, минимальная длина пароля, URL правил сайта, раздел личного
  кабинета, заявки от гостей, адреса уведомлений, чат, чат для гостей,
  офлайн-сообщения, интервал опроса, формат даты.
- **Права**: Заявки и Чат — Publisher, Managing Editor, Copy Editor;
  Участники, Отделы и шаблоны — Publisher, Managing Editor; удаление
  заявок и чатов — Publisher, Managing Editor; удаление участников —
  только Publisher.
- **Таблицы** `txp_member`, `txp_member_session`, `txp_ticket`,
  `txp_ticket_message`, `txp_ticket_dept`, `txp_ticket_canned`, `txp_chat`,
  `txp_chat_message`, `txp_rate_limit` создаются при установке, а на уже
  установленных сайтах — автоматически при первом обращении.
- **Тема four-point-nine**: в шапке `<txp:member_bar />`, в подвале
  `<txp:chat_button />`; секция и страница `account` с
  `<txp:member_account />` (`noindex`).
- **Теги для сайта** (все есть в построителе тегов, группа «Поддержка»):
  - `<txp:member_account />` — весь личный кабинет одним тегом: вход,
    регистрация, восстановление пароля, заявки, новая заявка, поиск заявки по
    номеру и email, чат, профиль;
  - `<txp:member_bar />` — «Войти / Регистрация» или имя и «Выйти»;
  - кнопки `<txp:register_button />`, `<txp:login_button />`,
    `<txp:account_button />`, `<txp:ticket_button />`,
    `<txp:member_logout />` (`label`, `class`, `return`);
  - формы `<txp:member_register_form phone="1" />`,
    `<txp:member_login_form return="…" />`, `<txp:member_reset_form />`,
    `<txp:member_resend_form />`, `<txp:member_profile_form delete="0" />`;
  - `<txp:ticket_form department="…" />`,
    `<txp:ticket_list status="all|open|closed" limit="50" />`,
    `<txp:ticket_view />`, `<txp:ticket_lookup_form />`;
  - `<txp:chat_button label="…" position="right|left" />`,
    `<txp:chat_widget />`;
  - `<txp:member_info type="name|email|phone|created|last_login|tickets|open_tickets" />`,
    `<txp:if_member>…<txp:else />…</txp:if_member>`,
    `<txp:if_support_online>`, `<txp:support_messages />`.

  Стили и скрипт (`support.css`, `support.js`, без зависимостей) подключаются
  автоматически один раз на страницу; `assets="0"` отключает это.

### Прочее

- `textpattern/checksums.txt` пересобран штатным `.github/txp-checksums.php`,
  поэтому «Диагностика» не сообщает об удалённых или изменённых файлах.
- Копия `sites/site1/admin/textpattern.js` синхронизирована с основной.
- Исправлено: в редакторе панорам не выводилось поле с готовым тегом
  `<txp:panorama_spot />` по Ctrl+щелчку (`tag()` с пустым содержимым
  ничего не возвращает).

### Бренд, безопасность, зависимости

- Ребрендинг на ReslexCMS: логотипы и favicon админ-тем, скриншоты тем, тексты
  интерфейса и справки (en/ru), генератор RSS/Atom, заголовки `X-Reslex-*`,
  `X-Mailer: ReslexCMS`. Пространства имён `\Textpattern\…`, константы
  `TEXTPATTERN_*` и GPL-атрибуция сохранены.
- Исправления безопасности (CSPRNG-токены входа, `hash_equals`, защита XML-RPC
  от перебора через `system.multicall`, `display_errors=0` в режиме live,
  `nosniff`/`Referrer-Policy`, запрет выполнения скриптов в `files/`) — см.
  [AUDIT.md](AUDIT.md).
- Зависимости: PHPMailer 7.4.1 (закрывает 8 advisories 6.12.0), DOMPurify 3.5.1,
  Textile 4.1.13 (релиз вместо dev-снимка), Leaflet 1.9.4 (BSD-2-Clause,
  проверен по SRI npm). Мёртвый код удалён.

## Установка

См. [INSTALL.txt](INSTALL.txt). Коротко: загрузите файлы, откройте
`/textpattern/setup/`, выберите язык (English / Русский), пройдите четыре шага,
затем удалите `/textpattern/setup/`.

Требования такие же, как у Textpattern 4.9.3: PHP ≥ 5.6 (рекомендуется 8.x),
MySQL ≥ 5.5 или MariaDB.

> Обновления «поверх» существующей базы оригинального Textpattern не
> поддерживаются: ReslexCMS рассчитан на чистую установку.

## Лицензия

GNU General Public License v2 (см. [LICENSE.txt](LICENSE.txt)), как и у
Textpattern. Исходный код Textpattern — © The Textpattern Development Team.

Изучение кодовой базы и аудит безопасности, на которых основан выбор 4.9.3, —
в [TEXTPATTERN_STUDY.md](TEXTPATTERN_STUDY.md).
