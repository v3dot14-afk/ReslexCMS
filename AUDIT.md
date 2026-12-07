# Аудит безопасности ReslexCMS

Аудит кода форка (база Textpattern 4.9.3, без плагинов и без системы обновлений).
Исходный аудит 4.9.3 — в `TEXTPATTERN_STUDY.md` §10. Ниже итоги повторной
проверки текущего кода и внесённые исправления.

## Исправлено в ReslexCMS

Все проблемы ниже **унаследованы из оригинального Textpattern 4.9.3** (сверено
с чистым релизом 4.9.3): при создании форка ни одна из них не внесена, все только исправлены.

| # | Проблема | Где | Исправление |
|---|---|---|---|
| 1 | 8 advisories PHPMailer 6.12.0 (CRLF в `Priority`, MIME-type, DKIM; ReDoS в `html2text`; STARTTLS и др.) | `vendors/phpmailer` | Обновлено до **7.4.1** |
| 2 | Дубль `X-Mailer` раскрывал версию PHPMailer | `Mail/Adapter/SMTPMail.php` | Один заголовок `X-Mailer: ReslexCMS` |
| 3 | Токен login-cookie и nonce пользователя: `md5(uniqid(mt_rand()))`, не CSPRNG | `include/txp_auth.php`, `include/txp_admin.php`, `lib/txplib_admin.php` | `bin2hex(random_bytes(16))` (128 бит), формат прежний — 32 hex |
| 4 | Сравнение nonce через `===` (timing) | `include/txp_auth.php` | `hash_equals()` + проверка формата cookie |
| 5 | Nonce/secret формы комментариев: `md5(uniqid(rand()))` | `publish/comment.php` | `random_bytes` |
| 6 | XML-RPC: `TXP_Wrapper::_validate()` при `$password === null` считал пользователя авторизованным (в 4.9.3 — режим «доверенного вызова» для плагинов; через сам RPC-сервер не эксплуатируется, т.к. сигнатуры методов требуют строку); `system.multicall` позволял перебирать много паролей за один HTTP-запрос | `lib/txplib_wrapper.php` | Пароль обязателен; после первой ошибки в запросе остальные проверки отклоняются, задержка 3 с |
| 7 | `production_status = live` всё равно включал `display_errors=1` (комментарий в коде говорил обратное) | `lib/txplib_misc.php` `set_error_level()` | `display_errors=0` в режиме live |
| 8 | Нет `X-Content-Type-Options` и `Referrer-Policy` в админке | `lib/txplib_head.php` | `nosniff`, `Referrer-Policy: same-origin` |
| 9 | В `files/` можно было выполнить загруженный `.php` при прямом обращении (Apache + mod_php/CGI) | `files/.htaccess`, `sites/site1/public/files/.htaccess` | Запрет доступа к скриптам, `php_flag engine off`, `-ExecCGI`, `RemoveHandler` |
| 10 | Приоритет операций: `(string) defined(...) ? … : …` приводил к типу результат `defined()`, а не значение | `SMTPMail.php` (Host/Port/User/Pass) | Добавлены скобки |
| 11 | `E_STRICT` объявлена устаревшей как константа в PHP 8.4 | `txplib_misc.php`, `SLIR.php` | Числовое значение `2048` |
| 12 | Мёртвый код (10 классов, `taglib.php`, `txplib_validator.php`, `txp_hash_password()`) | — | Удалён |

## Проверено, проблем нет

* **CSRF** — все admin-события с изменяющими шагами проходят `bouncer()` с `form_token` (у `skin` — внутри `Skin::admin()`; `tag` — только чтение, `log` подключает `lore`).
* **`<txp:php>` / `eval`** — выполняется только при `allow_page_php_scripting` /
  `allow_article_php_scripting` (по умолчанию выключены) и праве `article.php` у автора.
* **Комментарии** — разметка через `Textile\RestrictedParser`, одноразовый nonce
  (10 минут), отключены по умолчанию (`use_comments=0`), модерация включена.
