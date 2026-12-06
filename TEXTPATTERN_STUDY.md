# Textpattern CMS — изучение репозитория

> Дата изучения: 2026-12-06
> Источник: GitHub, официальный репозиторий организации Textpattern
> Локальная копия (песочница): `/tmp/textpattern` — `git clone --depth 1 https://github.com/textpattern/textpattern.git`
> Ветка: `dev` (коммит `12c8fd3 Update txp_auth.php`), версия в коде: `5.0.0-dev`
> Этот файл — конспект для ReslexCMS (сейчас в репозитории только заглушка `README.md`).

---

## 1. Найденный репозиторий

| Поле | Значение |
|---|---|
| Репозиторий | [`textpattern/textpattern`](https://github.com/textpattern/textpattern) |
| Описание | *A flexible, elegant, fast and easy-to-use content management system written in PHP.* |
| Сайт | https://textpattern.com |
| Создан | 2009-03-24 |
| Лицензия | GPL-2.0-only (ядро), LGPL/BSD-3 для части вендоров |
| Stars / Forks | 884 / 113 |
| Язык | PHP |
| Ветка по умолчанию | `dev` (следующий мажор 5.0); `main` — только стабильные релизы; `4.9.x` — патчи |
| Последний релиз | **4.9.3** (2026-11-29), далее 4.9.2, 4.9.1, 4.9.0 |
| Требования (4.9.x) | PHP ≥ 5.6 (рекомендуется 8.2+, vendor-supported), MySQL ≥ 5.5 (рекомендуется 8.0+), Apache/Nginx |
| Размер клона | ~21 МБ, 709 файлов, **319 PHP-файлов, ~104 000 строк PHP** |
| Контрибьюторы (топ) | philwareham, bloatware, Bloke, petecooper, rwetzlmayr, gocom |

### Смежные репозитории организации (не путать с ядром)

| Репозиторий | Назначение |
|---|---|
| `textpattern/textpattern-default-theme` | Публичная тема по умолчанию (в git-ядре `themes/` пуста, подтягивается скриптом) |
| `textpattern/textpacks` | Языковые файлы (57 языков в ядре: `textpattern/lang/*.ini`) |
| `textpattern/textpattern-plugin-template` | Шаблон плагина |
| `textpattern/textpattern.github.io` | Документация |
| `textpattern/pophelp` | Всплывающая помощь (`*_pophelp.xml`) |
| `philwareham/textpattern-hive-admin-theme` | Админ-тема Hive |
| `drmonkeyninja/awesome-textpattern` | Курируемый список плагинов/ресурсов |

---

## 2. Структура каталогов

```
textpattern/                     ← корень репозитория (= корень сайта после установки)
├── index.php                    ← публичная точка входа
├── css.php                      ← отдача CSS из БД (TXPINTERFACE=css)
├── .htaccess                    ← mod_rewrite: всё → index.php (clean URL)
├── composer.json / package.json ← только phpmailer + JS-вендоры, не фреймворк
├── rpc/                         ← XML-RPC сервер (Blogger/MetaWeblog API)
├── sites/site1/                 ← каркас мультисайта: admin/ public/ private/
├── files/ images/ themes/       ← пользовательские данные (в git пустые)
└── textpattern/                 ← ядро (недоступно напрямую, см. INSTALL.txt)
    ├── index.php                ← админка (TXPINTERFACE=admin)
    ├── config-dist.php          ← шаблон config.php ($txpcfg: БД, префикс, пути)
    ├── publish.php              ← публичный конвейер (1222 строки)
    ├── include/                 ← 23 админ-модуля txp_*.php (по одному на панель)
    ├── lib/                     ← txplib_*.php — процедурные библиотеки
    ├── publish/                 ← taghandlers.php, rss/atom, comment, search
    ├── vendors/Textpattern/     ← ~140 namespaced-классов (современная часть)
    ├── vendors/{jquery,phpmailer,Textile,PrismJS,...}
    ├── setup/                   ← веб-установщик + CLI setup.php
    ├── update/_to_*.php         ← миграции схемы по версиям (4.0.3 → 5.0.0)
    ├── lang/                    ← 57 × *.ini + *_pophelp.xml
    ├── admin-themes/            ← classic, hive, hiveneutral (manifest.json + textpack.txp)
    └── plugins/                 ← пусто в git; плагины хранятся в БД
```

Ключевые файлы по размеру: `lib/txplib_misc.php` (6987 строк — «свалка» утилит),
`publish/taghandlers.php` (3666), `include/txp_tag.php` (3371, конструктор тегов в админке),
`include/txp_article.php` (2342), `lib/txplib_html.php` (2059), `lib/txplib_db.php` (1991).

---

## 3. Точки входа и жизненный цикл запроса

### Публичная часть

```
GET /anything
  → .htaccess (RewriteRule ^(.*) index.php)
  → /index.php            define TXPINTERFACE=public, txpath, $here
  → textpattern/config.php ($txpcfg) — нет? → редирект на /textpattern/setup/
  → lib/constants.php     $thisversion='5.0.0-dev', STATUS_*, PREF_*, PLUGIN_*
  → lib/txplib_misc.php
  → publish.php
      ├─ Loader (Textpattern\Loader) — собственный PSR-4-подобный автозагрузчик
      ├─ lib/txplib_db.php (класс DB + safe_*), admin_config.php
      ├─ is_logged_in(), get_prefs(), plug_privs(), bombShelter()
      ├─ load_plugins(false, 5) — «ранние» плагины
      ├─ callback_event('pretext') → preText() — РОУТИНГ
      ├─ lib/txplib_publish.php, txplib_html.php, txplib_forms.php
      ├─ publish/comment.php, publish/taghandlers.php
      ├─ load_plugins() — обычные плагины
      └─ textpattern() — сборка страницы:
            preText() → doArticles()/doArticle() → parse($page)
              → processTags() → \Textpattern\Tag\Registry → tag_*()
```

**`preText()`** (`publish.php:304`) — сердце роутинга. Разбирает `REQUEST_URI`
(`chopUrl`, до 5 сегментов `u1..u5`), поддерживает «грязные» URL
(`?s=section&id=123`) и чистые схемы permlink на секцию:
`section_title`, `section_id_title`, `id_title`, `year_month_day_title`,
`breadcrumb_title`, `section_category_title`. Спец-префиксы: `rss/`, `atom/`,
`section/`, `category/`, `author/`, `file_download/`. Результат — массив
`$pretext` (`s, id, c, context, pg, month, author, status 200/404/410, skin/page/css`).
Превью статей — по CSRF-хэшу (`article.preview`), миниатюры — через
`output_thumb()` до роутинга.

**Парсер тегов** (`lib/txplib_publish.php`): `parse()` токенизирует строку
(`txp_tokenize`, кэш по `txp_hash`), `processTags()` разбирает атрибуты
(`splat()`) и вызывает обработчик через `Tag\Registry`. Поддерживаются:
контейнерные теги, `<txp:else/>`, `not="1"`, `evaluate="..."` (условия по
результату вложенных тегов), глобальные атрибуты (`format`, `escape`…),
короткие теги (`<txp:title/>` вместо `<txp:title />` — преф `enable_short_tags`).

### Админка

```
GET /textpattern/?event=article&step=list
  → textpattern/index.php  define TXPINTERFACE=admin
  → constants, txplib_misc, txplib_admin, Loader, txplib_db/html/forms
  → get_prefs(), Theme::init(), include/txp_auth.php → doAuth()
  → $event = gps('event') ?: 'article'; $step = gps('step')
  → если версия БД ≠ $thisversion → update/_update.php (миграции)
  → callback_event($event, $step, 1)
  → include txpath/include/txp_{$event}.php   ← диспетчер по имени файла
  → callback_event($event, $step, 0); end_page()
```

Админ-модули (`include/`): `article, admin(пользователи), auth, category,
css, diag(диагностика), discuss(комментарии), entity, file, form, image,
lang, link, list, log, lore, meta(кастомные поля), page, plugin, prefs,
section, skin, tag`. Каждый сам проверяет `require_privs($event)` и
`bouncer($step, $available_steps)` — whitelist шагов.

### Прочие входы

- `css.php` → тот же `index.php` с `TXPINTERFACE=css` → `output_css(s,n,t)`.
- `rpc/index.php` → `TXP_RPCServer extends IXR_IntrospectionServer`
  (`blogger.*`, `metaWeblog.*`, `mt.*`).
- `textpattern/setup/` — веб-установщик; `setup/setup.php` — CLI-вариант
  (`php setup.php --config=my.json [--force] [--debug]`).

---

## 4. Шаблонизация: скины и теги

- **Скин (theme)** = набор страниц + форм + CSS, хранится в БД:
  `txp_skin`, `txp_page(name,skin,user_html)`, `txp_form(name,type,Form,skin)`,
  `txp_css(name,css,skin)`. Секция (`txp_section`) привязывает
  `skin/page/css/permlink_mode` — разные разделы сайта могут жить на разных скинах.
- **Теги** — ~100 обработчиков в `publish/taghandlers.php` (`article, title,
  body, excerpt, permlink, section_list, category_list, search_input,
  comments*, file_download*, image, if_* , custom_field, output_form,
  txp_yield, variable, php(выполнение PHP в шаблоне!), …`) плюс
  админ-конструктор тегов `include/txp_tag.php` (`tag_*` + `tagbuildDialog`).
- **Текст**: Textile (`vendors/Netcarver/Textile`, `Textpattern\Textile\Parser`),
  фильтры `Textpattern\Textfilter\*` (Textile / Nl2Br / Plain).
- **Кастомные поля / Meta** (ветка `custom-fields`, в `dev` уже в ядре):
  EAV-подобная схема `txp_meta, txp_meta_entity, txp_meta_registry,
  txp_meta_delta, txp_meta_fieldsets, txp_meta_options, txp_meta_value_varchar`;
  доступ через `<txp:custom_field name="…"/>`, UI — `include/txp_meta.php`,
  `include/txp_entity.php`. Старые `custom_1..custom_10` — легаси.

---

## 5. Плагины и события

- Плагины **хранятся в БД** (`txp_plugin`: `code, code_restore, help, textpack,
  data, status, type, load_order, flags`), компилируются при установке
  (`plugin_compile`), грузятся из `PLUGINPATH` (`textpattern/plugins/`, в git пуст).
- API (`lib/txplib_misc.php`): `load_plugins($type,$pre)`, `register_callback($func,$event,$step,$pre)`,
  `callback_event()`, `callback_event_ref()` (передача данных по ссылке — плагин
  может изменить список полей/кнопок/валидацию), `has_handler()`.
- События расставлены по всему ядру: `pretext, textpattern, article_submit,
  article_saved/posted, article_ui, files_uploaded, css_saved, diag_results,
  user/fields/list, txp.article/neighbour.criteria` и т.д.
- Флаги: `PLUGIN_HAS_PREFS`, `PLUGIN_LIFECYCLE_NOTIFY`; привилегии плагинов —
  `plug_privs()/add_privs()`. Шаблон плагина — отдельный репозиторий.

---

## 6. База данных

- Только **MySQL/MariaDB** через `mysqli`, класс `DB` + процедурные обёртки
  `safe_*` (`safe_row(s), safe_field, safe_column, safe_insert/update/delete/upsert,
  safe_create/drop/alter, safe_lock…`) — экранирование `doSlash()/safe_escape()`,
  префикс таблиц `PFX` (`$txpcfg['table_prefix']`).
- Схема как код: `vendors/Textpattern/DB/Tables/*.table` (25 таблиц, текстовые
  DDL-файлы) + `DB\Core::createAllTables()/initData()`; сид-данные —
  `DB\Data/*.xml`, `setup/data/{core.prefs,txp_category.xml,…}`.
- Главные таблицы: `textpattern` (статьи: `Title/Body/Excerpt + *_html`,
  `Category1/2, Section, Status, url_title, uid, feed_time`, FULLTEXT по
  Title+Body), `txp_users, txp_prefs, txp_section, txp_category` (nested set
  `lft/rgt`), `txp_image, txp_file, txp_link, txp_discuss(+_nonce), txp_lang,
  txp_log, txp_token, txp_meta*`.
- Статусы статей: `STATUS_DRAFT=1, HIDDEN=2, PENDING=3, LIVE=4, STICKY=5`.
- Миграции: `update/_to_4.0.3.php … _to_5.0.0.php`, вызываются из админки при
  расхождении версий; `checksums.txt` для проверки целостности файлов.

---

## 7. Безопасность и прочее

- CSRF-токены (`Textpattern\Security\Token`), CSP-заголовки (константа
  `CONTENT_SECURITY_POLICY`, sandbox для превью), санитизация XSS
  (`txp_sandbox`, DOMPurify на клиенте), nonce для комментариев
  (`txp_discuss_nonce`), хэши паролей (`PasswordHash` + `Textpattern\Password\*`),
  превью по хэшу пользователя, `bombShelter()` против огромных URL.
- В `HISTORY.txt` видно активную работу над безопасностью: XSS в Sections,
  обход аутентификации через cookie, CVE-2026-5344 (XML-RPC `mt_uploadImage`),
  CVE-2026-30452/29906 и др. — релизы 4.9.1–4.9.3 почти целиком про это.
- **Мультисайт**: `sites/site1/{admin,public,private}` — общая админка,
  отдельные публичные корни и `private/config.php` на сайт
  (нужен `.tar.gz/.tar.xz`, в `.zip` скаффолда нет).
- **i18n**: `gTxt()` + textpacks (`.ini` на язык + `*_pophelp.xml`), переводы
  через Crowdin; `Textpattern\L10n\Locale/Lang`.
- **Админ-темы**: `classic`, `hive`, `hiveneutral` (`manifest.json`, `prefs.json`,
  `textpack.txp`, CSS/JS/скриншоты); публичная тема и textpacks подтягиваются
  `npm run get-*` (см. `DEVTOOLS.md`, скрипты в `.github/txp-assets/`).
- **JS-вендоры** (`package.json`): jQuery 4.1.0, jQuery UI 1.14.2, jQuery Migrate,
  DOMPurify 3.5.1, PrismJS, blueimp-file-upload; линтеры: eslint, phplint, phpcs (PSR-12).
- **CI**: `.github/workflows/` отключён (только `.gitignore`), юнит-тестов в
  репозитории нет — в `CONTRIBUTING.md` прямо сказано, что скриптовые тесты
  «становятся всё важнее», а функции просят писать в функциональном стиле
  для тестируемости.

---

## 8. Выводы для ReslexCMS

### Что стоит взять как образец

1. **Теговая шаблонизация** `<txp:…>` с контейнерными тегами, `if_*`, `else`,
   `evaluate` — мощная и при этом без PHP в шаблонах (кроме опционального `<txp:php>`).
2. **Скины в БД** (page/form/css + привязка к секции) и **админ-конструктор тегов** —
   сайт собирается без доступа к файлам.
3. **Схема как код** (`.table`-файлы + `DB\Core`) и версионные миграции `_to_*.php`.
4. **Диспетчер админки** `event/step → include/txp_{event}.php` + whitelist шагов
   и привилегии на панель — просто и предсказуемо.
5. **Событийная система плагинов** (`register_callback/callback_event_ref`) —
   плагин может встраиваться в UI, валидацию и списки.
6. **Установщик**: веб + CLI (`setup.php --config`), диагностика (`txp_diag`),
   `checksums.txt`, `config-dist.php` с документированными опциями.
7. **Мультисайт-скаффолд** `sites/{admin,public,private}` и textpacks для i18n.

### Чего лучше не повторять

1. **Глобальное состояние** (`$pretext, $thisarticle, $prefs, extract($prefs)`)
   и монолиты на 3–7 тыс. строк (`txplib_misc.php`) — трудно тестировать.
2. **Плагины в БД** (код в `txp_plugin.code`) — проблемы с версионированием,
   ревью и деплоем; лучше файлы + Composer.
3. **Совместимость с PHP 5.6** и процедурный стиль всего ядра — в `dev` уже
   идёт постепенная перепись на namespaced-классы (`vendors/Textpattern/*`:
   `Container, DB, UI, Validator, Security, Tag, Textfilter, Skin…`), но
   без DI-контейнера (только `Txp::get()`-фабрика) и без тестов.
4. **Только MySQL**, ручная экранизация вместо prepared statements в `safe_*`
   (исторически — источник CVE), отсутствие CI и юнит-тестов в репозитории.
5. Зависимости в репозитории (jQuery, Textile, PHPMailer лежат в `vendors/`)
   вместо Composer-версионирования — обновления делаются скриптами `npm run copy:*`.

### Минимальный каркас ReslexCMS по мотивам Textpattern

```
public/index.php → bootstrap → router (clean URL, permlink-схемы)
                 → template engine (теги <rx:…>, скины page/form/css в БД)
                 → content: articles + sections + categories + custom fields (meta)
admin/index.php  → event/step dispatcher, privs, plugin callbacks
core/            → DB (PDO, миграции), Security (CSRF/CSP), L10n (textpacks)
setup/           → веб + CLI установщик, diagnostics
```

---

## 9. Безопасность и качество кода (аудит, 2026-12-06)

### Безопасность — сильные стороны

- **Пароли**: `password_hash/password_verify` (bcrypt/argon по `PASSWORD_DEFAULT`),
  fallback на phpass; старые хэши MySQL `*sha1(sha1())` мигрируют при логине.
  Смена пароля инвалидирует все сессии (4.9.3). Токены сброса/активации —
  selector + хэш от пароля и nonce, с expiry, одноразовые (`txp_token`).
- **CSRF**: `Security\Token::csrf()` (хэш от nonce пользователя + blog_uid,
  `hash_equals`), `bouncer()` на каждом мутирующем шаге админки (20 файлов
  в `include/`), скрытое поле `_txp_token` в формах. Комментарии — nonce+secret
  в БД (`txp_discuss_nonce`) + IP-блоклист + спам-эвристика.
- **XSS**: централизованное экранирование `txpspecialchars()` (ENT_QUOTES, UTF-8),
  `txp_sandbox()` для тела статей (двухпроходный парсинг, защита от рекурсии
  форм), DOMPurify на клиенте в редакторе, Textile с фильтрацией тегов,
  санитизация атрибутов тегов (`sort`, `url_title` — фиксы 4.9.2).
- **SQL**: `safe_escape()` = `mysqli_real_escape_string`, `doSlash()` обёртка,
  `safe_escape_like()` для LIKE, `assert_int()` для ID, `sanitizeForUrl/File/Sort`.
  Прямых `$_GET/$_POST` в SQL почти нет — доступ через `gps()/ps()/cs()`.
- **Загрузки**: изображения проверяются `txpimagesize()` (реальный тип по
  `getimagesize`, не по расширению); SVG — только для `image.create.trusted`
  (группы 1,2); файлы — `sanitizeForFile()`, проверка размера, `chmod 0644`,
  плагины — `plugins/.htaccess-dist` блокирует прямое выполнение.
- **Заголовки**: CSP (admin, с nonce через `Password\Random`), `X-Frame-Options:
  SAMEORIGIN`, превью статей — `Content-Security-Policy: sandbox`,
  cookie: `HttpOnly`, `Secure` при HTTPS, `SameSite=Lax`.
- **Привилегии**: матрица `$txp_permissions` (6 групп: publisher…designer),
  `has_privs/require_privs` (149 вызовов), `can_modify/can_preview` по автору,
  `<txp:php>` — только при префах `allow_*_php_scripting` + `article.php` priv.
- **Процесс**: `SECURITY.md` (GitHub vulnerability reporting, CVE только для
  production-веток), в `HISTORY.txt` 30 security-фиксов, CVE-2026-5344/30452/29906.

### Безопасность — слабые места / находки

| # | Находка | Серьёзность |
|---|---|---|
| 1 | **Сессионная cookie `txp_login`**: `md5(uniqid(mt_rand()))` + `md5(user+hash)` как nonce, в коде прямо `@todo: md5 and uniqid are bad`. Нет `session_regenerate_id`, нет привязки к IP/UA, срок 30 дней. `concurrent_logins` использует **общий** хэш на всех (комментарий в коде: *potentially insecure*). | Высокая |
| 2 | **Нет rate-limiting на логин**: только `sleep(3)` при неудаче/сбросе. Нет блокировки по IP, капчи, счётчика попыток. | Средняя |
| 3 | **SQL без prepared statements**: вся БД — конкатенация строк с `doSlash()`. Один пропущенный `doSlash` = SQLi; история подтверждает (фиксы «missing escape in SQL query», санитизация `sort`/`url_title`). `safe_query()` выполняет любой SQL-строкой. | Средняя (системная) |
| 4 | **`eval()` в `<txp:php>`** (`taghandlers.php:2750`) и **XPath `registerPHPFunctions`** в `txp_eval` (функции из префа `txp_evaluate_functions`). По дизайну, но любой XSS/доступ к шаблонам = RCE. | Средняя (by design) |
| 5 | **Плагины = код в БД + `unserialize()`** (`Plugin::extract`, `allowed_classes=false` только на PHP ≥7.0) + `include` скомпилированного файла. Установка плагина = RCE; компрометация БД = RCE. | Средняя (by design) |
| 6 | **Слабые ГПСЧ в security-контексте**: `md5(uniqid(rand()))` для nonce комментариев, `uid` статей, `blog_uid`; `Password\Generator` использует `mt_rand` (fallback в `Random` — `random_bytes`, это ок). | Низкая–средняя |
| 7 | **`display_errors=1` + `error_reporting(E_ALL)`** в обоих `index.php`; трейс (`Trace`) и SQL-запросы выводятся при `production_status != live`. Зависит от префа, но дефолт опасен при misconfiguration. Диагностика (`txp_diag`) показывает `phpinfo()`, пути, `$_SERVER` — доступ только privs 1,2, но это лакомый кусок. | Низкая–средняя |
| 8 | **XML-RPC** (`rpc/`): аутентификация паролем в каждом вызове, без TLS-требования и rate-limit; история CVE-2026-5344 (пути в `mt_uploadImage`). Рекомендуется держать выключенным (`enable_xmlrpc_server`). | Низкая (если выкл.) |
| 9 | **SVG**: разрешён доверенным; `simplexml_load_string` без явного запрета XXE (на PHP ≥8 libxml по умолчанию не подставляет внешние сущности, но явного `LIBXML_NONET` нет). | Низкая |
| 10 | **Закомментированная проверка Referer/Sec-Fetch** в `doAuth()` — CSRF держится только на токене. | Низкая |

### Качество кода — метрики

- 307 PHP-файлов в `textpattern/`, ~2150 функций, 171 класс, 503 `global`-объявления,
  0 `declare(strict_types)`, namespaces только в 166 файлах (половина ядра — процедурный стиль).
- Крупнейшие файлы: `txplib_misc.php` 6987 строк, `taghandlers.php` 3666, `txp_tag.php` 3371.
- 73 TODO/FIXME, 50 `@deprecated` (часть с 4.6–4.7, не удалены), 197 `die/exit/trigger_error`.
- **Тестов нет вообще** (0 файлов `*test*`), CI отключён (`.github/workflows/` пуст),
  линтеры есть: `phpcs.xml` (PSR-12, но ~15 исключений «до Textpattern 5»), `phplint`, `eslint`.
- Дублирование: 25 `*_list()` панелей с одинаковым шаблоном (пагинация/сортировка/поиск),
  копипаст в `txp_css/form/page` (save/rename), `txp_image/file` (upload).

### Качество — сильные стороны

- Единообразные шапки GPL, PHPDoc почти на каждой функции, `@package/@since/@example`.
- Централизация: ввод (`gps/ps/cs`), вывод (`txpspecialchars`), БД (`safe_*`), права (`has_privs`).
- Современная часть (`vendors/Textpattern/*`) — интерфейсы, адаптеры, DI-фабрика `Txp::get()`,
  валидаторы, UI-компоненты; `CONTRIBUTING.md` требует функциональный стиль для тестируемости.
- `checksums.txt`, версионные миграции, `CUSTOM-FIELDS-README` с честными предупреждениями.

### Качество — слабые места

- Глобальное состояние (`$pretext, $thisarticle, $prefs, extract($prefs)` в ~100 местах) —
  неявные зависимости, трудно тестировать и рефакторить.
- Монолиты: `txplib_misc.php` — свалка из 200+ несвязанных утилит; `preText()` ~450 строк
  с вложенными switch; функции на сотни строк (`article_edit`, `parse`).
- Нет типов (ни scalar, ни return), нет strict_types, PHP 5.6-совместимость тянет шимы
  (`version_compare`, `mcrypt_create_iv`, phpass-fallback).
- Обработка ошибок: `trigger_error` + `die`, `@`-подавление, пустые `catch`, `safe_query`
  возвращает `false` без исключений (кроме `mysqli_sql_exception` внутри).
- Транзакции почти не используются (в миграции Meta — да, в `article_save` — TODO).
- Вендоры в репозитории (jQuery, Textile, PHPMailer, SLIR) вместо Composer-версий.

### Итоговая оценка

| Ось | Оценка | Комментарий |
|---|---|---|
| Безопасность (дизайн) | 7/10 | CSRF/CSP/привилегии/экранирование — зрело; cookie-сессии и SQL-конкатенация — архаика |
| Безопасность (история) | 6/10 | 30 фиксов, регулярные CVE; класс проблем один и тот же (XSS/SQLi через пропущенное экранирование) |
| Качество (новая часть) | 7/10 | `Textpattern\*` — аккуратные классы, PHPDoc, PSR-12 |
| Качество (ядро) | 4/10 | Глобалы, монолиты, дубли, 0 тестов, 0 CI |
| Поддерживаемость | 5/10 | Документация и миграции отличные; тестируемость низкая |

**Для ReslexCMS**: взять `bouncer`+токены, `txpspecialchars`-политику, матрицу прав,
`sanitizeForFile`, CSP с nonce, миграции и checksums; не брать — cookie-сессии на md5,
SQL-конкатенацию (только PDO prepared), `eval` в шаблонах, плагины в БД, глобалы и монолиты.

---

## 10. Аудит безопасности 4.9.3 (production, 2026-12-06)

Скачан тег `4.9.3` (`dcfe58b`, релиз 2026-11-29) в `/tmp/textpattern-4.9.3`:
`git clone --branch 4.9.3`. Релизные архивы (`.tar.gz/.zip` + SHA256SUM) через
`gh release download` скачать не удалось — хост `release-assets.githubusercontent.com`
вне allowlist песочницы; git-тег — тот же коммит, что и релиз.
299 PHP-файлов в `textpattern/`, 311 всего, 21 МБ. Вендоры: jQuery 3.8.0,
DOMPurify 3.5.0, Textile 4.1.12, PHPMailer 6.12.0, PrismJS 1.30.0, blueimp 10.32.0.
Миграция `_to_4.9.3.php` схемы не меняет (только удаляет случайно попавший
`lang/README.txt` из 4.9.2).

### Что исправлено в 4.9.3 (проверено diff 4.9.2 → 4.9.3, 34 файла)

- **2× XSS в Sections** (`txp_section.php`): новый `section_validate()` —
  whitelist для `permlink_mode/skin/page/css` при сохранении и массовом
  редактировании; колонка permlink_mode выводится через `tag(..., dir=LTR)`.
  До фикса невалидный `permlink_mode` сохранялся и рендерился без валидации.
- **Concurrent-login token regression** (`txp_prefs.php`): при пустом списке
  `concurrent_logins` не удаляются чужие `shared_login`-токены; `user_id` — `intval`.
- **Смена пароля инвалидирует сессии** (`txp_admin.php`): при смене пароля
  другим админом `txp_users.nonce` ротируется (`md5(uniqid(mt_rand()))`).
- **ModSecurity false-positive** (`txp_article.php`): даты исключены из хэша
  превью; убран дубль `_txp_token` из формы статьи.
- Прочее: регрессия `<txp:output_form/>`, PHP-депрекации (`is_integer→is_int`,
  `xml_parser_free` убран), `preg_split` с проверкой `false`, вендоры выше.

### Сильные стороны (подтверждены в 4.9.3)

- Пароли `password_hash/verify`, токены сброса selector+хэш+expiry, одноразовые.
- CSRF: `Token::csrf()` + `bouncer()` (18 файлов `include/`), `_txp_token` в формах;
  превью — `CSP: sandbox`; админка — `X-Frame-Options: SAMEORIGIN`.
- Привилегии: `diag` и `plugin` — только группы 1,2; `image.create.trusted` — 1,2 (SVG).
- Загрузки: `txpimagesize()` по реальному типу, `sanitizeForFile()`, лимит размера.
- Безопасные дефолты в `core.prefs`: `enable_xmlrpc_server=0`,
  `allow_page/article_php_scripting=0`, `use_comments=0`.
- XML-RPC фикс CVE-2026-5344 на месте: `mt_uploadImage` → `sanitizeForFile()`.

### Находки по 4.9.3

| # | Находка | Серьёзность |
|---|---|---|
| 1 | Сессия `txp_login`: `md5(uniqid(mt_rand()))`, nonce `md5(user+hash)`, 30 дней, без `session_regenerate_id`/привязки к IP; `concurrent_logins` — общий хэш (*potentially insecure* в коде). Тот же `@todo` про md5/uniqid. | Высокая |
| 2 | Нет rate-limit на логин (только `sleep(3)`), нет капчи/блокировок. | Средняя |
| 3 | SQL только конкатенацией: 0 prepared statements, 371 `doSlash`, 300 `safe_*`. Класс уязвимостей — пропущенное экранирование (пример: Sections в 4.9.3). | Средняя, системная |
| 4 | `eval()` в `<txp:php>` + XPath `registerPHPFunctions` (`txp_eval`, преф `txp_evaluate_functions`). По дизайну, дефолт выкл. | Средняя (by design) |
| 5 | Плагины: код в БД, `unserialize(allowed_classes=false)` на PHP≥7, `include` скомпилированного файла. Установка = RCE (privs 1,2). | Средняя (by design) |
| 6 | Слабый ГПСЧ: `md5(uniqid(rand()))` — nonce/secret комментариев, `blog_uid`, `uid` статей. | Низкая–средняя |
| 7 | Легаси-пароли MySQL `*sha1(sha1())` всё ещё принимаются в `txp_validate()` (мигрируют при логине, но слабый хэш валиден до первого входа). | Низкая |
| 8 | `production_status` по умолчанию **`testing`** (не `live`): трейс, SQL и ошибки видны; плюс `display_errors=1` в обоих `index.php`. После установки обязательно ставить `live`. Диагностика с `phpinfo()` — privs 1,2 + `bouncer`, но это лакомый кусок. | Низкая–средняя (операционная) |
| 9 | CSP по умолчанию минимальная: только `frame-ancestors 'self'`; полный CSP — только если админ сам определит `CONTENT_SECURITY_POLICY` в `config.php` (пример есть в `config-dist.php`). | Низкая |
| 10 | Вендоры: jQuery 3.8.0 (2023; в dev уже 4.1.0) — известные XSS в `html()`-подобных местах, но поверхность — только админ-UI + DOMPurify на превью. Textile 4.1.12 / DOMPurify 3.5.0 / PHPMailer 6.12.0 — актуальные. | Низкая–средняя |
| 11 | `checksums.txt` в git не сходится с файлами git-чекаута (генерируется при упаковке релиза, `vendors/autoload.php` — Composer-автогенерация). Проверка целостности есть в Diagnostics, но по git-копии не воспроизводится. | Информационная |
| 12 | Setup: после установки `setup/` удаляется автоматически (`_update.php` → `Tools::removeFiles`), Diagnostics предупреждает, если не удалён. `config.php` без явного `chmod 0600` в коде — права зависят от сервера. | Низкая |

### Вердикт по 4.9.3

Критичных RCE/SQLi/XSS в проверенных путях 4.9.3 не найдено; заявленные фиксы
4.9.3 (Sections XSS, concurrent token, инвалидация сессий) в коде присутствуют.
Остаточные риски — архитектурные (сессии на md5, SQL-конкатенация, eval/плагины),
а не баги конкретного релиза. По `SECURITY.md` ветки `main`/`4.9.x` — production
и CVE-eligible, `dev` — нет. Для продакшена: `production_status=live`, удалить
`setup/`, HTTPS+HSTS на сервере, XML-RPC выкл., `allow_*_php=0`, сильные пароли,
бэкап `config.php`, следить за вендорами (jQuery 3.8 → 4.x в 5.0).

---

## 11. Как перескачать

```bash
git clone --depth 1 https://github.com/textpattern/textpattern.git /tmp/textpattern
# ветка dev (5.0.0-dev) — по умолчанию; стабильный релиз 4.9.3:
git clone --branch main https://github.com/textpattern/textpattern.git
```
