# ReslexCMS API для приложений (версия 1)

JSON API, через которое работает Android-приложение ReslexCMS (`mobile/`).
Им же могут пользоваться свои скрипты и интеграции. API появилось в
ReslexCMS 0.3.0; в 0.4.0 добавлены управление медиа, ссылками и
категориями, место съёмки и общий онлайн-статус, в 0.4.4 — wiki. Протокол
XML-RPC (`rpc/`) остаётся без изменений.

Приложение для участников «Reslex кабинет» (`mobile-member/`) работает
через отдельное API личного кабинета на публичной стороне сайта — см.
[API личного кабинета](#api-личного-кабинета-участники) в конце.

## Адрес и формат

Все запросы идут на `index.php` админки с параметрами `event=api&op=<операция>`:

```
https://example.com/textpattern/index.php?event=api&op=me
```

- Ответ всегда в JSON (`application/json; charset=utf-8`), кроме
  `ticket_file`, которая отдаёт сам файл.
- Успешный ответ содержит `"ok": true`. Ошибка выглядит так:
  `{"ok": false, "error": "<код>", "message": "<текст на языке сайта>"}`,
  HTTP-статус соответствует ошибке:

  | статус | значение                                                       |
  |--------|----------------------------------------------------------------|
  | 400    | неверные данные                                                |
  | 401    | нет ключа, или ключ неверен, истёк или отозван                 |
  | 403    | не хватает прав                                                |
  | 404    | объект не найден или неизвестная операция                      |
  | 405    | операции нужен POST                                            |
  | 409    | конфликт: статью изменили, файл уже есть, прервана загрузка    |
  | 413    | файл больше допустимого                                        |
  | 415    | недопустимый тип файла (исполняемые на сервере: .php, .phtml…)  |
  | 416    | неверный заголовок `Content-Range`                             |
  | 429    | слишком много попыток входа                                    |
  | 503    | служба поддержки не установлена                                |

- POST принимает `application/x-www-form-urlencoded` или
  `multipart/form-data` (для файлов).
- Время отдаётся в ISO 8601 UTC (`2026-12-09T09:32:00Z`). Исключение —
  `activity`, где `time` — UNIX-время в секундах.
- CORS открыт (`Access-Control-Allow-Origin: *`): ключ передаётся в
  заголовке, а не в cookie, поэтому чужие сайты им воспользоваться не
  могут. Cookie входа в админку API не принимает никогда (с 0.4.3 — и при
  записи `event` с пробелами или в другом регистре). На `OPTIONS` сервер
  отвечает 204.
- Списки постраничные: параметры `page` (с 1) и `limit` (не больше 100),
  в ответе `total`, `page`, `items`. Поиск — параметр `q`.

## Вход и ключи доступа

```
POST op=login   user=<логин>  pass=<пароль>  device=<название устройства>
```

Ответ:

```json
{"ok": true, "key": "3f1c…e9.8a…", "user": {"name": "admin", "realname": "…", "email": "…", "privs": 1, "role": "Издатель"},
 "site": {"name": "…", "url": "https://example.com/", "version": "0.4.0", "api": 1}, "caps": {…}}
```

Дальше ключ передаётся в каждом запросе в заголовке `X-Reslex-Key`.

- Вход использует те же логины и пароли, что и админка (роль должна быть не
  «Без доступа»). Лимит: 10 попыток с одного IP и 5 на один логин за 15 минут,
  дальше 429.
- В базе хранится только HMAC ключа. Ключ истекает через 180 дней без
  использования.
- Все ключи видны в админке: «Администрирование → Приложение». Там же их
  можно отозвать: свои — любому пользователю, все — администратору.
- Смена или сброс пароля, переименование и удаление пользователя отзывают
  все его ключи.
- `POST op=logout` отзывает текущий ключ.

Без ключа доступна только операция `GET op=info`:
`{"ok": true, "app": "ReslexCMS", "version": "0.4.0", "api": 1, "site": "…", "url": "…"}`.
По ней приложение находит адрес API, когда пользователь ввёл только адрес
сайта.

Указывайте адрес с **HTTPS**: ключ и пароль передаются в каждом запросе.

## Права (`caps`)

`me` и `login` возвращают, что разрешено пользователю. Права те же, что в
админке:

| caps               | что даёт                                  | роли        |
|--------------------|-------------------------------------------|-------------|
| `articles`         | свои статьи                               | 1–6         |
| `articles_all`     | статьи всех авторов                       | 1–3         |
| `publish`          | публикация (без него — «На проверке»)     | 1–3         |
| `set_markup`       | выбор формата текста                      | 1–3, 6      |
| `images`           | изображения                               | 1–6         |
| `files`            | файлы                                     | 1–4         |
| `panoramas`        | панорамы                                  | 1–6         |
| `panorama_publish` | публикация панорам                        | 1–4, 6      |
| `file_publish`     | публикация файлов (статус «Опубликован»)  | 1–4         |
| `links`            | ссылки                                    | 1–3         |
| `categories`       | категории всех типов                      | 1–3         |
| `chat`             | онлайн-чат                                | 1–3         |
| `tickets`          | заявки                                    | 1–3         |
| `members`          | участники (подтверждение)                 | 1–2         |
| `wiki`             | wiki для участников (0.4.4)               | 1–3         |
| `wiki_delete`      | удаление страниц wiki (0.4.4)             | 1–2         |

Роли: 1 — издатель, 2 — управляющий, 3 — редактор, 4 — штатный автор,
5 — внештатный автор, 6 — дизайнер.

## Операции

### Профиль и события

| операция          | метод | параметры        | ответ |
|-------------------|-------|------------------|-------|
| `me`              | GET   | —                | `user`, `site`, `caps`, `counts`, `away`, `presence`, `map{tiles, attribution}`, `device`, `upload{chunk, image, file, panorama}` (байты) |
| `activity`        | GET   | `t`, `c`, `m`, `fg=1` | `cursor{t,c,m}`, `counts`, `presence`, `items[]` |
| `logout`          | POST  | —                | `{ok}` |

`activity` отдаёт новые события службы поддержки, которые произошли после
курсора: новые заявки и ответы клиентов (`t`), сообщения посетителей в чате
(`c`), участников, ожидающих подтверждения (`m`). Первый запрос без курсора
возвращает только текущий курсор. Затем передавайте полученный `cursor`.

- Элемент `items`: `type` (`ticket`, `ticket_reply`, `chat`,
  `chat_message`, `member`), `id`, `ref` (заявка, чат или участник), `title`,
  `name`, `text`, `time`, `url` (страница в админке).
- `counts`: `tickets` (ждут ответа), `chats` (с непрочитанными), `members`
  (ждут подтверждения). Приходит только то, на что есть права, поэтому у
  автора `counts` — пустой объект `{}`.

**Присутствие (`presence`).** `{away, online, chat}`: `away` — сотрудник сам
переключился в «не в сети», `online` — что сейчас видят посетители сайта
(в шапке темы, в виджете чата): хотя бы один сотрудник с правом чата не
выключил статус и был активен в последние 90 секунд в админке или в
приложении. `chat` — есть ли у пользователя право чата. Значение хранится в
базе (приватные настройки `support_staff_seen` и `support_chat_away`),
поэтому админка, приложение и сайт показывают одно и то же. Запрос
`activity` с `fg=1` (приложение открыто на экране) отмечает сотрудника
активным; фоновая проверка без `fg` статус не продлевает, и через
90 секунд после закрытия приложения сайт покажет «не в сети».

`map` — адрес тайлов и подпись для карт приложения (настройки
`map_tile_url` и `map_attribution`, по умолчанию OpenStreetMap).

На этом же механизме построены всплывающие уведомления в админке:
`index.php?event=notify&step=notify_poll` с сессией вместо ключа.

### Статьи

| операция          | метод | параметры | ответ |
|-------------------|-------|-----------|-------|
| `articles`        | GET   | `q`, `status`, `page`, `limit` | `items[]`: `id`, `title`, `status`, `label`, `section`, `author`, `posted`, `modified`, `url`, `editable` |
| `article`         | GET   | `id`      | `article`: как в списке, плюс `body`, `excerpt`, `textile_body`, `textile_excerpt`, `category1`, `category2`, `keywords`, `description`, `image`, `url_title`, `annotate`, `lastmod` |
| `article_options` | GET   | —         | `sections[]`, `section` (по умолчанию), `categories[]` (`name`, `title`, `level`), `statuses[]`, `status`, `filters[]`, `filter`, `set_markup`, `excerpts`, `comments`, `comments_on` |
| `article_save`    | POST  | см. ниже  | `message`, `article` |

Поля `article_save` называются так же, как в форме админки: `ID` (пустое —
новая статья), `Title`, `Body`, `Excerpt`, `Status`, `Section`, `Category1`,
`Category2`, `Keywords`, `description`, `Image`, `url_title`, `textile_body`,
`textile_excerpt`, `Annotate`, `lastmod`. Непереданные поля сохраняют
прежнее значение.

- Если передан `lastmod` и статью с тех пор кто-то изменил, вернётся 409.
- Без права `publish` статусы «Опубликована» и «Отложенная» заменяются на
  «На проверке».
- Пустой заголовок вместе с пустым текстом и неизвестный раздел дают 400.
- Форматы: `0` — без изменений, `1` — Textile, `2` — переводы строк,
  `3` — Markdown.

### Изображения, файлы, панорамы

| операция          | метод | параметры | ответ |
|-------------------|-------|-----------|-------|
| `media_options`   | GET   | — | `categories{image, file, panorama, link}`, `statuses[]`, `caps` |
| `images`          | GET   | `q`, `page`, `limit`, `geo=1` | `items[]`: `id`, `name`, `w`, `h`, `category`, `caption`, `alt`, `author`, `date`, `url`, `thumb`, `tag`, `geo`, `editable`, `deletable` |
| `image`           | GET   | `id` | `image` |
| `image_upload`    | POST  | `file`, `caption`, `alt`, `category`, `latitude`, `longitude`, `altitude` | `message`, `image` |
| `image_save`      | POST  | `id`, `name`, `alt`, `caption`, `category`, `latitude`, `longitude`, `altitude` | `message`, `image` |
| `image_geo_exif`  | POST  | `id` | `message`, `image` (404, если в EXIF нет координат) |
| `image_delete`    | POST  | `id` | `message` |
| `files`           | GET   | `q`, `page`, `limit`, `kind=splat` | `items[]`: `id`, `filename`, `title`, `category`, `description`, `downloads`, `status`, `label`, `size`, `author`, `date`, `url`, `tag`, `editable`, `deletable`, `splat` |
| `file`            | GET   | `id` | `file` |
| `file_upload`     | POST  | `file`, `title`, `description`, `category` | `message`, `file` (если имя занято — 409) |
| `file_save`       | POST  | `id`, `title`, `description`, `category`, `status`, `splat_scene_url`, `splat_poster`, `splat_fit`, `splat_settings` | `message`, `file` |
| `file_delete`     | POST  | `id` | `message` |
| `panoramas`       | GET   | `q`, `page`, `limit`, `geo=1` | `items[]`: `id`, `name`, `title`, `caption`, `category`, `w`, `h`, `size`, `status`, `label`, `author`, `date`, `url`, `thumb`, `viewer` (копия для просмотра или оригинал, с 0.7.5), `tag`, `geo`, `editable`, `deletable` |
| `panorama`        | GET   | `id` | `panorama` |
| `panorama_upload` | POST  | `file`, `title`, `caption`, `category`, `publish=1`, `latitude`, `longitude`, `altitude` | `message`, `panorama` |
| `panorama_save`   | POST  | `id`, `title`, `caption`, `category`, `status`, `latitude`, `longitude`, `altitude` | `message`, `panorama` |
| `panorama_delete` | POST  | `id` | `message` |

`tag` — готовый тег для статьи: `<txp:image id="5" />`,
`<txp:file_download_link id="3">…</txp:file_download_link>`,
`<txp:panorama id="2" />`.

**Gaussian Splat (0.6.0).** Сплаты — это обычные файлы (`.ply`,
`.compressed.ply`, `.sog`, `.spz`), поэтому отдельных операций нет:
`files&kind=splat` отдаёт только их, а у каждого файла-сплата есть объект
`splat` (у остальных файлов — `null`): `format` (`PLY`, `SOG`, `SPZ`…),
`viewer` (страница просмотра `?reslex_splat=ID`), `preview` (то же с
ключом на 12 часов — открывается и для неопубликованных), `scene_url`
(сцена на superspl.at), `poster` (ID изображения), `poster_url`, `fit`
(`object`, `environment`), `settings` (JSON настроек SuperSplat или пусто),
`tag` (`<txp:splat id="…" />`). В `file_save` поля `splat_*` меняют эти
данные; неверная ссылка, несуществующий постер или испорченный JSON — 422
`invalid`. Возможность `caps.splats` есть у ролей с правом
`file.edit.own`.

- **Изменение.** В `*_save` меняются только переданные поля. Права те же,
  что в админке: свои элементы — по `*.edit.own`, чужие — по `*.edit`
  (для удаления — `*.delete` и `*.delete.own`). `editable` и `deletable`
  в ответе говорят, что разрешено текущему пользователю.
- **Статусы** файлов и панорам: 2 — скрыт, 3 — отложен, 4 — опубликован.
  Статус панорамы меняет только пользователь с `panorama_publish`;
  опубликовать файл может только пользователь с `file_publish`.
- **Место съёмки** (`geo`): `{lat, lon, alt, source}`, где `source` —
  `exif` (прочитано из снимка) или `manual` (указано вручную); `null`, если
  места нет. Чтобы задать место, передайте `latitude` и `longitude`
  (градусы, точка как разделитель). Пустые значения убирают место,
  неверные дают 400. `geo=1` в списке оставляет только элементы с
  координатами (для карты).
- **Координаты при загрузке** записываются, только если в EXIF файла их
  нет: место из снимка точнее положения телефона в момент отправки.
- **Удаление** стирает файл и миниатюры, как в админке.
- **Размер изображений.** Приложение отправляет фото как есть, без
  пересжатия и уменьшения. Предел — настройка «Максимальный размер
  загружаемого изображения» (`image_max_upload_size`, по умолчанию 50 МБ),
  отдельная от предела для файлов.

**Загрузка по частям.** Если файл больше, чем `me.upload.chunk` (около 80 %
от `post_max_size`, но не больше 4 МБ), его можно отправить частями:
несколько POST-запросов с тем же именем файла и заголовком
`Content-Range: bytes <начало>-<конец>/<размер>`. На промежуточные части
сервер отвечает `{"ok": true, "chunk": true, "received": <байт>}`, на
последнюю — как на обычную загрузку. Части отправляются по порядку. Если
часть потерялась или её размер не совпадает с `Content-Range`, сервер
вернёт 409, и загрузку нужно начать заново. Ограничение на итоговый размер —
`me.upload.image|file|panorama`; с 0.4.3 оно проверяется уже по первой части
(по заявленному размеру), до сохранения данных: ответ 413. Неполные части
брошенных загрузок удаляются через сутки.

**Имена файлов.** Файлы с расширениями, которые сервер может выполнить
(`.php`, `.php5`, `.phtml`, `.phar`, `.cgi`, `.asp`, `.jsp`, `.shtml`…, в
любой позиции: `x.php.txt` тоже), а также `.htaccess`, `.user.ini` и
`web.config` не принимаются: ответ 415 с кодом `type`.

### Онлайн-чат

| операция     | метод | параметры        | ответ |
|--------------|-------|------------------|-------|
| `chats`      | GET   | —                | `away`, `presence`, `items[]`: `id`, `name`, `email`, `status`, `label`, `closed`, `unread`, `last`, `time` |
| `chat`       | GET   | `id`, `since`    | `chat{id, name, email, status, label, closed, ticket_id, page}`, `messages[]` |
| `chat_send`  | POST  | `id`, `message`  | `id` сообщения |
| `chat_close` | POST  | `id`, `ticket=1` | `message`, `ticket_id` (если чат сохранён заявкой) |
| `chat_away`  | POST  | `away=1\|0`      | `away`, `presence` |

- Сообщение: `id`, `from` (`visitor`, `member`, `staff`, `system`), `name`,
  `text`, `html`, `internal`, `time`.
- `since` — последний полученный `id`: так отдаются только новые сообщения.
- Запрос `chat` помечает сообщения прочитанными; первый ответ сотрудника
  переводит чат из «Ожидает» в «Активен».

### Ссылки и категории

| операция          | метод | параметры | ответ |
|-------------------|-------|-----------|-------|
| `links`           | GET   | `q`, `page`, `limit` | `items[]`: `id`, `name`, `url`, `sort`, `description`, `category`, `author`, `date`, `tag`, `editable`, `deletable` |
| `link`            | GET   | `id` | `link` |
| `link_save`       | POST  | `id` (пустое — новая), `name`, `url`, `category`, `sort`, `description` | `message`, `link` |
| `link_delete`     | POST  | `id` | `message` |
| `categories`      | GET   | `type` (`article`, `image`, `file`, `link`, `panorama`) | `items[]` в порядке дерева: `id`, `name`, `title`, `parent`, `description`, `level` (0 — верхний), `children`, `count` |
| `category_save`   | POST  | `type`, `id` (пустое — новая), `title`, `name`, `parent`, `description` | `message`, `id`, `category` |
| `category_delete` | POST  | `id`, `force=1` | `message` |

- К адресу ссылки без схемы добавляется `https://`.
- `name` категории — имя для URL. Если его не передать, оно строится из
  `title`. При переименовании категория меняется и у всех материалов.
  Нельзя перенести категорию внутрь неё самой или её потомка.
- `category_delete` без `force=1` отвечает 409, если категория используется
  или у неё есть вложенные. С `force=1` материалы теряют категорию, а
  вложенные поднимаются на уровень выше.

### Заявки

| операция        | метод | параметры | ответ |
|-----------------|-------|-----------|-------|
| `tickets`       | GET   | `view`, `q`, `page`, `limit` | `items[]`: `id`, `number`, `subject`, `name`, `email`, `status`, `status_label`, `priority`, `priority_label`, `dept`, `assigned`, `assigned_name`, `waiting`, `source`, `created`, `updated` |
| `ticket`        | GET   | `id`      | `ticket`, `messages[]` (с `files[]`: `id`, `name`, `size`, `image`), `statuses[]`, `canned[]`, `attach{max, size, accept}` |
| `ticket_reply`  | POST (multipart) | `id`, `message`, `internal=1`, `status`, `attachments[]` | `message`, `ticket` |
| `ticket_status` | POST  | `id`, `status` | `ticket` |
| `ticket_file`   | GET   | `id`, `dl=1` | файл вложения |

- `view`: `active` (по умолчанию: все незакрытые), `waiting` (ждут ответа),
  `mine`, `unassigned`, `closed`, `all`.
- Статусы: 1 — открыта, 2 — отвечена, 3 — приостановлена, 4 — закрыта.
- `internal=1` — внутренняя заметка, клиент её не видит.
- `status` задаёт статус после ответа; без него статус выбирается
  автоматически, как в админке.

### Участники

| операция        | метод | параметры | ответ |
|-----------------|-------|-----------|-------|
| `members`       | GET   | `status` (по умолчанию — ожидающие; `all` или число), `q`, `page`, `limit` | `pending`, `statuses[]`, `items[]`: `id`, `name`, `email`, `phone`, `status`, `label`, `created`, `last_login` |
| `member_status` | POST  | `id`, `status` | `message`, `member` |

Статусы: 0 — e-mail не подтверждён, 1 — активен, 2 — ожидает одобрения,
3 — заблокирован. При подтверждении (2 → 1) участник получает письмо.

### Wiki (0.4.4)

| операция       | метод | параметры | ответ |
|----------------|-------|-----------|-------|
| `wiki_pages`   | GET   | —         | `enabled` (показывается ли wiki участникам), `delete` (право удаления), `statuses[]`, `items[]` в порядке дерева: `id`, `parent`, `title`, `slug`, `depth`, `ordinal`, `status`, `status_label`, `hidden`, `author`, `modified`, `url` |
| `wiki_page`    | GET   | `id` (или `parent` для новой подстраницы) | `page` (с `body` — Markdown), `parents[]` (`value`, `label`, `depth`; 0 — верхний уровень, сама страница и её потомки исключены), `statuses[]`, `delete`, `max_body` |
| `wiki_save`    | POST  | `id` (пустое — новая), `title`, `slug`, `parent_id`, `ordinal`, `status`, `body` | `message`, `page` |
| `wiki_delete`  | POST  | `id`      | `message` |
| `wiki_preview` | POST  | `body`    | `html`, `toc[]` (`level`, `id`, `text`) |

- Статусы: 1 — черновик, 2 — опубликована. `hidden` — страница
  опубликована, но участники её не видят, потому что выше по дереву есть
  черновик.
- `slug` строится из заголовка, если его не передать; он уникален.
  Нельзя сделать страницу потомком самой себя.
- При удалении подстраницы поднимаются на уровень выше (к родителю
  удалённой страницы).
- `wiki_preview` отдаёт HTML так, как его увидит участник: ссылки
  `[[…]]` ведут на страницы кабинета, ссылки на несуществующие страницы —
  `<span class="wiki-missing">`.

## Пример

```sh
site=https://example.com/textpattern/index.php
key=$(curl -s -d user=admin -d pass=… -d device=curl "$site?event=api&op=login" | jq -r .key)

curl -s -H "X-Reslex-Key: $key" "$site?event=api&op=tickets&view=waiting" | jq '.items[].subject'
curl -s -H "X-Reslex-Key: $key" -F file=@photo.jpg -F alt="Фасад" "$site?event=api&op=image_upload"
curl -s -H "X-Reslex-Key: $key" -X POST "$site?event=api&op=logout"
```

## API личного кабинета (участники)

С 0.4.4 у сайта есть второе JSON API — для приложения «Reslex кабинет».
Оно работает на публичной стороне от имени **участника** (зарегистрированного
читателя), а не сотрудника:

```
https://example.com/?reslex_support=app&op=<операция>
```

- Формат ответов и ошибок тот же, что выше; у ошибок проверки есть ещё
  `fields` — `{поле: текст}`. Время — ISO 8601 UTC, кроме `activity`
  (UNIX-время).
- Вход: `login` выдаёт `token` вида `selector:validator`. Его передают в
  заголовке `X-Reslex-Member`. Cookie кабинета API не принимает, CORS
  открыт. В базе хранится только SHA-256 токена (`txp_member_session`).
  Сеанс приложения живёт год, каждое обращение его продлевает. `logout`,
  смена пароля и удаление учётной записи завершают сеанс.
- Ограничения попыток те же, что на сайте: вход — 5 за 15 минут на адрес
  (30 на IP), регистрация — 5 в час на IP, письма — 5 в час, смена пароля —
  10 в час, заявки — 20 в час, ответы — 30 в час на участника (и 120 в час
  на IP). `terms_url` в `info` — только `http(s)://` или путь от корня сайта,
  иначе пустая строка. `privacy_url` — полный адрес политики
  конфиденциальности, `consent: true` — регистрация требует `privacy=1`
  (ошибка в `fields.privacy`).

### Без входа

| операция   | метод | параметры | ответ |
|------------|-------|-----------|-------|
| `info`     | GET   | —         | `app: "ReslexCMS"`, `member_api`, `name`, `url`, `version`, `registration`, `terms_url`, `privacy_url`, `consent`, `min_password`, `account_url` |
| `login`    | POST  | `email`, `password`, `device` | `token` и всё, что отдаёт `me` |
| `register` | POST  | `name`, `email`, `phone`, `password`, `password_confirm`, `agree` (если на сайте заданы условия), `privacy` (согласие на обработку персональных данных, если `consent`), `device` | `outcome` (`verify` — ждём подтверждения e-mail, `pending` — одобрения, `active` — сразу `token` и `me`), `message` |
| `reset`    | POST  | `email`   | `message` (ссылка на смену пароля уходит письмом, пароль задаётся на сайте) |
| `resend`   | POST  | `email`   | `message` (повторное письмо подтверждения) |

Ошибки входа: `member_login_failed`, `…_unverified`, `…_pending`,
`…_blocked` — в `message` текст для участника.

### Участник

| операция       | метод | параметры | ответ |
|----------------|-------|-----------|-------|
| `me`           | GET   | —         | `member` (`id`, `name`, `email`, `email_new`, `phone`, `notify`, `created`), `site`, `counts{open, answered}`, `tickets{departments[], statuses[]}`, `attach{enabled, max_size, max_files, types[]}`, `chat{enabled, online}`, `wiki{enabled}` |
| `profile`      | POST  | `name`, `email`, `phone`, `notify`, `current_password` (нужен при смене e-mail) | `message` и `me` |
| `password`     | POST  | `current_password`, `password`, `password_confirm` | `message` |
| `delete`       | POST  | `confirm=1`, `current_password` | `message` (заявки и чаты обезличиваются или удаляются — настройка `privacy_delete_history`) |
| `logout`       | POST  | —         | `{ok}` |
| `activity`     | GET   | `t`, `c`  | `cursor{t, c}`, `counts{answered}`, `items[]`: `type` (`ticket_reply`, `chat_message`), `id`, `ref` (номер заявки или ID чата), `number`, `subject`, `name`, `text`, `time` |
| `tickets`      | GET   | `status` (`open`, `closed`, `all`) | `items[]`: `number`, `subject`, `status`, `status_label`, `answered`, `closed`, `department`, `created`, `updated` |
| `ticket`       | GET   | `number`  | `ticket` с `messages[]`: `id`, `from` (`member`, `staff`, `system`), `name`, `text`, `time`, `files[]` (`id`, `name`, `size`, `image`, `w`, `h`, `url`, `download`) |
| `ticket_new`   | POST (multipart) | `subject`, `message`, `dept_id`, `attachments[]` | `message`, `ticket` |
| `ticket_reply` | POST (multipart) | `number`, `message`, `attachments[]` | `message` (ответ в закрытую заявку открывает её снова) |
| `ticket_close` | POST  | `number`  | `message` |
| `chat`         | GET   | `chat`, `since` | `enabled`, `allowed`, `online`, `chat` (`id`, `status`, `closed`, `messages[]`: `id`, `from` — `visitor`, `staff`, `system`, `name`, `text`, `time`) или `null` |
| `chat_send`    | POST  | `message` | как `chat`; начинает чат, если его нет |
| `chat_close`   | POST  | —         | `message` и как `chat` |
| `wiki`         | GET   | `q` (поиск, от 2 символов) | `items[]`: `id`, `parent`, `slug`, `title`, `depth`, `modified`; при поиске — `slug`, `title`, `excerpt` |
| `wiki_page`    | GET   | `slug`    | `page`: `slug`, `title`, `modified`, `html`, `toc[]`, `parents[]`, `children[]`, `prev`, `next`, `url` |

- `activity` устроена как у API сотрудников: первый запрос без курсора
  отдаёт только курсор. Приходят только ответы сотрудников в заявках
  участника (без внутренних заметок) и сообщения сотрудников в его чатах.
- Видны только свои заявки. Вложения — по правилам сайта (`attach`); в `url` и
  `download` уже есть ключ доступа, поэтому файл открывается без заголовка
  (например, в `<img>` или во внешнем браузере).
- `wiki` и `wiki_page` отвечают 404, если wiki выключена. В `html` ссылки
  между страницами имеют вид `#/wiki/<адрес>`, остальные — абсолютные;
  приложение всё равно пропускает HTML через свой санитайзер.

```sh
site=https://example.com/
tok=$(curl -s -d email=me@example.com -d password=… -d device=curl "$site?reslex_support=app&op=login" | jq -r .token)
curl -s -H "X-Reslex-Member: $tok" "$site?reslex_support=app&op=tickets&status=open" | jq '.items[].subject'
curl -s -H "X-Reslex-Member: $tok" -F subject=Вопрос -F message=Текст -F 'attachments[]=@photo.jpg' "$site?reslex_support=app&op=ticket_new"
```
