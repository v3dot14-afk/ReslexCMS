# ReslexCMS API для приложений (версия 1)

JSON API, через которое работает Android-приложение ReslexCMS (`mobile/`).
Им же могут пользоваться свои скрипты и интеграции. API появилось в
ReslexCMS 0.3.0. Протокол XML-RPC (`rpc/`) остаётся без изменений.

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
  | 429    | слишком много попыток входа                                    |
  | 503    | служба поддержки не установлена                                |

- POST принимает `application/x-www-form-urlencoded` или
  `multipart/form-data` (для файлов).
- Время отдаётся в ISO 8601 UTC (`2026-12-09T09:32:00Z`). Исключение —
  `activity`, где `time` — UNIX-время в секундах.
- CORS открыт (`Access-Control-Allow-Origin: *`): ключ передаётся в
  заголовке, а не в cookie, поэтому чужие сайты им воспользоваться не
  могут. На `OPTIONS` сервер отвечает 204.
- Списки постраничные: параметры `page` (с 1) и `limit` (не больше 100),
  в ответе `total`, `page`, `items`. Поиск — параметр `q`.

## Вход и ключи доступа

```
POST op=login   user=<логин>  pass=<пароль>  device=<название устройства>
```

Ответ:

```json
{"ok": true, "key": "3f1c…e9.8a…", "user": {"name": "admin", "realname": "…", "email": "…", "privs": 1, "role": "Издатель"},
 "site": {"name": "…", "url": "https://example.com/", "version": "0.3.0", "api": 1}, "caps": {…}}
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
`{"ok": true, "app": "ReslexCMS", "version": "0.3.0", "api": 1, "site": "…", "url": "…"}`.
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
| `chat`             | онлайн-чат                                | 1–3         |
| `tickets`          | заявки                                    | 1–3         |
| `members`          | участники (подтверждение)                 | 1–2         |

Роли: 1 — издатель, 2 — управляющий, 3 — редактор, 4 — штатный автор,
5 — внештатный автор, 6 — дизайнер.

## Операции

### Профиль и события

| операция          | метод | параметры        | ответ |
|-------------------|-------|------------------|-------|
| `me`              | GET   | —                | `user`, `site`, `caps`, `counts`, `away`, `device`, `upload{chunk, image, file, panorama}` (байты) |
| `activity`        | GET   | `t`, `c`, `m`    | `cursor{t,c,m}`, `counts`, `items[]` |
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
| `images`          | GET   | `q`, `page`, `limit` | `items[]`: `id`, `name`, `w`, `h`, `category`, `caption`, `alt`, `author`, `date`, `url`, `thumb`, `tag` |
| `image_upload`    | POST  | `file`, `caption`, `alt`, `category` | `message`, `image` |
| `files`           | GET   | `q`, `page`, `limit` | `items[]`: `id`, `filename`, `title`, `category`, `description`, `downloads`, `status`, `size`, `author`, `date`, `url`, `tag` |
| `file_upload`     | POST  | `file`, `title`, `description`, `category` | `message`, `file` (если имя занято — 409) |
| `panoramas`       | GET   | `q`, `page`, `limit` | `items[]`: `id`, `name`, `title`, `caption`, `category`, `w`, `h`, `size`, `status`, `label`, `author`, `date`, `url`, `thumb`, `tag` |
| `panorama_upload` | POST  | `file`, `title`, `caption`, `category`, `publish=1` | `message`, `panorama` |

`tag` — готовый тег для статьи: `<txp:image id="5" />`,
`<txp:file_download_link id="3">…</txp:file_download_link>`,
`<txp:panorama id="2" />`.

**Загрузка по частям.** Если файл больше, чем `me.upload.chunk` (около 80 %
от `post_max_size`, но не больше 4 МБ), его можно отправить частями:
несколько POST-запросов с тем же именем файла и заголовком
`Content-Range: bytes <начало>-<конец>/<размер>`. На промежуточные части
сервер отвечает `{"ok": true, "chunk": true, "received": <байт>}`, на
последнюю — как на обычную загрузку. Части отправляются по порядку. Если
часть потерялась, сервер вернёт 409, и загрузку нужно начать заново.
Ограничение на итоговый размер — `me.upload.image|file|panorama`.

### Онлайн-чат

| операция     | метод | параметры        | ответ |
|--------------|-------|------------------|-------|
| `chats`      | GET   | —                | `away`, `items[]`: `id`, `name`, `email`, `status`, `label`, `closed`, `unread`, `last`, `time` |
| `chat`       | GET   | `id`, `since`    | `chat{id, name, email, status, label, closed, ticket_id, page}`, `messages[]` |
| `chat_send`  | POST  | `id`, `message`  | `id` сообщения |
| `chat_close` | POST  | `id`, `ticket=1` | `message`, `ticket_id` (если чат сохранён заявкой) |
| `chat_away`  | POST  | `away=1\|0`      | `away` |

- Сообщение: `id`, `from` (`visitor`, `member`, `staff`, `system`), `name`,
  `text`, `html`, `internal`, `time`.
- `since` — последний полученный `id`: так отдаются только новые сообщения.
- Запрос `chat` помечает сообщения прочитанными; первый ответ сотрудника
  переводит чат из «Ожидает» в «Активен».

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

## Пример

```sh
site=https://example.com/textpattern/index.php
key=$(curl -s -d user=admin -d pass=… -d device=curl "$site?event=api&op=login" | jq -r .key)

curl -s -H "X-Reslex-Key: $key" "$site?event=api&op=tickets&view=waiting" | jq '.items[].subject'
curl -s -H "X-Reslex-Key: $key" -F file=@photo.jpg -F alt="Фасад" "$site?event=api&op=image_upload"
curl -s -H "X-Reslex-Key: $key" -X POST "$site?event=api&op=logout"
```