* **SQL** — запросов с непроэкранированными `gps()/ps()` не найдено (используются `doSlash`, `assert_int`, `quote_list`).
* **Пароли** — `password_hash(PASSWORD_DEFAULT)` с rehash при входе (fallback phpass).
* **Cookie** — `HttpOnly`, `SameSite=Lax`, `Secure` при HTTPS.
* **Миниатюры** — HMAC-SHA256 токены, ротация секрета раз в неделю.
* **Загрузка изображений** — белый список типов; SVG только с правом `image.create.trusted`.
* **CSP** — nonce для скриптов, `frame-ancestors 'self'`, `X-Frame-Options: SAMEORIGIN`.
* **XML-RPC** — выключен по умолчанию (`enable_xmlrpc_server=0`); сигнатуры методов проверяют типы аргументов.

## Meta Store (этап 3) — проверка нового кода

Новый код: `vendors/Textpattern/Meta/*`, `include/txp_meta.php`, правки
`txplib_publish.php`, `txplib_misc.php`, `taghandlers.php`, панелей
статей/изображений/файлов/ссылок.

* **SQL** — имена полей ограничены `^[a-z][a-z0-9_]{0,31}$` и проверяются на
  конфликт с атрибутами тегов и колонками `textpattern`; id приводятся к `int`;
  значения в `WHERE`/`INSERT` — через `doSlash`. Подзапросы meta-колонок
  собираются только из проверенных имён.
* **XSS** — заголовки, подсказки, варианты и значения в админке экранируются
  `txpspecialchars`; на сайте `<txp:custom_field>` экранирует по умолчанию,
  кроме полей с текстовым фильтром (их значение — HTML, как у `<txp:body />`).
* **CSRF/права** — шаги `meta_save`, `meta_multi_edit`, `meta_change_pageby`
  проходят `bouncer()`; панель доступна по праву `meta` (группы 1, 2). Значения
  полей сохраняются в рамках существующих проверок прав панелей.
* **Валидация** — значения нормализуются по типу (число, дата, время, вариант
  из списка); неверное значение одиночного поля не затирает сохранённое,
  пользователь получает предупреждение. Смена типа на тип с другой таблицей
  хранения запрещена, пока есть значения.
* **Целостность** — значения удаляются вместе со статьёй, изображением, файлом,
  ссылкой и самим полем; дублирование статьи копирует значения.
* **БД** — проверено на MySQL 5.7: установка en/ru создаёт 26 таблиц, полный
  цикл (поля 6 типов, статья/изображение/файл/ссылка, фильтры, сортировка,
  предпросмотр, переименование, удаление) — без ошибок PHP.

Найдено попутно, **унаследовано из 4.9.3**:

| # | Проблема | Исправление |
|---|---|---|
| 13 | Нет строк `invite_not_blank`, `excerpt_not_blank`, `comments_are_on`, `invalid_textfilter_body/excerpt`, `unknown_image`, `unknown_link` — пользователь видел ключ вместо сообщения | Добавлены en/ru |
| 14 | Без расширения `intl` `safe_strftime()` падает в `strftime()` (deprecated с PHP 8.1) — в режиме debug панели со списками дают 500 | Не исправлялось: на PHP 8.1+ ставьте `ext-intl` («Диагностика» уже рекомендует его в списке расширений) |
| 15 | Установщик не проверял результат `CREATE TABLE` и при сбое сообщал «That went well!»; наличие чужих таблиц проверялось только по `textpattern` | `setup/setup_lib.php`, `DB/Core.php`: отказ, если с этим префиксом уже есть любая из 26 таблиц; после создания — сверка с `Tables/*.table`, при сбое — список таблиц и ответ MySQL, частичная схема удаляется |

## Остаточные риски (не исправлялись — требуют архитектурных изменений)

* Нет настоящего rate-limit/lockout при входе (только задержка 3 с).
* SQL собирается строками с экранированием, без prepared statements.
* `textpattern/index.php` всегда включает `display_errors=1` в админке (ошибки видит только вошедший пользователь).
* Установщик хранит креды БД в `$_SESSION` до окончания установки — удаляйте `textpattern/setup/` после установки.
* Блокировка скриптов в `files/` работает только на Apache с `AllowOverride`; для nginx запретите выполнение PHP в `files/` в конфигурации сервера.
* SLIR (миниатюры) заброшен upstream; код используется только для ресайза растровых изображений из белого списка.
