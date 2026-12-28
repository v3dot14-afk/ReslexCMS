# Теги ReslexCMS / ReslexCMS tags

Справочник по всем тегам шаблонов `<txp:…>` ReslexCMS 0.7.5 (форк Textpattern 4.9.3) — всего 216,
включая собственные теги форка (страницы и облако ключевых слов, панорамы, Gaussian Splat, погода, геолокация изображений, участники, обращения, чат).
Описание каждого тега дано на русском и английском языках; атрибуты и значения по умолчанию взяты из
кода (`textpattern/publish/taghandlers.php`, `textpattern/vendors/Textpattern/Tag/Syntax/*.php`).

Reference of all `<txp:…>` template tags in ReslexCMS 0.7.5 (a Textpattern 4.9.3 fork): 216 tags,
including the fork's own tags (keyword pages and clouds, panoramas, Gaussian splats, weather, image geolocation, members, tickets, chat). Every tag is
described in Russian and English; attributes and defaults are taken from the source code.

**Обозначения / Legend**

- **ReslexCMS** — тег есть только в этом форке / the tag exists only in this fork.
- **устаревший / deprecated** — тег работает, но выдаёт предупреждение и будет удалён /
  works but triggers a notice and will be removed.
- *одиночный / single* — `<txp:tag />`; *парный / container* — `<txp:tag>…</txp:tag>`.
- Пустая ячейка «По умолчанию» — пустое значение (атрибут выключен) / an empty default cell means an
  empty value (attribute off).
- Помимо перечисленных атрибутов любой тег принимает [глобальные атрибуты](#global-attributes) /
  besides the listed attributes every tag accepts the [global attributes](#global-attributes).

## Содержание / Contents

- [Синтаксис / Syntax](#syntax)
- [Глобальные атрибуты / Global attributes](#global-attributes)
- [Страница и сайт / Page and site](#group-page) — [`page_title`](#txp-page-title), [`page_url`](#txp-page-url), [`css`](#txp-css), [`date`](#txp-date), [`output_form`](#txp-output-form), [`yield`](#txp-yield), [`if_yield`](#txp-if-yield), [`feed_link`](#txp-feed-link), [`link_feed_link`](#txp-link-feed-link), [`site_name`](#txp-site-name), [`site_slogan`](#txp-site-slogan), [`site_url`](#txp-site-url), [`link_to_home`](#txp-link-to-home), [`lang`](#txp-lang), [`breadcrumb`](#txp-breadcrumb), [`meta_keywords`](#txp-meta-keywords), [`meta_description`](#txp-meta-description), [`meta_author`](#txp-meta-author), [`rsd`](#txp-rsd), [`header`](#txp-header), [`email`](#txp-email), [`popup`](#txp-popup), [`category_list`](#txp-category-list), [`section_list`](#txp-section-list)
- [Статьи / Articles](#group-articles) — [`article`](#txp-article), [`article_custom`](#txp-article-custom), [`recent_articles`](#txp-recent-articles), [`related_articles`](#txp-related-articles), [`text`](#txp-text), [`article_id`](#txp-article-id), [`article_url_title`](#txp-article-url-title), [`if_article_id`](#txp-if-article-id), [`if_article_status`](#txp-if-article-status), [`posted`](#txp-posted), [`modified`](#txp-modified), [`expires`](#txp-expires), [`if_expires`](#txp-if-expires), [`if_expired`](#txp-if-expired), [`author`](#txp-author), [`author_email`](#txp-author-email), [`authors`](#txp-authors), [`if_author`](#txp-if-author), [`if_article_author`](#txp-if-article-author), [`body`](#txp-body), [`title`](#txp-title), [`excerpt`](#txp-excerpt), [`category1`](#txp-category1), [`category2`](#txp-category2), [`category`](#txp-category), [`section`](#txp-section), [`keywords`](#txp-keywords), [`if_keywords`](#txp-if-keywords), [`keyword`](#txp-keyword), [`if_keyword`](#txp-if-keyword), [`keyword_list`](#txp-keyword-list), [`if_description`](#txp-if-description), [`if_article_image`](#txp-if-article-image), [`article_image`](#txp-article-image), [`permlink`](#txp-permlink), [`custom_field`](#txp-custom-field), [`if_custom_field`](#txp-if-custom-field), [`link_to_next`](#txp-link-to-next), [`link_to_prev`](#txp-link-to-prev), [`next_title`](#txp-next-title), [`prev_title`](#txp-prev-title), [`newer`](#txp-newer), [`older`](#txp-older), [`pages`](#txp-pages), [`items_count`](#txp-items-count), [`if_items_count`](#txp-if-items-count)
- [Ссылки / Links](#group-links) — [`linklist`](#txp-linklist), [`link`](#txp-link), [`linkdesctitle`](#txp-linkdesctitle), [`link_name`](#txp-link-name), [`link_url`](#txp-link-url), [`link_author`](#txp-link-author), [`link_description`](#txp-link-description), [`link_category`](#txp-link-category), [`link_id`](#txp-link-id), [`link_date`](#txp-link-date), [`if_first_link`](#txp-if-first-link), [`if_last_link`](#txp-if-last-link)
- [Комментарии / Comments](#group-comments) — [`comments_invite`](#txp-comments-invite), [`comments_count`](#txp-comments-count), [`comments_help`](#txp-comments-help), [`comment_name_input`](#txp-comment-name-input), [`comment_email_input`](#txp-comment-email-input), [`comment_web_input`](#txp-comment-web-input), [`comment_message_input`](#txp-comment-message-input), [`comment_remember`](#txp-comment-remember), [`comment_preview`](#txp-comment-preview), [`comment_submit`](#txp-comment-submit), [`comments_form`](#txp-comments-form), [`comments_error`](#txp-comments-error), [`comments`](#txp-comments), [`comments_preview`](#txp-comments-preview), [`comment_permlink`](#txp-comment-permlink), [`comment_id`](#txp-comment-id), [`comment_name`](#txp-comment-name), [`comment_email`](#txp-comment-email), [`comment_web`](#txp-comment-web), [`comment_message`](#txp-comment-message), [`comment_anchor`](#txp-comment-anchor), [`comment_time`](#txp-comment-time), [`recent_comments`](#txp-recent-comments), [`if_comments`](#txp-if-comments), [`if_comments_preview`](#txp-if-comments-preview), [`if_comments_error`](#txp-if-comments-error), [`if_comments_allowed`](#txp-if-comments-allowed), [`if_comments_disallowed`](#txp-if-comments-disallowed)
- [Изображения / Images](#group-images) — [`image`](#txp-image), [`thumbnail`](#txp-thumbnail), [`image_index`](#txp-image-index), [`image_display`](#txp-image-display), [`images`](#txp-images), [`image_info`](#txp-image-info), [`image_url`](#txp-image-url), [`image_author`](#txp-image-author), [`image_date`](#txp-image-date), [`if_thumbnail`](#txp-if-thumbnail), [`if_image_geo`](#txp-if-image-geo), [`image_map`](#txp-image-map), [`if_first_image`](#txp-if-first-image), [`if_last_image`](#txp-if-last-image)
- [Панорамы (ReslexCMS) / Panoramas (ReslexCMS)](#group-panoramas) — [`panorama`](#txp-panorama), [`panorama_spot`](#txp-panorama-spot), [`panoramas`](#txp-panoramas), [`panorama_info`](#txp-panorama-info), [`panorama_thumbnail`](#txp-panorama-thumbnail), [`if_panorama_geo`](#txp-if-panorama-geo), [`panorama_map`](#txp-panorama-map), [`if_first_panorama`](#txp-if-first-panorama), [`if_last_panorama`](#txp-if-last-panorama)
- [Gaussian Splat и погода (ReslexCMS) / Gaussian splats and weather (ReslexCMS)](#group-splats) — [`splat`](#txp-splat), [`splats`](#txp-splats), [`splat_info`](#txp-splat-info), [`splat_poster`](#txp-splat-poster), [`if_splat`](#txp-if-splat), [`weather`](#txp-weather), [`if_weather`](#txp-if-weather)
- [Участники и поддержка (ReslexCMS) / Members and support (ReslexCMS)](#group-support) — [`member_account`](#txp-member-account), [`member_bar`](#txp-member-bar), [`support_messages`](#txp-support-messages), [`if_member`](#txp-if-member), [`if_support_online`](#txp-if-support-online), [`member_info`](#txp-member-info), [`wiki_url`](#txp-wiki-url), [`privacy_policy`](#txp-privacy-policy), [`privacy_url`](#txp-privacy-url), [`register_button`](#txp-register-button), [`login_button`](#txp-login-button), [`account_button`](#txp-account-button), [`ticket_button`](#txp-ticket-button), [`member_logout`](#txp-member-logout), [`member_register_form`](#txp-member-register-form), [`member_login_form`](#txp-member-login-form), [`member_reset_form`](#txp-member-reset-form), [`member_resend_form`](#txp-member-resend-form), [`member_profile_form`](#txp-member-profile-form), [`ticket_form`](#txp-ticket-form), [`ticket_list`](#txp-ticket-list), [`ticket_view`](#txp-ticket-view), [`ticket_lookup_form`](#txp-ticket-lookup-form), [`chat_button`](#txp-chat-button), [`chat_widget`](#txp-chat-widget)
- [Поиск / Search](#group-search) — [`search_input`](#txp-search-input), [`search_term`](#txp-search-term), [`search_result_title`](#txp-search-result-title), [`search_result_excerpt`](#txp-search-result-excerpt), [`search_result_url`](#txp-search-result-url), [`search_result_date`](#txp-search-result-date), [`search_result_count`](#txp-search-result-count), [`if_search`](#txp-if-search), [`if_search_results`](#txp-if-search-results)
- [Файлы / Files](#group-files) — [`file_download_list`](#txp-file-download-list), [`file_download`](#txp-file-download), [`file_download_info`](#txp-file-download-info), [`file_download_link`](#txp-file-download-link), [`file_download_size`](#txp-file-download-size), [`file_download_id`](#txp-file-download-id), [`file_download_name`](#txp-file-download-name), [`file_download_category`](#txp-file-download-category), [`file_download_author`](#txp-file-download-author), [`file_download_downloads`](#txp-file-download-downloads), [`file_download_description`](#txp-file-download-description), [`file_download_created`](#txp-file-download-created), [`file_download_modified`](#txp-file-download-modified), [`if_first_file`](#txp-if-first-file), [`if_last_file`](#txp-if-last-file)
- [Условные теги / Conditional tags](#group-cond) — [`if_individual_article`](#txp-if-individual-article), [`if_article_list`](#txp-if-article-list), [`if_excerpt`](#txp-if-excerpt), [`if_category`](#txp-if-category), [`if_article_category`](#txp-if-article-category), [`if_section`](#txp-if-section), [`if_article_section`](#txp-if-article-section), [`if_first_article`](#txp-if-first-article), [`if_last_article`](#txp-if-last-article), [`if_first_category`](#txp-if-first-category), [`if_last_category`](#txp-if-last-category), [`if_first_section`](#txp-if-first-section), [`if_last_section`](#txp-if-last-section), [`if_logged_in`](#txp-if-logged-in), [`password_protect`](#txp-password-protect), [`if_request`](#txp-if-request), [`if_status`](#txp-if-status), [`if_different`](#txp-if-different), [`if_variable`](#txp-if-variable)
- [Переменные и служебные теги / Variables and utility tags](#group-service) — [`variable`](#txp-variable), [`hide`](#txp-hide), [`php`](#txp-php), [`error_message`](#txp-error-message), [`error_status`](#txp-error-status), [`txp_die`](#txp-txp-die), [`die`](#txp-die), [`evaluate`](#txp-evaluate)
- [Удалённые теги / Removed tags](#removed)

<a id="syntax"></a>

## Синтаксис / Syntax

| Запись / Form | RU | EN |
|---|---|---|
| `<txp:tag attr="value" />` | Одиночный тег. | Single tag. |
| `<txp:tag>…</txp:tag>` | Парный тег: содержимое — шаблон элемента или условная ветка. | Container tag: the content is an item template or a conditional branch. |
| `<txp:if_… >…<txp:else />…</txp:if_…>` | Ветка «иначе» у условных тегов (и у тегов-списков, если список пуст). | The «else» branch of conditionals (and of list tags when the list is empty). |
| `attr="text ""quoted"""` | Двойные кавычки: значение — обычный текст, теги внутри **не** обрабатываются; `""` — кавычка внутри. | Double quotes: a literal value, tags inside are **not** parsed; `""` escapes a quote. |
| `attr='<txp:title /> — <txp:site_name />'` | Одинарные кавычки: теги внутри значения обрабатываются; `''` — апостроф внутри. | Single quotes: tags inside the value are parsed; `''` escapes an apostrophe. |
| `<a href="<txp:permlink />">` | В атрибутах HTML (не тега `txp:`) теги работают как обычно. | Inside HTML attributes (not `txp:` tag attributes) tags work as usual. |
| `<txp:pages total />` | Атрибут без значения равен `1`. | A valueless attribute equals `1`. |
| `<txp::card heading="News" />` | Короткая запись `<txp:output_form form="card" heading="News" />`. | Shortcut for `<txp:output_form form="card" heading="News" />`. |
| `<txp:if_section not name="">` | Глобальный `not` инвертирует условие. | The global `not` inverts a conditional. |

```html
<!-- page "default" -->
<!doctype html>
<html lang="<txp:lang />">
<head>
    <title><txp:page_title /></title>
    <txp:meta_description />
    <link rel="stylesheet" href="<txp:css />">
</head>
<body>
    <txp:member_bar />
    <txp:section_list wraptag="nav" break="" active_class="active" />
    <main>
        <txp:if_article_list>
            <txp:article limit="10" form="article_listing" />
            <txp:newer>← Newer</txp:newer> <txp:older>Older →</txp:older>
        <txp:else />
            <txp:article />
        </txp:if_article_list>
    </main>
    <txp:chat_button />
</body>
</html>
```

<a id="global-attributes"></a>

## Глобальные атрибуты / Global attributes

Работают с **любым** тегом (в том числе с теми, у которых нет своего `wraptag`): обрабатывается
вывод тега. / Work with **any** tag (even ones without their own `wraptag`): they post-process the tag output.

| Атрибут / Attribute | Описание | Description |
|---|---|---|
| `wraptag` | HTML-тег вокруг вывода, если он непустой. | HTML tag around non-empty output. |
| `class` | CSS-класс для `wraptag`. | CSS class for `wraptag`. |
| `html_id` | Атрибут `id` для `wraptag`. | `id` attribute for `wraptag`. |
| `label` | Подпись перед непустым выводом. | Label before non-empty output. |
| `labeltag` | HTML-тег для подписи. | HTML tag for the label. |
| `break` | Разделитель элементов (для списков и `breakby`). | Item separator (lists and `breakby`). |
| `breakby` | Разбить вывод на элементы: строка-разделитель, `,` (список), regex `/…/` или пусто — по символам. | Split the output into items: a separator, `,` (list), a regex `/…/`, or empty for characters. |
| `breakclass` | CSS-класс для тега `break`. | CSS class for the `break` tag. |
| `breakform` | Форма для каждого элемента (элемент — `<txp:yield item />`). | Form applied to each item (item is `<txp:yield item />`). |
| `wrapform` | Форма-обёртка (вывод — `<txp:yield />`). | Wrapper form (output is `<txp:yield />`). |
| `trim` | Обрезать пробелы (`1`), символы или regex у элементов. | Trim whitespace (`1`), characters or a regex from items. |
| `replace` | Замена для `trim`; без `trim` — оставить только элементы, содержащие строку/regex. | Replacement for `trim`; without `trim` — keep only items containing the string/regex. |
| `limit`, `offset` | Ограничить/сдвинуть элементы вывода. | Limit/offset the output items. |
| `sort` | Сортировка элементов вывода: `asc`, `desc`, `rand`, `nat`, `case`. | Sort output items: `asc`, `desc`, `rand`, `nat`, `case`. |
| `default` | Вывод, если результат пуст. | Output when the result is empty. |
| `escape` | Экранирование/преобразование через запятую: `html`, `url`, `url_title`, `js`, `json`, `db`, `quote`, `integer`, `number`, `float`, `spell`, `ordinal`, `tags` (убрать теги), `upper`, `lower`, `title`, `trim`, `ltrim`, `rtrim`, `tidy`, `untidy`, `textile`, или имя HTML-тега — удалить его. | Comma-separated escaping/transformations: `html`, `url`, `url_title`, `js`, `json`, `db`, `quote`, `integer`, `number`, `float`, `spell`, `ordinal`, `tags` (strip tags), `upper`, `lower`, `title`, `trim`, `ltrim`, `rtrim`, `tidy`, `untidy`, `textile`, or an HTML tag name to strip. |
| `not` | Инвертировать условный тег. | Invert a conditional tag. |
| `evaluate` | Вывести содержимое контейнера, только если перечисленные внутри теги непусты (`1` — любые). | Output the container only if the listed inner tags are non-empty (`1` — any). |
| `variable` | Сохранить вывод в переменную вместо вывода. | Store the output in a variable instead of printing it. |

```html
<txp:title wraptag="h1" class="entry-title" />
<txp:custom_field name="price" label="Price" labeltag="dt" wraptag="dd" default="—" />
<txp:keywords breakby="," trim break="li" wraptag="ul" class="tags" />
<txp:excerpt escape="tags, tidy" />
<txp:posted format="%Y" variable="year" />
<txp:if_section not name="">…</txp:if_section>
<txp:article_custom section="news" limit="3" break="li" wraptag="ul" label="News" labeltag="h2" />
```

<a id="group-page"></a>

## Страница и сайт / Page and site

<a id="txp-page-title"></a>

### `<txp:page_title />`

*одиночный / single*

**RU.** Заголовок страницы для `<title>`: название сайта и, в зависимости от контекста, заголовок статьи, раздела, категории, автора, поиска или номер страницы.

**EN.** Page title for `<title>`: the site name followed by the article, section, category, author, search or page number depending on context.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `separator` | `" \| "` | Разделитель между названием сайта и заголовком. | Separator between the site name and the title. |

```html
<title><txp:page_title separator=" — " /></title>
```

<a id="txp-page-url"></a>

### `<txp:page_url />`

*одиночный или парный / single or container*

**RU.** URL текущей страницы или его часть. С `type` выводит значение параметра запроса (`s`, `c`, `id`, `q`, `pg`, `author`, `month`, `context`, `request_uri`) или специальный путь: `admin_root`, `images_root`, `themes_root`, `theme_path`, `theme`. С `context` строит ссылку на текущую страницу, сохраняя только перечисленные параметры; их значения можно заменить одноимёнными атрибутами (`context="s" s="news"`).

**EN.** URL of the current page or part of it. With `type` it outputs a request parameter (`s`, `c`, `id`, `q`, `pg`, `author`, `month`, `context`, `request_uri`) or a special path: `admin_root`, `images_root`, `themes_root`, `theme_path`, `theme`. With `context` it builds a link to the current page keeping only the listed parameters; their values can be overridden by attributes of the same name (`context="s" s="news"`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `context` |  | Параметры текущего URL, которые нужно сохранить (через запятую) или `1` — все. | Current URL parameters to keep (comma-separated) or `1` for all. |
| `default` |  | Значение, если параметр пуст. | Value when the parameter is empty. |
| `escape` |  | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `lang` |  | Язык ссылки (многоязычные сайты). | Link language (multilingual sites). |
| `root` |  | Корень URL (`1` — корень сайта). | URL root (`1` — site root). |
| `type` |  | Что вывести (см. описание). | What to output (see description). |

```html
<link rel="canonical" href="<txp:page_url />">
<script src="<txp:page_url type="theme_path" />/js/main.js"></script>
<a href="<txp:page_url context="s, c" />">Reset filters</a>
Page <txp:page_url type="pg" />
```

<a id="txp-css"></a>

### `<txp:css />`

*одиночный / single*

**RU.** Ссылка на таблицу стилей текущей темы (`format="url"` — только URL, `format="link"` — готовый `<link>`).

**EN.** Link to a stylesheet of the current theme (`format="url"` — URL only, `format="link"` — a full `<link>` element).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `escape` |  | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `format` | `url` | `url` или `link`. | `url` or `link`. |
| `media` | `screen` | Атрибут `media`. | The `media` attribute. |
| `name` | стиль раздела / section style | Имя стиля; по умолчанию — стиль, назначенный разделу. | Stylesheet name; defaults to the one assigned to the section. |
| `rel` | `stylesheet` | Атрибут `rel` для `format="link"`. | The `rel` attribute for `format="link"`. |
| `theme` | тема раздела / section theme | Тема; по умолчанию — тема раздела. | Theme; defaults to the section theme. |
| `title` |  | Атрибут `title` для `format="link"`. | The `title` attribute for `format="link"`. |
| `version` |  | Добавить к URL параметр версии (сброс кэша). | Append a version parameter to the URL (cache busting). |

```html
<link rel="stylesheet" href="<txp:css name="default" />">
<txp:css name="print" format="link" media="print" />
```

<a id="txp-date"></a>

### `<txp:date />`

*одиночный / single*

**RU.** Форматированная дата: текущая или заданная в `time`. Используется и как основа для `posted`, `modified`, `expires`, `comment_time`, `link_date`, `file_download_created` и т. д.

**EN.** Formatted date: now or the one given in `time`. It is also the engine behind `posted`, `modified`, `expires`, `comment_time`, `link_date`, `file_download_created` etc.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `calendar` |  | Календарь ICU (`persian`, `buddhist` …). | ICU calendar (`persian`, `buddhist` …). |
| `format` |  | Формат `strftime` (`%d.%m.%Y`), а также `iso8601`, `w3cdtf`, `rfc822`, `since`; по умолчанию — из настроек. | `strftime` format (`%d.%m.%Y`) or `iso8601`, `w3cdtf`, `rfc822`, `since`; defaults to the preference. |
| `gmt` |  | Выводить время по Гринвичу (1). | Output GMT/UTC time (1). |
| `lang` |  | Язык (код, например `ru`). | Language code (e.g. `en`). |
| `time` | сейчас / now | Дата/время (метка или выражение `strtotime`); по умолчанию — сейчас. | Date/time (timestamp or `strtotime` expression); defaults to now. |
| `type` |  | Контекст (`article`, `comment`, `link`, `file`, `image`); вместе с `time` — имя поля. | Context (`article`, `comment`, `link`, `file`, `image`); with `time` naming the field. |

```html
&copy; <txp:date format="%Y" /> <txp:site_name />
<txp:date time="2027-01-01" format="%d.%m.%Y" />
```

<a id="txp-output-form"></a>

### `<txp:output_form />`

*одиночный или парный / single or container*

**RU.** Вставляет форму. Любые другие атрибуты передаются в форму и читаются там через `<txp:yield name="…" />`; содержимое парного тега — через `<txp:yield />`. Короткая запись: `<txp::имя_формы />`.

**EN.** Inserts a form. Any other attributes are passed to the form and read there with `<txp:yield name="…" />`; the container content — with `<txp:yield />`. Shortcut: `<txp::form_name />`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `form` |  | Имя формы (обязателен). | Form name (required). |
| `yield` |  | Какие атрибуты передать в форму как `<txp:yield name="…" />`. | Which attributes to pass to the form as `<txp:yield name="…" />`. |

```html
<txp:output_form form="card" heading="News" />
<txp::card heading="News">Card body</txp::card>

<!-- form "card" -->
<h2><txp:yield name="heading" default="Untitled" /></h2>
<div><txp:yield /></div>
```

<a id="txp-yield"></a>

### `<txp:yield />`

*одиночный / single*

**RU.** Внутри формы: содержимое парного `<txp:output_form>` (без `name`) или значение переданного атрибута (`name`).

**EN.** Inside a form: the container content of `<txp:output_form>` (no `name`) or the value of a passed attribute (`name`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя атрибута, переданного в форму. | Name of the attribute passed to the form. |
| `else` |  | Выводить ветку `<txp:else />` переданного содержимого. | Output the `<txp:else />` branch of the yielded content. |
| `default` |  | Значение, если результат пуст. | Value used when the result is empty. |
| `item` |  | Текущий элемент `breakby`/`breakform`. | Current `breakby`/`breakform` item. |

```html
<h2><txp:yield name="heading" default="Untitled" /></h2>
```

<a id="txp-if-yield"></a>

### `<txp:if_yield />`

*парный / container*

**RU.** Условие: передан ли в форму атрибут `name` (или содержимое) и совпадает ли его значение с `value`.

**EN.** Conditional: whether the attribute `name` (or the content) was passed to the form and matches `value`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `else` |  | Выводить ветку `<txp:else />` переданного содержимого. | Output the `<txp:else />` branch of the yielded content. |
| `item` |  | Проверять элемент `breakby`/`breakform`. | Test the `breakby`/`breakform` item. |
| `name` |  | Имя атрибута; пусто — содержимое парного тега. | Attribute name; empty — the container content. |
| `match` | `exact` | Способ сравнения: `exact`, `any`, `all`, `pattern` (regex), `begins`, `ends`, `contains`, `fuzzy`, `<`, `>` … | Comparison: `exact`, `any`, `all`, `pattern` (regex), `begins`, `ends`, `contains`, `fuzzy`, `<`, `>` … |
| `separator` |  | Разделитель, если значение — список. | Separator when the value is a list. |
| `value` |  | Ожидаемое значение. | Expected value. |

```html
<txp:if_yield name="heading">
    <h2><txp:yield name="heading" /></h2>
</txp:if_yield>
```

<a id="txp-feed-link"></a>

### `<txp:feed_link />`

*одиночный или парный / single or container*

**RU.** Ссылка на RSS/Atom-ленту статей (с учётом текущего раздела и категории). `format="link"` выводит `<link rel="alternate">` для `<head>`.

**EN.** Link to the RSS/Atom feed of articles (respecting the current section and category). `format="link"` outputs `<link rel="alternate">` for `<head>`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `category` | текущая / current | Категория (имя), можно несколько через запятую. | Category name(s), comma-separated. |
| `flavor` | `rss` | Формат ленты: `rss` или `atom`. | Feed flavour: `rss` or `atom`. |
| `format` | `a` | `a` — ссылка, `link` — элемент `<link>`. | `a` — anchor, `link` — `<link>` element. |
| `label` |  | Текст ссылки. | Link text. |
| `limit` |  | Число статей в ленте. | Number of articles in the feed. |
| `section` | текущий / current | Раздел (имя), можно несколько через запятую. | Section name(s), comma-separated. |
| `title` | gTxt `rss_feed_title` | Атрибут `title`. | The `title` attribute. |

```html
<txp:feed_link flavor="atom" format="link" />
<txp:feed_link section="news" label="RSS" />
```

<a id="txp-link-feed-link"></a>

### `<txp:link_feed_link />`

*одиночный / single*

**RU.** Ссылка на RSS/Atom-ленту ссылок (раздел «Ссылки»).

**EN.** Link to the RSS/Atom feed of links.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `category` | текущая / current | Категория (имя), можно несколько через запятую. | Category name(s), comma-separated. |
| `flavor` | `rss` | Формат ленты: `rss` или `atom`. | Feed flavour: `rss` or `atom`. |
| `format` | `a` | `a` — ссылка, `link` — элемент `<link>`. | `a` — anchor, `link` — `<link>` element. |
| `label` |  | Текст ссылки. | Link text. |
| `title` | gTxt `rss_feed_title` | Атрибут `title`. | The `title` attribute. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `class` | `link_feed_link` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<txp:link_feed_link flavor="rss" label="Links feed" />
```

<a id="txp-site-name"></a>

### `<txp:site_name />`

*одиночный / single*

**RU.** Название сайта (настройка «Название сайта»).

**EN.** Site name (preference).

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<a href="<txp:site_url />"><txp:site_name /></a>
```

<a id="txp-site-slogan"></a>

### `<txp:site_slogan />`

*одиночный / single*

**RU.** Слоган сайта.

**EN.** Site slogan.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<p class="tagline"><txp:site_slogan /></p>
```

<a id="txp-site-url"></a>

### `<txp:site_url />`

*одиночный / single*

**RU.** Адрес сайта со слешем на конце; `type="admin"` — адрес админки.

**EN.** Site URL with a trailing slash; `type="admin"` — the admin URL.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `type` |  | `admin` — URL админки. | `admin` — admin URL. |

```html
<img src="<txp:site_url />images/logo.svg" alt="">
```

<a id="txp-link-to-home"></a>

### `<txp:link_to_home />`

*одиночный или парный / single or container*

**RU.** Ссылка на главную страницу (`rel="home"`); одиночный тег выводит только URL.

**EN.** Link to the home page (`rel="home"`); the single tag outputs the URL only.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<txp:link_to_home class="logo"><txp:site_name /></txp:link_to_home>
```

<a id="txp-lang"></a>

### `<txp:lang />`

*одиночный / single*

**RU.** Код языка сайта (для `<html lang>`).

**EN.** Site language code (for `<html lang>`).

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<html lang="<txp:lang />">
```

<a id="txp-breadcrumb"></a>

### `<txp:breadcrumb />`

*одиночный / single*

**RU.** Навигационная цепочка: главная › раздел › родительские категории › категория.

**EN.** Breadcrumb trail: home › section › parent categories › category.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `type` | текущий контекст / current context | Тип категорий (`article`, `image`, `file`, `link`, `panorama`). | Category type. |
| `category` | текущая / current | Категория; по умолчанию — текущая. | Category; defaults to the current one. |
| `section` | текущий / current | Раздел; по умолчанию — текущий. | Section; defaults to the current one. |
| `wraptag` | `p` | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `separator` | `&#160;&#187;&#160;` | Разделитель значений. | Value separator. |
| `limit` |  | Ограничить число звеньев. | Limit the number of crumbs. |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `link` | `1` | Делать звенья ссылками. | Make crumbs links. |
| `label` | название сайта / site name | Текст первого звена (главная). | Text of the first (home) link. |
| `title` |  | Показывать названия вместо имён. | Show titles instead of names. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `linkclass` |  | CSS-класс ссылок. | CSS class of the links. |

```html
<txp:breadcrumb separator=" / " title="1" label="Home" />
```

<a id="txp-meta-keywords"></a>

### `<txp:meta_keywords />`

*одиночный / single*

**RU.** Мета-тег `keywords` из ключевых слов статьи (или раздела/категории).

**EN.** The `keywords` meta tag from the article (or section/category) keywords.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `format` | `meta` | `meta` — тег `<meta>`, пусто — только значение. | `meta` — `<meta>` element, empty — raw value. |
| `separator` |  | Разделитель ключевых слов. | Keyword separator. |

```html
<txp:meta_keywords />
```

<a id="txp-meta-description"></a>

### `<txp:meta_description />`

*одиночный / single*

**RU.** Мета-тег `description` из описания статьи, раздела или категории.

**EN.** The `description` meta tag from the article, section or category description.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `format` | `meta` | `meta` — тег `<meta>`, пусто — только значение. | `meta` — `<meta>` element, empty — raw value. |
| `type` |  | Откуда брать: `article`, `section`, `category`; по умолчанию — по контексту. | Source: `article`, `section`, `category`; by context by default. |

```html
<txp:meta_description />
```

<a id="txp-meta-author"></a>

### `<txp:meta_author />`

*одиночный / single*

**RU.** Мета-тег `author` (автор статьи).

**EN.** The `author` meta tag (article author).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `format` | `meta` | `meta` — тег `<meta>`, пусто — только значение. | `meta` — `<meta>` element, empty — raw value. |
| `title` | `0` | Настоящее имя вместо логина. | Real name instead of the login. |

```html
<txp:meta_author title="1" />
```

<a id="txp-rsd"></a>

### `<txp:rsd />` — устаревший / deprecated

*одиночный / single*

**RU.** Ссылка Really Simple Discovery для XML-RPC. **Устаревший.**

**EN.** Really Simple Discovery link for XML-RPC. **Deprecated.**

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:rsd />
```

<a id="txp-header"></a>

### `<txp:header />`

*одиночный / single*

**RU.** Отправить HTTP-заголовок.

**EN.** Send an HTTP header.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` | `Content-Type` | Имя заголовка. | Header name. |
| `replace` | `1` | Заменить заголовок, если он уже отправлен (1). | Replace a header already set (1). |
| `value` | `text/html; charset=utf-8` | Значение (или строка `Имя: значение`). | Value (or a `Name: value` line). |

```html
<txp:header name="Content-Type" value="application/json; charset=utf-8" />
<txp:header value="X-Robots-Tag: noindex" />
```

<a id="txp-email"></a>

### `<txp:email />`

*одиночный или парный / single or container*

**RU.** Ссылка `mailto:` с защитой адреса от спам-ботов (кодирование в HTML-сущности).

**EN.** A `mailto:` link with the address obfuscated (HTML entities) against spam bots.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `email` |  | Адрес (обязателен). | Address (required). |
| `linktext` | gTxt `contact` | Текст ссылки. | Link text. |
| `title` |  | Атрибут `title` или показывать название вместо имени (1). | The `title` attribute, or show the title instead of the name (1). |

```html
<txp:email email="info@example.com" linktext="Write to us" />
```

<a id="txp-popup"></a>

### `<txp:popup />`

*одиночный / single*

**RU.** Выпадающий список (`<select>`) категорий или разделов с переходом при выборе.

**EN.** Drop-down (`<select>`) of categories or sections that navigates on change.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `label` | gTxt `browse` | Подпись (текст) перед выводом или на кнопке/ссылке. | Label text (before the output or on the button/link). |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `section` |  | Раздел для ссылок на категории. | Section for category links. |
| `target` |  | Атрибут `target` формы. | The form `target` attribute. |
| `this_section` | `0` | Ссылка в пределах текущего раздела (1). | Link within the current section (1). |
| `type` | `category` | `category` или `section`. | `category` or `section`. |

```html
<txp:popup type="section" label="Go to" />
```

<a id="txp-category-list"></a>

### `<txp:category_list />`

*одиночный или парный / single or container*

**RU.** Список категорий (ссылки). Парный тег/`form` — своя разметка элемента с `<txp:category />`.

**EN.** List of categories (links). Container/`form` for custom item markup with `<txp:category />`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `active_class` |  | CSS-класс для активного (текущего) пункта. | CSS class for the active (current) item. |
| `break` | `br` | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `categories` |  | Явный список категорий (порядок сохраняется). | Explicit list of categories (order kept). |
| `children` | `1` | Глубина вложенных категорий (1 — все, 0 — нет). | Child depth (1 — all, 0 — none). |
| `class` | `category_list` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `exclude` |  | Исключить элементы (ID или имена через запятую). | Exclude items (IDs or names, comma-separated). |
| `form` |  | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |
| `label` |  | Подпись (текст) перед выводом или на кнопке/ссылке. | Label text (before the output or on the button/link). |
| `labeltag` |  | HTML-тег для подписи. | HTML tag for the label. |
| `limit` |  | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `link` | `1` | Делать ссылки. | Make links. |
| `offset` |  | Пропустить N первых элементов. | Skip the first N items. |
| `parent` |  | Родительская категория. | Parent category. |
| `section` |  | Раздел ссылок. | Section for links. |
| `sort` | `name asc` (без `categories`) | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `this_section` | `0` | Ссылка в пределах текущего раздела (1). | Link within the current section (1). |
| `type` | `article` | Тип: `article`, `image`, `file`, `link`, `panorama`. | Type: `article`, `image`, `file`, `link`, `panorama`. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |

```html
<txp:category_list parent="news" wraptag="ul" break="li" active_class="active" />
<txp:category_list type="image" break=", "><txp:category title="1" link="1" /></txp:category_list>
```

<a id="txp-section-list"></a>

### `<txp:section_list />`

*одиночный или парный / single or container*

**RU.** Список разделов (ссылки).

**EN.** List of sections (links).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `active_class` |  | CSS-класс для активного (текущего) пункта. | CSS class for the active (current) item. |
| `break` | `br` | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `class` | `section_list` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `default_title` | название сайта / site name | Название раздела `default` (главной). | Title of the `default` (home) section. |
| `exclude` |  | Исключить элементы (ID или имена через запятую). | Exclude items (IDs or names, comma-separated). |
| `filter` |  | Только разделы с включённым свойством (`on_frontpage`, `in_rss`, `searchable`). | Only sections with the given flag set (`on_frontpage`, `in_rss`, `searchable`). |
| `form` |  | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |
| `include_default` |  | Включить раздел `default` (главную). | Include the `default` (home) section. |
| `sections` |  | Явный список разделов (порядок сохраняется). | Explicit list of sections (order kept). |
| `sort` |  | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `offset` |  | Пропустить N первых элементов. | Skip the first N items. |
| `limit` |  | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |

```html
<txp:section_list wraptag="nav" break="" include_default="1" default_title="Home" active_class="active" />
```

<a id="group-articles"></a>

## Статьи / Articles

<a id="txp-article"></a>

### `<txp:article />`

*одиночный или парный / single or container*

**RU.** Основной вывод статей с учётом URL: на странице статьи — эта статья, в списке — статьи текущего раздела/категории/автора/месяца/поиска с постраничной навигацией. Поля статьи (`<txp:custom_field>`) можно использовать как фильтры: `colour="blue"`.

**EN.** Main article output driven by the URL: on an article page — that article; on list pages — articles of the current section/category/author/month/search, paginated. Article fields can be used as filters: `colour="blue"`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `form` | `default` | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `listform` |  | Форма для списка статей (если отличается от `form`). | Form for article lists (if different from `form`). |
| `searchform` |  | Форма для результатов поиска. | Form for search results. |
| `limit` | `10` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `pageby` | = limit | Элементов на страницу для `<txp:newer>`, `<txp:older>`, `<txp:pages>`; по умолчанию = `limit`. | Items per page for `<txp:newer>`, `<txp:older>`, `<txp:pages>`; defaults to `limit`. |
| `pgonly` | `0` | Только посчитать страницы, ничего не выводить (для навигации до списка). | Only compute pagination, output nothing. |
| `sort` | `Posted desc` | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `section` | текущий / current | Раздел (имя), можно несколько через запятую. | Section name(s), comma-separated. |
| `category` | текущая / current | Категория (имя), можно несколько через запятую. | Category name(s), comma-separated. |
| `author` | текущий / current | Логин(ы) автора через запятую. | Author login name(s), comma-separated. |
| `month` | из URL / from URL | Месяц: `ГГГГ-ММ` (или `ГГГГ`, `ГГГГ-ММ-ДД`). | Month: `YYYY-MM` (or `YYYY`, `YYYY-MM-DD`). |
| `id` |  | Конкретные статьи по ID. | Specific articles by ID. |
| `exclude` |  | Исключить по ID или исключить фильтр по атрибуту (`exclude="category"`). | Exclude by ID or ignore a filter (`exclude="category"`). |
| `keywords` |  | Только статьи с одним из этих ключевых слов (через запятую, без учёта регистра). | Only articles with one of these keywords (comma-separated, case-insensitive). |
| `time` | `past` | Время: `past`, `future`, `any` или дата/выражение `strtotime`. | Time: `past`, `future`, `any` or a date/`strtotime` expression. |
| `status` | `live` | Статус: `live`, `sticky`, `pending`, `draft`, `hidden` или их номера. | Status: `live`, `sticky`, `pending`, `draft`, `hidden` or numbers. |
| `expired` | настройка / preference | Показывать статьи с истёкшим сроком. | Include expired articles. |
| `frontpage` | `1` на главной / on home | Только разделы, отмеченные «На главной». | Only sections flagged «On front page». |
| `match` | `Category, keywords` | С какими полями сравнивается фильтр `category` (`Category`, `Category1`, `Category2`) и какие поля статьи берутся из параметров URL. С 0.7.5 по умолчанию учитывается `?keywords=…` — так список статей служит страницей ключевого слова. | Which fields the `category` filter matches (`Category`, `Category1`, `Category2`) and which article fields are taken from URL parameters. Since 0.7.5 `?keywords=…` is used by default, so an article list works as a keyword page. |
| `depth` | `0` | Глубина вложенных категорий для фильтра (0 — только указанная). | Depth of child categories in the filter (0 — exact only). |
| `excerpted` |  | Только статьи с отрывком (`y`). | Only articles with an excerpt (`y`). |
| `image` |  | ID изображения или `1` — только статьи с изображением. | Image ID or `1` for articles with an image. |
| `fields` |  | Поля для группировки (вывод уникальных значений). | Fields to group by (distinct values). |
| `searchall` | `1` при поиске / on search | Искать во всех разделах (с флагом «Искать»). | Search all searchable sections. |
| `searchsticky` | `0` | Учитывать «прилепленные» статьи в поиске. | Include sticky articles in search. |
| `allowoverride` | `1` | Разрешить статье переопределять форму (поле «Форма статьи»). | Allow the article to override the form. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `break` |  | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `label` |  | Подпись (текст) перед выводом или на кнопке/ссылке. | Label text (before the output or on the button/link). |
| `labeltag` |  | HTML-тег для подписи. | HTML tag for the label. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<txp:article limit="5" listform="article_listing" form="default" />

<txp:article limit="10" wraptag="ul" break="li">
    <a href="<txp:permlink />"><txp:title /></a>
</txp:article>
```

<a id="txp-article-custom"></a>

### `<txp:article_custom />`

*одиночный или парный / single or container*

**RU.** Произвольная выборка статей без учёта URL (нет постраничной навигации по умолчанию, нет авто-фильтра по разделу/категории). Поддерживает фильтры по полям статьи.

**EN.** Arbitrary article query independent of the URL (no automatic section/category filter). Supports filters by article fields.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `form` | `default` | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `limit` | `10` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `pageby` | = limit | Элементов на страницу для `<txp:newer>`, `<txp:older>`, `<txp:pages>`; по умолчанию = `limit`. | Items per page for `<txp:newer>`, `<txp:older>`, `<txp:pages>`; defaults to `limit`. |
| `sort` | `Posted desc` | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `section` |  | Раздел (имя), можно несколько через запятую. | Section name(s), comma-separated. |
| `category` |  | Категория (имя), можно несколько через запятую. | Category name(s), comma-separated. |
| `author` |  | Логин(ы) автора через запятую. | Author login name(s), comma-separated. |
| `month` |  | Месяц: `ГГГГ-ММ` (или `ГГГГ`, `ГГГГ-ММ-ДД`). | Month: `YYYY-MM` (or `YYYY`, `YYYY-MM-DD`). |
| `id` |  | Конкретные статьи по ID. | Specific articles by ID. |
| `exclude` |  | Исключить по ID или исключить фильтр по атрибуту (`exclude="category"`). | Exclude by ID or ignore a filter (`exclude="category"`). |
| `keywords` |  | Только статьи с одним из этих ключевых слов (через запятую, без учёта регистра). | Only articles with one of these keywords (comma-separated, case-insensitive). |
| `time` | `past` | Время: `past`, `future`, `any` или дата/выражение `strtotime`. | Time: `past`, `future`, `any` or a date/`strtotime` expression. |
| `status` | `live` | Статус: `live`, `sticky`, `pending`, `draft`, `hidden` или их номера. | Status: `live`, `sticky`, `pending`, `draft`, `hidden` or numbers. |
| `expired` | настройка / preference | Показывать статьи с истёкшим сроком. | Include expired articles. |
| `frontpage` |  | Только разделы, отмеченные «На главной». | Only sections flagged «On front page». |
| `match` | `Category` | С какими полями сравнивается фильтр `category` (`Category`, `Category1`, `Category2`) и какие поля статьи берутся из параметров URL; `match="keywords"` — ключевые слова из `?keywords=…`. | Which fields the `category` filter matches (`Category`, `Category1`, `Category2`) and which article fields are taken from URL parameters; `match="keywords"` takes keywords from `?keywords=…`. |
| `depth` | `0` | Глубина вложенных категорий для фильтра (0 — только указанная). | Depth of child categories in the filter (0 — exact only). |
| `excerpted` |  | Только статьи с отрывком (`y`). | Only articles with an excerpt (`y`). |
| `image` |  | ID изображения или `1` — только статьи с изображением. | Image ID or `1` for articles with an image. |
| `fields` |  | Поля для группировки (вывод уникальных значений). | Fields to group by (distinct values). |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `break` |  | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `label` |  | Подпись (текст) перед выводом или на кнопке/ссылке. | Label text (before the output or on the button/link). |
| `labeltag` |  | HTML-тег для подписи. | HTML tag for the label. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `pgonly` | `0` | Только посчитать страницы, ничего не выводить (для навигации до списка). | Only compute pagination, output nothing. |

```html
<txp:article_custom section="news" category="events" limit="3" sort="Posted desc" wraptag="ul" break="li">
    <a href="<txp:permlink />"><txp:title /></a> <txp:posted format="%d.%m.%Y" />
</txp:article_custom>
<txp:article_custom colour="blue" sort="price desc" form="product" />
```

<a id="txp-recent-articles"></a>

### `<txp:recent_articles />`

*одиночный или парный / single or container*

**RU.** Список последних статей (ссылки).

**EN.** List of recent articles (links).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `break` | `br` | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `category` |  | Категория (имя), можно несколько через запятую. | Category name(s), comma-separated. |
| `class` | `recent_articles` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `form` |  | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `label` | gTxt `recent_articles` | Подпись (текст) перед выводом или на кнопке/ссылке. | Label text (before the output or on the button/link). |
| `labeltag` |  | HTML-тег для подписи. | HTML tag for the label. |
| `limit` | `10` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `section` |  | Раздел (имя), можно несколько через запятую. | Section name(s), comma-separated. |
| `sort` | `Posted desc` | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `no_widow` |  | Не оставлять последнее слово одно на строке. | Prevent a widowed last word. |

```html
<txp:recent_articles section="news" limit="5" wraptag="ul" break="li" label="Latest" labeltag="h3" />
```

<a id="txp-related-articles"></a>

### `<txp:related_articles />`

*одиночный или парный / single or container*

**RU.** Статьи, связанные с текущей (по умолчанию — по категориям).

**EN.** Articles related to the current one (by category by default).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `break` | `br` | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `class` | `related_articles` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `form` |  | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `label` | gTxt `related_articles` | Подпись (текст) перед выводом или на кнопке/ссылке. | Label text (before the output or on the button/link). |
| `labeltag` |  | HTML-тег для подписи. | HTML tag for the label. |
| `limit` | `10` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `match` | `Category` | Поля совпадения: `Category`, `Category1`, `Category2`, `Author`, `Keywords`, поля статьи. | Match fields: `Category`, `Category1`, `Category2`, `Author`, `Keywords`, article fields. |
| `no_widow` |  | Не оставлять последнее слово одно на строке. | Prevent a widowed last word. |
| `section` |  | Раздел (имя), можно несколько через запятую. | Section name(s), comma-separated. |
| `sort` | `Posted desc` | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |

```html
<txp:related_articles limit="5" match="Category1,Category2" wraptag="ul" break="li" />
```

<a id="txp-text"></a>

### `<txp:text />`

*одиночный / single*

**RU.** Строка из языкового файла (перевод интерфейса сайта). Прочие атрибуты подставляются в `{плейсхолдеры}`.

**EN.** A string from the language file. Other attributes fill `{placeholders}`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `item` |  | Ключ строки. | String key. |
| `escape` |  | Пусто — без экранирования HTML. | Empty — no HTML escaping. |

```html
<txp:text item="read_more" />
```

<a id="txp-article-id"></a>

### `<txp:article_id />`

*одиночный / single*

**RU.** ID текущей статьи.

**EN.** Current article ID.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<article id="post-<txp:article_id />">
```

<a id="txp-article-url-title"></a>

### `<txp:article_url_title />`

*одиночный / single*

**RU.** URL-заголовок (slug) текущей статьи.

**EN.** URL title (slug) of the current article.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<body class="page-<txp:article_url_title />">
```

<a id="txp-if-article-id"></a>

### `<txp:if_article_id />`

*парный / container*

**RU.** Условие: текущая статья (или статья страницы) имеет указанный ID.

**EN.** Conditional: the current article has the given ID.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id` | ID статьи страницы / page article ID | ID (можно несколько через запятую). | ID(s), comma-separated. |

```html
<txp:if_article_id id="12">Featured!</txp:if_article_id>
```

<a id="txp-if-article-status"></a>

### `<txp:if_article_status />`

*парный / container*

**RU.** Условие: статус текущей статьи.

**EN.** Conditional: the current article status.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `status` | `live` | `live`, `sticky` или номера (4, 5). | `live`, `sticky` or numbers (4, 5). |

```html
<txp:if_article_status status="sticky"><span class="pin">📌</span></txp:if_article_status>
```

<a id="txp-posted"></a>

### `<txp:posted />`

*одиночный / single*

**RU.** Дата публикации статьи (атрибуты как у `<txp:date>`).

**EN.** Article publish date (attributes as `<txp:date>`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `calendar` |  | Календарь ICU (`persian`, `buddhist` …). | ICU calendar (`persian`, `buddhist` …). |
| `format` |  | Формат `strftime` или `iso8601`, `w3cdtf`, `rfc822`, `since`; по умолчанию — из настроек. | `strftime` format or `iso8601`, `w3cdtf`, `rfc822`, `since`; defaults to the preference. |
| `gmt` |  | Выводить время по Гринвичу (1). | Output GMT/UTC time (1). |
| `lang` |  | Язык (код, например `ru`). | Language code (e.g. `en`). |
| `time` | `posted` | Поле даты (предустановлено для этого тега). | Date field (preset for this tag). |
| `type` | `article` | Контекст (предустановлен для этого тега). | Context (preset for this tag). |

```html
<time datetime="<txp:posted format="iso8601" />"><txp:posted format="%d %B %Y" /></time>
```

<a id="txp-modified"></a>

### `<txp:modified />`

*одиночный / single*

**RU.** Дата последнего изменения статьи.

**EN.** Article last-modified date.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `calendar` |  | Календарь ICU (`persian`, `buddhist` …). | ICU calendar (`persian`, `buddhist` …). |
| `format` |  | Формат `strftime` или `iso8601`, `w3cdtf`, `rfc822`, `since`; по умолчанию — из настроек. | `strftime` format or `iso8601`, `w3cdtf`, `rfc822`, `since`; defaults to the preference. |
| `gmt` |  | Выводить время по Гринвичу (1). | Output GMT/UTC time (1). |
| `lang` |  | Язык (код, например `ru`). | Language code (e.g. `en`). |
| `time` | `modified` | Поле даты (предустановлено для этого тега). | Date field (preset for this tag). |
| `type` | `article` | Контекст (предустановлен для этого тега). | Context (preset for this tag). |

```html
Updated: <txp:modified format="%d.%m.%Y" />
```

<a id="txp-expires"></a>

### `<txp:expires />`

*одиночный / single*

**RU.** Дата истечения статьи.

**EN.** Article expiry date.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `calendar` |  | Календарь ICU (`persian`, `buddhist` …). | ICU calendar (`persian`, `buddhist` …). |
| `format` |  | Формат `strftime` или `iso8601`, `w3cdtf`, `rfc822`, `since`; по умолчанию — из настроек. | `strftime` format or `iso8601`, `w3cdtf`, `rfc822`, `since`; defaults to the preference. |
| `gmt` |  | Выводить время по Гринвичу (1). | Output GMT/UTC time (1). |
| `lang` |  | Язык (код, например `ru`). | Language code (e.g. `en`). |
| `time` | `expires` | Поле даты (предустановлено для этого тега). | Date field (preset for this tag). |
| `type` | `article` | Контекст (предустановлен для этого тега). | Context (preset for this tag). |

```html
<txp:if_expires>Until <txp:expires format="%d.%m.%Y" /></txp:if_expires>
```

<a id="txp-if-expires"></a>

### `<txp:if_expires />`

*парный / container*

**RU.** Условие: у статьи задана дата истечения.

**EN.** Conditional: the article has an expiry date.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_expires>Offer ends <txp:expires /></txp:if_expires>
```

<a id="txp-if-expired"></a>

### `<txp:if_expired />`

*парный / container*

**RU.** Условие: дата (по умолчанию — истечения статьи) уже прошла.

**EN.** Conditional: the date (expiry by default) has passed.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `date` | `expires` | Какую дату проверять: `expires`, `posted`, `modified` или произвольная дата. | Which date to test: `expires`, `posted`, `modified` or any date. |
| `time` |  | С каким моментом сравнивать; по умолчанию — сейчас. | Moment to compare with; now by default. |

```html
<txp:if_expired>This offer has ended.<txp:else />Order now!</txp:if_expired>
```

<a id="txp-author"></a>

### `<txp:author />`

*одиночный / single*

**RU.** Автор статьи (или текущий автор в `<txp:authors>`/на странице автора).

**EN.** Article author (or the current author in `<txp:authors>`/author page).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `link` | `0` | Ссылка на список статей автора. | Link to the author article list. |
| `title` | `1` | Настоящее имя (1) или логин (0). | Real name (1) or login (0). |
| `section` |  | Раздел для ссылки. | Section for the link. |
| `this_section` | `0` | Ссылка в пределах текущего раздела (1). | Link within the current section (1). |
| `format` |  | `link` или `url` (только URL). | `link` or `url` (URL only). |

```html
<txp:author link="1" title="1" />
```

<a id="txp-author-email"></a>

### `<txp:author_email />`

*одиночный / single*

**RU.** E-mail автора статьи.

**EN.** Article author e-mail.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `link` |  | Ссылка `mailto:` (с защитой). | Obfuscated `mailto:` link. |

```html
<txp:author_email link="1" />
```

<a id="txp-authors"></a>

### `<txp:authors />`

*одиночный или парный / single or container*

**RU.** Список авторов (пользователей админки).

**EN.** List of authors (admin users).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `form` |  | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `group` |  | Группа(ы): `publisher`, `managing_editor`, `copy_editor`, `staff_writer`, `freelancer`, `designer` или номера. | Group(s) or privilege numbers. |
| `limit` |  | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `name` |  | Логины. | Login names. |
| `offset` |  | Пропустить N первых элементов. | Skip the first N items. |
| `sort` | `name ASC` | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |

```html
<txp:authors group="publisher,managing_editor" wraptag="ul" break="li">
    <txp:author link="1" />
</txp:authors>
```

<a id="txp-if-author"></a>

### `<txp:if_author />`

*парный / container*

**RU.** Условие: страница автора / текущий автор входит в `name`.

**EN.** Conditional: author page / current author is in `name`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `type` | `article` | Контекст: `article`, `image`, `file`, `link`. | Context: `article`, `image`, `file`, `link`. |
| `name` |  | Логин(ы) автора через запятую. | Author login(s), comma-separated. |

```html
<txp:if_author name="admin">Editor’s pick</txp:if_author>
```

<a id="txp-if-article-author"></a>

### `<txp:if_article_author />`

*парный / container*

**RU.** Условие: автор текущей статьи входит в `name`.

**EN.** Conditional: the current article author is in `name`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Логин(ы) автора через запятую. | Author login(s), comma-separated. |

```html
<txp:if_article_author name="writer">by our staff</txp:if_article_author>
```

<a id="txp-body"></a>

### `<txp:body />`

*одиночный / single*

**RU.** Текст статьи (обработанный). `id` — тело другой статьи.

**EN.** Article body (processed). `id` — body of another article.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id` | текущая / current | ID (можно несколько через запятую). | ID(s), comma-separated. |

```html
<div class="entry"><txp:body /></div>
```

<a id="txp-title"></a>

### `<txp:title />`

*одиночный / single*

**RU.** Заголовок статьи.

**EN.** Article title.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `escape` |  | Пусто — вывести как есть (с HTML). | Empty — raw (with HTML). |
| `no_widow` |  | Не оставлять последнее слово одно на строке. | Prevent a widowed last word. |

```html
<h1><txp:title no_widow="1" /></h1>
```

<a id="txp-excerpt"></a>

### `<txp:excerpt />`

*одиночный / single*

**RU.** Отрывок (excerpt) статьи.

**EN.** Article excerpt.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id` | текущая / current | ID (можно несколько через запятую). | ID(s), comma-separated. |

```html
<txp:if_excerpt><div class="lead"><txp:excerpt /></div></txp:if_excerpt>
```

<a id="txp-category1"></a>

### `<txp:category1 />`

*одиночный или парный / single or container*

**RU.** Первая категория статьи (атрибуты как у `<txp:category>`).

**EN.** Article category 1 (attributes as `<txp:category>`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `title` | `0` | Атрибут `title` или показывать название вместо имени (1). | The `title` attribute, or show the title instead of the name (1). |
| `link` | `0` | Вывести как ссылку (1/0). | Output as a link (1/0). |
| `section` |  | Раздел (имя), можно несколько через запятую. | Section name(s), comma-separated. |
| `this_section` | `0` | Ссылка в пределах текущего раздела (1). | Link within the current section (1). |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |

```html
<txp:category1 title="1" link="1" />
```

<a id="txp-category2"></a>

### `<txp:category2 />`

*одиночный или парный / single or container*

**RU.** Вторая категория статьи.

**EN.** Article category 2.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `title` | `0` | Атрибут `title` или показывать название вместо имени (1). | The `title` attribute, or show the title instead of the name (1). |
| `link` | `0` | Вывести как ссылку (1/0). | Output as a link (1/0). |
| `section` |  | Раздел (имя), можно несколько через запятую. | Section name(s), comma-separated. |
| `this_section` | `0` | Ссылка в пределах текущего раздела (1). | Link within the current section (1). |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |

```html
<txp:category2 title="1" link="1" />
```

<a id="txp-category"></a>

### `<txp:category />`

*одиночный или парный / single or container*

**RU.** Категория: текущая (страница, `<txp:category_list>`) или по `name`; парный тег — ссылка с содержимым.

**EN.** Category: the current one (page, `<txp:category_list>`) or by `name`; container — a link around the content.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `link` | `1` в парном / in container | Вывести как ссылку (1/0). | Output as a link (1/0). |
| `name` |  | Имя категории; `1` — категория страницы. | Category name; `1` — page category. |
| `parent` | `0` | Вывести родителя заданного уровня. | Output the parent at that level. |
| `section` |  | Раздел (имя), можно несколько через запятую. | Section name(s), comma-separated. |
| `this_section` | `0` | Ссылка в пределах текущего раздела (1). | Link within the current section (1). |
| `title` | `0` | Название вместо имени. | Title instead of name. |
| `type` | `article` | Тип категории. | Category type. |
| `url` | `0` | Вывести только URL. | Output the URL only. |
| `rel` |  | Атрибут `rel`. | The `rel` attribute. |
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |

```html
<h1><txp:category title="1" /></h1>
<txp:category name="travel" title="1" link="1" />
```

<a id="txp-section"></a>

### `<txp:section />`

*одиночный или парный / single or container*

**RU.** Раздел: текущий (статьи, страницы, `<txp:section_list>`) или по `name`.

**EN.** Section: the current one (article, page, `<txp:section_list>`) or by `name`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `link` | `0` | Вывести как ссылку (1/0). | Output as a link (1/0). |
| `name` |  | Имя раздела. | Section name. |
| `title` | `0` | Название вместо имени. | Title instead of name. |
| `url` | `0` | Только URL. | URL only. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |

```html
<txp:section title="1" link="1" />
```

<a id="txp-keywords"></a>

### `<txp:keywords />`

*одиночный или парный / single or container*

**RU.** Ключевые слова (теги) статьи. Без атрибутов списка выводятся текстом через запятую. С `link`, `break`, `wraptag`, `form` или содержимым каждое слово — отдельный элемент; `link="1"` делает ссылки на страницу ключевого слова (`?keywords=…` в разделе статьи или в `section`). Внутри парного тега и формы текущее слово выводит `<txp:keyword />`. С 0.7.5 ключевые слова при сохранении нормализуются: лишние пробелы убираются, повторы (без учёта регистра) отбрасываются.

**EN.** Article keywords (tags). Without list attributes they are printed as comma-separated text. With `link`, `break`, `wraptag`, `form` or contents each keyword is an item; `link="1"` links to the keyword page (`?keywords=…` in the article's section or in `section`). Inside the container or the form `<txp:keyword />` prints the current keyword. Since 0.7.5 keywords are normalised on save: extra spaces are removed, repeats (case-insensitive) are dropped.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `link` | `0` | Ссылки на страницу ключевого слова (`rel="tag"`). | Links to the keyword page (`rel="tag"`). |
| `section` |  | Раздел страницы ключевого слова; пусто — раздел статьи, `default` — главная. | Section of the keyword page; empty — the article's section, `default` — the front page. |
| `count` | `0` | Добавить число опубликованных статей (`<span class="count">`). | Append the number of published articles (`<span class="count">`). |
| `form` |  | Форма для каждого слова (внутри — `<txp:keyword />`). | Form for each keyword (with `<txp:keyword />` inside). |
| `active_class` | `active` | Класс ссылки на ключевое слово текущей страницы. | Class of the link to the keyword of the current page. |
| `break` | `, ` | Разделитель элементов (в режиме списка). | Item separator (in list mode). |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `class` |  | CSS-класс обёртки. | CSS class of the wrapper. |

```html
Tags: <txp:keywords />
<txp:keywords link="1" break="li" wraptag="ul" class="tags" />
<txp:keywords break=" "><a class="chip" href="<txp:keyword type="url" />">#<txp:keyword /></a></txp:keywords>
```

<a id="txp-if-keywords"></a>

### `<txp:if_keywords />`

*парный / container*

**RU.** Условие: у статьи есть ключевые слова (или одно из `keywords`, без учёта регистра).

**EN.** Conditional: the article has keywords (or one of `keywords`, case-insensitive).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `keywords` |  | Ключевые слова через запятую. | Keywords, comma-separated. |

```html
<txp:if_keywords keywords="sale">On sale</txp:if_keywords>
```

<a id="txp-keyword"></a>

### `<txp:keyword />` — ReslexCMS

*одиночный / single*

**RU.** Текущее ключевое слово внутри `<txp:keywords>` или `<txp:keyword_list>`; вне их — слово(а) страницы ключевого слова (`?keywords=…`) в написании, принятом в статьях.

**EN.** The current keyword inside `<txp:keywords>` or `<txp:keyword_list>`; elsewhere — the keyword(s) of the keyword page (`?keywords=…`) spelt as in the articles.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `type` | `name` | Что вывести: `name`, `url` (адрес страницы слова), `count` (число опубликованных статей), `weight` (уровень в облаке). | What to print: `name`, `url` (keyword page address), `count` (published articles), `weight` (cloud level). |
| `link` | `0` | Для `type="name"` — ссылкой на страницу слова. | For `type="name"` — as a link to the keyword page. |
| `section` |  | Раздел страницы ключевого слова (переопределяет раздел списка). | Section of the keyword page (overrides the list's one). |
| `active_class` | `active` | Класс ссылки на слово текущей страницы. | Class of the link to the current page's keyword. |

```html
<txp:if_keyword><h1>Тег «<txp:keyword />»</h1></txp:if_keyword>
```

<a id="txp-if-keyword"></a>

### `<txp:if_keyword />` — ReslexCMS

*парный / container*

**RU.** Внутри списка ключевых слов — текущее слово открыто на странице (или входит в `name`); вне списка — страница является страницей ключевого слова (одного из `name`).

**EN.** Inside a keyword list — the current keyword is the one of the page (or is in `name`); elsewhere — the page is a keyword page (for one of `name`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Ключевые слова через запятую (без учёта регистра). | Keywords, comma-separated (case-insensitive). |

```html
<txp:if_keyword><meta name="robots" content="noindex, follow"></txp:if_keyword>
```

<a id="txp-keyword-list"></a>

### `<txp:keyword_list />` — ReslexCMS

*одиночный или парный / single or container*

**RU.** Ключевые слова опубликованных статей с числом статей — список или облако. `limit` берёт самые частые слова, `sort` затем задаёт порядок вывода. В режиме облака ссылки получают `data-weight="1…levels"` (логарифмическая шкала) для оформления в CSS. Без `link_section` ссылки ведут в раздел из `section` (если он один) или в текущий раздел.

**EN.** Keywords of published articles with article counts — a list or a cloud. `limit` takes the most used keywords, `sort` then orders the output. In cloud mode the links get `data-weight="1…levels"` (logarithmic scale) for CSS styling. Without `link_section` links go to the `section` (if only one) or to the current section.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `section` |  | Только статьи этих разделов (через запятую). | Only articles from these sections (comma-separated). |
| `category` |  | Только статьи этих категорий (`Category1` или `Category2`). | Only articles in these categories (`Category1` or `Category2`). |
| `author` |  | Только статьи этих авторов (логины). | Only articles by these authors (logins). |
| `exclude` |  | Не выводить эти ключевые слова. | Keywords to leave out. |
| `min` | `1` | Минимальное число статей со словом. | Minimum number of articles with the keyword. |
| `limit` | `0` | Сколько самых частых слов вывести (0 — все). | How many of the most used keywords (0 — all). |
| `sort` | `count` | Порядок: `count` (частые первыми), `count asc`, `name`, `name desc`, `rand`. | Order: `count` (most used first), `count asc`, `name`, `name desc`, `rand`. |
| `levels` | `5` | Число уровней веса для облака; 0 — без `data-weight`. | Number of cloud weight levels; 0 — no `data-weight`. |
| `link` | `1` | Ссылки на страницу ключевого слова. | Links to the keyword page. |
| `link_section` |  | Раздел страницы ключевого слова. | Section of the keyword page. |
| `count` | `0` | Добавить число статей (`<span class="count">`). | Append the article count (`<span class="count">`). |
| `form` |  | Форма для каждого слова (внутри — `<txp:keyword />`). | Form for each keyword (with `<txp:keyword />` inside). |
| `active_class` | `active` | Класс ссылки на слово текущей страницы. | Class of the link to the current page's keyword. |
| `break` | пробел / space | Разделитель элементов. | Item separator. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `class` |  | CSS-класс обёртки. | CSS class of the wrapper. |

```html
<txp:keyword_list section="articles" limit="30" sort="name" wraptag="div" class="cloud" />
<txp:keyword_list min="2" count="1" link_section="articles" break="li" wraptag="ul" />
```

```css
.cloud a[data-weight="5"] { font-size: 1.6em; } .cloud a.active { font-weight: bold; }
```

<a id="txp-if-description"></a>

### `<txp:if_description />`

*парный / container*

**RU.** Условие: есть мета-описание (статьи/раздела/категории).

**EN.** Conditional: a meta description exists.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `type` |  | `article`, `section`, `category`. | `article`, `section`, `category`. |

```html
<txp:if_description><txp:meta_description /></txp:if_description>
```

<a id="txp-if-article-image"></a>

### `<txp:if_article_image />`

*парный / container*

**RU.** Условие: у статьи есть изображение статьи.

**EN.** Conditional: the article has an article image.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_article_image><txp:article_image thumbnail="1" /></txp:if_article_image>
```

<a id="txp-article-image"></a>

### `<txp:article_image />`

*одиночный / single*

**RU.** Изображение(я) статьи (поле «Изображение статьи»: ID через запятую или URL).

**EN.** Article image(s) (the «Article image» field: comma-separated IDs or URL).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `range` | `1` | Какие из нескольких изображений: `1`, `2-3`, `-1` (все). | Which images: `1`, `2-3`, `-1` (all). |
| `title` |  | Атрибут `title` или показывать название вместо имени (1). | The `title` attribute, or show the title instead of the name (1). |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `crop` |  | Обрезка при масштабировании (для сервисов изображений). | Crop mode when resizing (image services). |
| `quality` |  | Качество (для сервисов изображений). | Quality (image services). |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |
| `width` | `0` | Ширина. | Width. |
| `height` | `0` | Высота. | Height. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `break` |  | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `loading` |  | Атрибут `loading` (`lazy`, `eager`). | The `loading` attribute (`lazy`, `eager`). |
| `thumbnail` |  | Использовать миниатюру (1). | Use the thumbnail (1). |
| `type` |  | Только для `custom_field`-контекста. | Custom-field context only. |

```html
<txp:article_image thumbnail="1" class="cover" loading="lazy" />
```

<a id="txp-permlink"></a>

### `<txp:permlink />`

*одиночный или парный / single or container*

**RU.** Постоянная ссылка на статью; одиночный тег — только URL.

**EN.** Article permalink; the single tag outputs the URL only.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `context` |  | Какие параметры текущего URL сохранять в ссылке. | Which current URL parameters to keep in the link. |
| `form` |  | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `id` |  | ID другой статьи. | Another article ID. |
| `style` |  | Атрибут `style`. | The `style` attribute. |
| `title` |  | Атрибут `title`. | The `title` attribute. |

```html
<a href="<txp:permlink />"><txp:title /></a>
<txp:permlink id="12">About us</txp:permlink>
```

<a id="txp-custom-field"></a>

### `<txp:custom_field />`

*одиночный / single*

**RU.** Значение поля (Meta Store) текущей статьи, изображения, файла, ссылки или панорамы.

**EN.** Value of a field (Meta Store) of the current article, image, file, link or panorama.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя поля (обязателен). | Field name (required). |
| `type` | `article` | Контекст: `article`, `image`, `file`, `link`, `panorama`. | Context: `article`, `image`, `file`, `link`, `panorama`. |
| `escape` |  | По умолчанию: текстовые поля с фильтром — без экранирования, остальные — `html`. | Default: textfilter fields raw, others `html`. |

```html
Price: <txp:custom_field name="price" escape="number" />
<txp:images><txp:custom_field name="photographer" type="image" /></txp:images>
```

<a id="txp-if-custom-field"></a>

### `<txp:if_custom_field />`

*парный / container*

**RU.** Условие: поле заполнено (или равно `value`).

**EN.** Conditional: the field is set (or equals `value`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя поля. | Field name. |
| `type` | `article` | Контекст: `article`, `image`, `file`, `link`, `panorama`. | Context: `article`, `image`, `file`, `link`, `panorama`. |
| `value` |  | Значение для сравнения; без него — проверка на непустоту. | Value to compare with; without it — non-empty test. |
| `match` |  | Способ сравнения: `exact`, `any`, `all`, `pattern` (regex), `begins`, `ends`, `contains`, `fuzzy`, `<`, `>` … | Comparison: `exact`, `any`, `all`, `pattern` (regex), `begins`, `ends`, `contains`, `fuzzy`, `<`, `>` … |
| `separator` |  | Разделитель, если значение — список. | Separator when the value is a list. |

```html
<txp:if_custom_field name="price">
    <p><txp:custom_field name="price" /> ₽</p>
<txp:else />
    <p>Price on request</p>
</txp:if_custom_field>
```

<a id="txp-link-to-next"></a>

### `<txp:link_to_next />`

*одиночный или парный / single or container*

**RU.** Ссылка на следующую статью раздела; одиночный тег — URL.

**EN.** Link to the next article in the section; single — URL.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `context` | `1` | Какие параметры текущего URL сохранять в ссылке. | Which current URL parameters to keep in the link. |
| `form` |  | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `link` | `1` | Вывести как ссылку (1/0). | Output as a link (1/0). |
| `showalways` | `0` | Выводить даже если ссылка недоступна. | Output even when there is nothing to link to. |

```html
<txp:link_to_next showalways="1"><txp:next_title /> →</txp:link_to_next>
```

<a id="txp-link-to-prev"></a>

### `<txp:link_to_prev />`

*одиночный или парный / single or container*

**RU.** Ссылка на предыдущую статью.

**EN.** Link to the previous article.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `context` | `1` | Какие параметры текущего URL сохранять в ссылке. | Which current URL parameters to keep in the link. |
| `form` |  | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `link` | `1` | Вывести как ссылку (1/0). | Output as a link (1/0). |
| `showalways` | `0` | Выводить даже если ссылка недоступна. | Output even when there is nothing to link to. |

```html
<txp:link_to_prev>← <txp:prev_title /></txp:link_to_prev>
```

<a id="txp-next-title"></a>

### `<txp:next_title />`

*одиночный / single*

**RU.** Заголовок следующей статьи.

**EN.** Next article title.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:next_title />
```

<a id="txp-prev-title"></a>

### `<txp:prev_title />`

*одиночный / single*

**RU.** Заголовок предыдущей статьи.

**EN.** Previous article title.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:prev_title />
```

<a id="txp-newer"></a>

### `<txp:newer />`

*одиночный или парный / single or container*

**RU.** Ссылка на страницу с более новыми статьями (постраничная навигация списка). Одиночный тег — только URL; `total` — число более новых страниц.

**EN.** Link to the page with newer articles (list pagination). The single tag outputs the URL only; `total` — the number of newer pages.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `total` |  | Без значения — вывести число страниц; `N` или `N/pageby` — задать его вручную. | Valueless — output the page count; `N` or `N/pageby` — set it manually. |
| `shift` |  | `1` — все страницы, число — диапазон вокруг текущей, список (`1,-1`) — конкретные. | `1` — all pages, a number — range around current, a list (`1,-1`) — specific pages. |
| `showalways` |  | Выводить даже если ссылка недоступна. | Output even when there is nothing to link to. |
| `link` | кроме текущей / all but current | Делать ссылки (по умолчанию — все, кроме текущей). | Make links (by default all but the current one). |
| `title` |  | Атрибут `title` ссылок. | The `title` attribute of the links. |
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `rel` |  | `1` — автоматически `rel="next"`/`rel="prev"`. | `1` — automatic `rel="next"`/`rel="prev"`. |
| `limit` | `0` | Максимум ссылок. | Maximum number of links. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `break` |  | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |
| `pg` | `pg` | Имя параметра URL для номера страницы (для своих списков). | URL parameter name for the page number (custom lists). |

```html
<txp:newer>← Newer</txp:newer> <txp:older>Older →</txp:older>
```

<a id="txp-older"></a>

### `<txp:older />`

*одиночный или парный / single or container*

**RU.** Ссылка на страницу с более старыми статьями.

**EN.** Link to the page with older articles.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `total` |  | Без значения — вывести число страниц; `N` или `N/pageby` — задать его вручную. | Valueless — output the page count; `N` or `N/pageby` — set it manually. |
| `shift` |  | `1` — все страницы, число — диапазон вокруг текущей, список (`1,-1`) — конкретные. | `1` — all pages, a number — range around current, a list (`1,-1`) — specific pages. |
| `showalways` |  | Выводить даже если ссылка недоступна. | Output even when there is nothing to link to. |
| `link` | кроме текущей / all but current | Делать ссылки (по умолчанию — все, кроме текущей). | Make links (by default all but the current one). |
| `title` |  | Атрибут `title` ссылок. | The `title` attribute of the links. |
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `rel` |  | `1` — автоматически `rel="next"`/`rel="prev"`. | `1` — automatic `rel="next"`/`rel="prev"`. |
| `limit` | `0` | Максимум ссылок. | Maximum number of links. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `break` |  | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |
| `pg` | `pg` | Имя параметра URL для номера страницы (для своих списков). | URL parameter name for the page number (custom lists). |

```html
<txp:older rel="next">Older posts</txp:older>
```

<a id="txp-pages"></a>

### `<txp:pages />`

*одиночный или парный / single or container*

**RU.** Постраничная навигация списка (с 4.9). Без атрибутов — номер текущей страницы; `total` — число страниц; `shift` — ссылки на все страницы, `shift="2"` — на две до и после текущей (текущая без ссылки). В парном теге доступны `<txp:yield item="page" />` и `<txp:yield item="url" />`.

**EN.** List pagination (since 4.9). Without attributes — the current page number; `total` — number of pages; `shift` — links to all pages, `shift="2"` — two before and after the current one (current is not linked). In the container use `<txp:yield item="page" />` and `<txp:yield item="url" />`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `total` |  | Без значения — вывести число страниц; `N` или `N/pageby` — задать его вручную. | Valueless — output the page count; `N` or `N/pageby` — set it manually. |
| `shift` |  | `1` — все страницы, число — диапазон вокруг текущей, список (`1,-1`) — конкретные. | `1` — all pages, a number — range around current, a list (`1,-1`) — specific pages. |
| `showalways` |  | Выводить даже если ссылка недоступна. | Output even when there is nothing to link to. |
| `link` | кроме текущей / all but current | Делать ссылки (по умолчанию — все, кроме текущей). | Make links (by default all but the current one). |
| `title` |  | Атрибут `title` ссылок. | The `title` attribute of the links. |
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `rel` |  | `1` — автоматически `rel="next"`/`rel="prev"`. | `1` — automatic `rel="next"`/`rel="prev"`. |
| `limit` | `0` | Максимум ссылок. | Maximum number of links. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `break` |  | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |
| `pg` | `pg` | Имя параметра URL для номера страницы (для своих списков). | URL parameter name for the page number (custom lists). |

```html
Page <txp:pages /> of <txp:pages total />
<txp:pages shift="2" wraptag="nav" break=" " class="pager" />
<txp:pages shift break="li" wraptag="ul">
    <a href="<txp:yield item="url" />"><txp:yield item="page" /></a>
</txp:pages>
```

<a id="txp-items-count"></a>

### `<txp:items_count />`

*одиночный / single*

**RU.** Количество найденных статей (или страниц при `pageby`).

**EN.** Number of found articles (or pages with `pageby`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `text` |  | Текст после числа; по умолчанию — «статей найдено». | Text after the number; «articles found» by default. |
| `pageby` | `1` | Делитель (`1` — статьи; число или `1` при пагинации — страницы). | Divisor (pages). |

```html
<txp:items_count text="results" />
```

<a id="txp-if-items-count"></a>

### `<txp:if_items_count />`

*парный / container*

**RU.** Условие: количество статей списка в диапазоне `min`…`max`.

**EN.** Conditional: the list item count is between `min` and `max`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `min` | `1` | Минимальное число. | Minimum count. |
| `max` | `0` | Максимальное число (0 — без ограничения). | Maximum count (0 — no limit). |
| `pageby` | `1` | Считать страницы вместо статей (`1` или число на страницу). | Count pages instead of articles. |

```html
<txp:if_items_count min="2"><txp:pages /></txp:if_items_count>
```

<a id="group-links"></a>

## Ссылки / Links

<a id="txp-linklist"></a>

### `<txp:linklist />`

*одиночный или парный / single or container*

**RU.** Список ссылок (раздел «Ссылки»). Внутри — `<txp:link />`, `<txp:link_url />` и др.

**EN.** List of links (the «Links» panel). Use `<txp:link />`, `<txp:link_url />` etc. inside.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `break` |  | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `category` |  | Категория (имя), можно несколько через запятую. | Category name(s), comma-separated. |
| `author` |  | Логин(ы) автора через запятую. | Author login name(s), comma-separated. |
| `realname` |  | Настоящее имя автора (через запятую). | Author real name(s), comma-separated. |
| `exclude` |  | Исключить элементы (ID или имена через запятую). | Exclude items (IDs or names, comma-separated). |
| `auto_detect` | `category, author` | Какие параметры URL учитывать автоматически (`category`, `author` …); пусто — не учитывать. | Which URL parameters to pick up automatically (`category`, `author` …); empty to disable. |
| `class` | `linklist` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `form` | `plainlinks` | Форма элемента (по умолчанию `plainlinks`, если тег одиночный). | Item form (`plainlinks` for the single tag). |
| `id` |  | ID (можно несколько через запятую). | ID(s), comma-separated. |
| `pageby` |  | Элементов на страницу для `<txp:newer>`, `<txp:older>`, `<txp:pages>`; по умолчанию = `limit`. | Items per page for `<txp:newer>`, `<txp:older>`, `<txp:pages>`; defaults to `limit`. |
| `limit` | `0` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `month` |  | Месяц: `ГГГГ-ММ` (или `ГГГГ`, `ГГГГ-ММ-ДД`). | Month: `YYYY-MM` (or `YYYY`, `YYYY-MM-DD`). |
| `time` |  | Время: `past`, `future`, `any` или дата/выражение `strtotime`. | Time: `past`, `future`, `any` or a date/`strtotime` expression. |
| `sort` | `linksort asc` | Сортировка (`linksort`, `date`, `linkname`, `category`, `rand()`). | Sort (`linksort`, `date`, `linkname`, `category`, `rand()`). |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |

```html
<txp:linklist category="friends" wraptag="ul" break="li" sort="linksort asc">
    <txp:link /> — <txp:link_description />
</txp:linklist>
```

<a id="txp-link"></a>

### `<txp:link />`

*одиночный или парный / single or container*

**RU.** Ссылка из списка ссылок: `<a href>` с названием (текущая в `<txp:linklist>` или по `id`/`name`).

**EN.** A link from the links list: `<a href>` with its name (current in `<txp:linklist>` or by `id`/`name`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `rel` |  | Атрибут `rel`. | The `rel` attribute. |
| `id` |  | ID ссылки; по умолчанию — текущий элемент. | Link ID; defaults to the current item. |
| `name` |  | Имя ссылки; по умолчанию — текущий элемент. | Link name; defaults to the current item. |
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |

```html
<txp:link id="3" rel="nofollow" />
```

<a id="txp-linkdesctitle"></a>

### `<txp:linkdesctitle />`

*одиночный / single*

**RU.** Как `<txp:link />`, но с описанием в атрибуте `title`.

**EN.** Like `<txp:link />` with the description as `title`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `rel` |  | Атрибут `rel`. | The `rel` attribute. |
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |

```html
<txp:linkdesctitle rel="external" />
```

<a id="txp-link-name"></a>

### `<txp:link_name />`

*одиночный / single*

**RU.** Название ссылки.

**EN.** Link name.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `escape` |  | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |

```html
<txp:link_name />
```

<a id="txp-link-url"></a>

### `<txp:link_url />`

*одиночный / single*

**RU.** URL ссылки.

**EN.** Link URL.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<a href="<txp:link_url />"><txp:link_name /></a>
```

<a id="txp-link-author"></a>

### `<txp:link_author />`

*одиночный / single*

**RU.** Автор ссылки.

**EN.** Link author.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `link` | `0` | Ссылка на список автора. | Link to the author list. |
| `title` | `1` | Настоящее имя (1). | Real name (1). |
| `section` |  | Раздел (имя), можно несколько через запятую. | Section name(s), comma-separated. |
| `this_section` |  | Ссылка в пределах текущего раздела (1). | Link within the current section (1). |

```html
<txp:link_author link="1" />
```

<a id="txp-link-description"></a>

### `<txp:link_description />`

*одиночный / single*

**RU.** Описание ссылки.

**EN.** Link description.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `escape` |  | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |

```html
<p><txp:link_description /></p>
```

<a id="txp-link-category"></a>

### `<txp:link_category />`

*одиночный / single*

**RU.** Категория ссылки.

**EN.** Link category.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `title` | `0` | Название вместо имени. | Title instead of name. |

```html
<txp:link_category title="1" />
```

<a id="txp-link-id"></a>

### `<txp:link_id />`

*одиночный / single*

**RU.** ID ссылки.

**EN.** Link ID.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<li id="link-<txp:link_id />">
```

<a id="txp-link-date"></a>

### `<txp:link_date />`

*одиночный / single*

**RU.** Дата ссылки (атрибуты как у `<txp:date>`).

**EN.** Link date (as `<txp:date>`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `calendar` |  | Календарь ICU (`persian`, `buddhist` …). | ICU calendar (`persian`, `buddhist` …). |
| `format` |  | Формат `strftime` или `iso8601`, `w3cdtf`, `rfc822`, `since`; по умолчанию — из настроек. | `strftime` format or `iso8601`, `w3cdtf`, `rfc822`, `since`; defaults to the preference. |
| `gmt` |  | Выводить время по Гринвичу (1). | Output GMT/UTC time (1). |
| `lang` |  | Язык (код, например `ru`). | Language code (e.g. `en`). |
| `time` | `date` | Поле даты (предустановлено для этого тега). | Date field (preset for this tag). |
| `type` | `link` | Контекст (предустановлен для этого тега). | Context (preset for this tag). |

```html
<txp:link_date format="%d.%m.%Y" />
```

<a id="txp-if-first-link"></a>

### `<txp:if_first_link />`

*парный / container*

**RU.** Условие: первая ссылка в `<txp:linklist>`.

**EN.** Conditional: the first link in `<txp:linklist>`.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_first_link><h3>Links</h3></txp:if_first_link>
```

<a id="txp-if-last-link"></a>

### `<txp:if_last_link />`

*парный / container*

**RU.** Условие: последняя ссылка в `<txp:linklist>`.

**EN.** Conditional: the last link in `<txp:linklist>`.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_last_link><txp:else />, </txp:if_last_link>
```

<a id="group-comments"></a>

## Комментарии / Comments

<a id="txp-comments-invite"></a>

### `<txp:comments_invite />`

*одиночный / single*

**RU.** Ссылка-приглашение к комментариям с их числом («Комментарии [3]»).

**EN.** Comment invitation link with the count («Comments [3]»).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` | `comments_invite` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `showcount` | `1` | Показывать число комментариев. | Show the comment count. |
| `textonly` |  | Только текст без ссылки. | Text only, no link. |
| `showalways` |  | Показывать и на странице статьи. | Show on the article page too. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |

```html
<txp:comments_invite showcount="1" />
```

<a id="txp-comments-count"></a>

### `<txp:comments_count />`

*одиночный / single*

**RU.** Число комментариев статьи.

**EN.** Article comment count.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:comments_count /> comments
```

<a id="txp-comments-help"></a>

### `<txp:comments_help />`

*одиночный / single*

**RU.** Подсказка по разметке комментариев (Textile).

**EN.** Comment markup help (Textile).

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:comments_help />
```

<a id="txp-comment-name-input"></a>

### `<txp:comment_name_input />`

*одиночный / single*

**RU.** Поле «Имя» в форме комментария.

**EN.** The «Name» field of the comment form.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `size` | из `comments_form` (`isize`) | Размер. | Size. |
| `aria_label` |  | Атрибут `aria-label` поля. | The `aria-label` attribute of the field. |
| `placeholder` |  | Атрибут `placeholder` поля. | The `placeholder` attribute of the field. |

```html
<label>Name <txp:comment_name_input placeholder="Your name" /></label>
```

<a id="txp-comment-email-input"></a>

### `<txp:comment_email_input />`

*одиночный / single*

**RU.** Поле «E-mail» в форме комментария.

**EN.** The «E-mail» field.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `size` | из `comments_form` (`isize`) | Размер. | Size. |
| `aria_label` |  | Атрибут `aria-label` поля. | The `aria-label` attribute of the field. |
| `placeholder` |  | Атрибут `placeholder` поля. | The `placeholder` attribute of the field. |

```html
<txp:comment_email_input />
```

<a id="txp-comment-web-input"></a>

### `<txp:comment_web_input />`

*одиночный / single*

**RU.** Поле «Сайт» в форме комментария.

**EN.** The «Website» field.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `size` | из `comments_form` (`isize`) | Размер. | Size. |
| `aria_label` |  | Атрибут `aria-label` поля. | The `aria-label` attribute of the field. |
| `placeholder` | `http(s)://` | Атрибут `placeholder` поля. | The `placeholder` attribute of the field. |

```html
<txp:comment_web_input />
```

<a id="txp-comment-message-input"></a>

### `<txp:comment_message_input />`

*одиночный / single*

**RU.** Поле текста комментария (`<textarea>`).

**EN.** The comment message `<textarea>`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `rows` | из `comments_form` | Атрибут `rows` поля. | The `rows` attribute of the field. |
| `cols` | из `comments_form` | Атрибут `cols` поля. | The `cols` attribute of the field. |
| `aria_label` |  | Атрибут `aria-label` поля. | The `aria-label` attribute of the field. |
| `placeholder` |  | Атрибут `placeholder` поля. | The `placeholder` attribute of the field. |

```html
<txp:comment_message_input rows="6" />
```

<a id="txp-comment-remember"></a>

### `<txp:comment_remember />`

*одиночный / single*

**RU.** Флажок «Запомнить меня».

**EN.** The «Remember me» checkbox.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `rememberlabel` | из `comments_form` | Подпись «Запомнить». | The «Remember» label. |
| `forgetlabel` | из `comments_form` | Подпись «Забыть». | The «Forget» label. |

```html
<txp:comment_remember />
```

<a id="txp-comment-preview"></a>

### `<txp:comment_preview />`

*одиночный / single*

**RU.** Кнопка «Предпросмотр».

**EN.** The «Preview» button.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `label` | из `comments_form` | Текст кнопки. | Button text. |

```html
<txp:comment_preview label="Preview" />
```

<a id="txp-comment-submit"></a>

### `<txp:comment_submit />`

*одиночный / single*

**RU.** Кнопка «Отправить» (активна после предпросмотра, если он обязателен).

**EN.** The «Submit» button (enabled after preview if preview is required).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `label` | из `comments_form` | Текст кнопки. | Button text. |

```html
<txp:comment_submit label="Send" />
```

<a id="txp-comments-form"></a>

### `<txp:comments_form />`

*одиночный или парный / single or container*

**RU.** Форма комментария (по умолчанию форма `comment_form`). Атрибуты `isize`, `msg*`, `*label` устарели — используйте атрибуты полей.

**EN.** Comment form (form `comment_form` by default). `isize`, `msg*`, `*label` are deprecated — use the field tag attributes.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` | `comments_form` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `form` | `comment_form` | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `isize` | `25` | Размер полей ввода. | Input field size. |
| `msgcols` | `25` | Ширина поля сообщения (cols). | Message field width (cols). |
| `msgrows` | `5` | Высота поля сообщения (rows). | Message field height (rows). |
| `msgstyle` |  | Атрибут `style` поля сообщения. | The `style` attribute of the message field. |
| `show_preview` | `1`, если нет `<txp:comments_preview>` | Показывать предпросмотр в форме. | Show the preview in the form. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `previewlabel` | gTxt `preview` | Подпись кнопки «Предпросмотр». | Preview button label. |
| `submitlabel` | gTxt `submit` | Подпись кнопки «Отправить». | Submit button label. |
| `rememberlabel` | gTxt `remember` | Подпись «Запомнить». | The «Remember» label. |
| `forgetlabel` | gTxt `forget` | Подпись «Забыть». | The «Forget» label. |

```html
<txp:if_comments_allowed><txp:comments_form /></txp:if_comments_allowed>
```

<a id="txp-comments-error"></a>

### `<txp:comments_error />`

*одиночный / single*

**RU.** Сообщения об ошибках отправки комментария.

**EN.** Comment submission errors.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `break` | `br` | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `class` | `comments_error` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `wraptag` | `div` | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |

```html
<txp:comments_error />
```

<a id="txp-comments"></a>

### `<txp:comments />`

*одиночный или парный / single or container*

**RU.** Список одобренных комментариев статьи (форма `comments`).

**EN.** List of approved comments (form `comments`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `form` | `comments` | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `wraptag` | `ol` или пусто (настройка) | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `break` | `li` или `div` (настройка) | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `class` | `comments` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `limit` | `0` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `sort` | `posted ASC` | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |

```html
<txp:comments wraptag="ol" break="li" sort="posted asc">
    <b><txp:comment_name /></b> <txp:comment_time />
    <txp:comment_message />
</txp:comments>
```

<a id="txp-comments-preview"></a>

### `<txp:comments_preview />`

*одиночный или парный / single or container*

**RU.** Предпросмотр отправляемого комментария.

**EN.** Preview of the comment being submitted.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `form` | `comments` | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `class` | `comments_preview` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<txp:comments_preview wraptag="div" />
```

<a id="txp-comment-permlink"></a>

### `<txp:comment_permlink />`

*парный / container*

**RU.** Ссылка на комментарий (`#c000123`).

**EN.** Permalink to the comment (`#c000123`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `anchor` | `1`, если нет `<txp:comment_anchor>` | Добавить якорь `#c000123` к ссылке. | Append the `#c000123` anchor to the link. |

```html
<txp:comment_permlink>#</txp:comment_permlink>
```

<a id="txp-comment-id"></a>

### `<txp:comment_id />`

*одиночный / single*

**RU.** ID комментария.

**EN.** Comment ID.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<li id="c<txp:comment_id />">
```

<a id="txp-comment-name"></a>

### `<txp:comment_name />`

*одиночный / single*

**RU.** Имя автора комментария (ссылкой на его сайт, если указан).

**EN.** Commenter name (linked to the website).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `link` | `1` | Ссылка на сайт комментатора. | Link to the commenter website. |

```html
<txp:comment_name link="0" />
```

<a id="txp-comment-email"></a>

### `<txp:comment_email />`

*одиночный / single*

**RU.** E-mail комментатора (виден только в админке/форме).

**EN.** Commenter e-mail.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:comment_email />
```

<a id="txp-comment-web"></a>

### `<txp:comment_web />`

*одиночный / single*

**RU.** Сайт комментатора.

**EN.** Commenter website.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:comment_web />
```

<a id="txp-comment-message"></a>

### `<txp:comment_message />`

*одиночный / single*

**RU.** Текст комментария.

**EN.** Comment message.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<div class="msg"><txp:comment_message /></div>
```

<a id="txp-comment-anchor"></a>

### `<txp:comment_anchor />`

*одиночный / single*

**RU.** Якорь `id="c000123"` для комментария.

**EN.** The `id="c000123"` anchor.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:comment_anchor />
```

<a id="txp-comment-time"></a>

### `<txp:comment_time />`

*одиночный / single*

**RU.** Дата/время комментария (атрибуты как у `<txp:date>`).

**EN.** Comment date/time (as `<txp:date>`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `calendar` |  | Календарь ICU (`persian`, `buddhist` …). | ICU calendar (`persian`, `buddhist` …). |
| `format` |  | Формат `strftime` или `iso8601`, `w3cdtf`, `rfc822`, `since`; по умолчанию — из настроек. | `strftime` format or `iso8601`, `w3cdtf`, `rfc822`, `since`; defaults to the preference. |
| `gmt` |  | Выводить время по Гринвичу (1). | Output GMT/UTC time (1). |
| `lang` |  | Язык (код, например `ru`). | Language code (e.g. `en`). |
| `time` | `time` | Поле даты (предустановлено для этого тега). | Date field (preset for this tag). |
| `type` | `comment` | Контекст (предустановлен для этого тега). | Context (preset for this tag). |

```html
<txp:comment_time format="since" />
```

<a id="txp-recent-comments"></a>

### `<txp:recent_comments />`

*одиночный или парный / single or container*

**RU.** Последние комментарии со ссылками на статьи.

**EN.** Recent comments with links to their articles.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `break` | `br` | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `class` | `recent_comments` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `form` |  | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `limit` | `10` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `sort` | `posted DESC` | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |

```html
<txp:recent_comments limit="5" wraptag="ul" break="li" />
```

<a id="txp-if-comments"></a>

### `<txp:if_comments />`

*парный / container*

**RU.** Условие: у статьи есть комментарии.

**EN.** Conditional: the article has comments.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_comments><h2>Comments</h2><txp:comments /></txp:if_comments>
```

<a id="txp-if-comments-preview"></a>

### `<txp:if_comments_preview />`

*парный / container*

**RU.** Условие: идёт предпросмотр комментария.

**EN.** Conditional: a comment preview is shown.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_comments_preview><txp:comments_preview /></txp:if_comments_preview>
```

<a id="txp-if-comments-error"></a>

### `<txp:if_comments_error />`

*парный / container*

**RU.** Условие: при отправке комментария есть ошибки.

**EN.** Conditional: comment submission has errors.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_comments_error><txp:comments_error /></txp:if_comments_error>
```

<a id="txp-if-comments-allowed"></a>

### `<txp:if_comments_allowed />`

*парный / container*

**RU.** Условие: комментарии к статье открыты.

**EN.** Conditional: comments are open.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_comments_allowed><txp:comments_form /><txp:else />Comments are closed.</txp:if_comments_allowed>
```

<a id="txp-if-comments-disallowed"></a>

### `<txp:if_comments_disallowed />`

*парный / container*

**RU.** Условие: комментарии закрыты.

**EN.** Conditional: comments are closed.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_comments_disallowed>Comments are closed.</txp:if_comments_disallowed>
```

<a id="group-images"></a>

## Изображения / Images

<a id="txp-image"></a>

### `<txp:image />`

*одиночный / single*

**RU.** Изображение (`<img>`): текущее в `<txp:images>` или по `id`/`name`.

**EN.** An image (`<img>`): the current one in `<txp:images>` or by `id`/`name`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `alt` |  | Текст `alt`; по умолчанию — из свойств изображения. | The `alt` text; defaults to the image property. |
| `title` |  | Атрибут `title` или показывать название вместо имени (1). | The `title` attribute, or show the title instead of the name (1). |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `crop` |  | Обрезка при масштабировании (для сервисов изображений). | Crop mode when resizing (image services). |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |
| `height` | `0` | Высота; `0` — из свойств, пусто — не выводить. | Height; `0` — from properties, empty — omit. |
| `id` |  | ID изображения; по умолчанию — текущий элемент. | Image ID; defaults to the current item. |
| `link` | `0` | Ссылка на полное изображение (`1`) или URL. | Link to the full image (`1`) or a URL. |
| `link_rel` |  | Атрибут `rel` ссылки. | The `rel` attribute of the link. |
| `loading` |  | Атрибут `loading` (`lazy`, `eager`). | The `loading` attribute (`lazy`, `eager`). |
| `name` |  | Имя изображения; по умолчанию — текущий элемент. | Image name; defaults to the current item. |
| `poplink` | `0` | Всплывающее окно. **Устарел.** | Popup window. **Deprecated.** |
| `quality` |  | Качество (для сервисов изображений). | Quality (image services). |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `width` | `0` | Ширина; `0` — из свойств, пусто — не выводить. | Width; `0` — from properties, empty — omit. |
| `type` |  | Контекст поля (`custom_field`). | Custom field context. |
| `thumbnail` | `0` | `1` — миниатюра, `0`/пусто — полное. | `1` — thumbnail, `0`/empty — full size. |

```html
<txp:image id="5" class="photo" loading="lazy" />
<txp:image name="logo.png" width="120" height="" />
```

<a id="txp-thumbnail"></a>

### `<txp:thumbnail />`

*одиночный / single*

**RU.** Миниатюра изображения (как `<txp:image thumbnail="1" />`, с откатом на полное).

**EN.** Image thumbnail (like `<txp:image thumbnail="1" />`, falling back to full size).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id` |  | ID изображения; по умолчанию — текущий элемент. | Image ID; defaults to the current item. |
| `name` |  | Имя изображения; по умолчанию — текущий элемент. | Image name; defaults to the current item. |
| `link` | `0` | Вывести как ссылку (1/0). | Output as a link (1/0). |
| `link_rel` |  | Атрибут `rel` ссылки. | The `rel` attribute of the link. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |
| `alt` |  | Текст `alt`; по умолчанию — из свойств изображения. | The `alt` text; defaults to the image property. |
| `title` |  | Атрибут `title` или показывать название вместо имени (1). | The `title` attribute, or show the title instead of the name (1). |
| `width` | `0` | Ширина. | Width. |
| `height` | `0` | Высота. | Height. |
| `loading` |  | Атрибут `loading` (`lazy`, `eager`). | The `loading` attribute (`lazy`, `eager`). |
| `crop` |  | Обрезка при масштабировании (для сервисов изображений). | Crop mode when resizing (image services). |
| `quality` |  | Качество (для сервисов изображений). | Quality (image services). |
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |

```html
<txp:thumbnail id="5" link="1" />
```

<a id="txp-image-index"></a>

### `<txp:image_index />` — устаревший / deprecated

*одиночный / single*

**RU.** Галерея миниатюр категории. **Устаревший** — используйте `<txp:images>`.

**EN.** Thumbnail gallery of a category. **Deprecated** — use `<txp:images>`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `break` | `br` | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `class` | `image_index` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `category` | текущая / current | Категория (имя), можно несколько через запятую. | Category name(s), comma-separated. |
| `limit` | `0` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `sort` | `name ASC` | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |

```html
<txp:image_index category="gallery" />
```

<a id="txp-image-display"></a>

### `<txp:image_display />` — устаревший / deprecated

*одиночный / single*

**RU.** Полное изображение из параметра `?p=ID`. **Устаревший.**

**EN.** Full image from the `?p=ID` parameter. **Deprecated.**

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:image_display />
```

<a id="txp-images"></a>

### `<txp:images />`

*одиночный или парный / single or container*

**RU.** Список изображений (галерея) с фильтрами. Без фильтров на странице статьи — изображения статьи. Внутри — `<txp:image />`, `<txp:image_info />` и т. д. Атрибут `geo` (форк) фильтрует по координатам.

**EN.** List of images (gallery) with filters. Without filters on an article page — the article images. Use `<txp:image />`, `<txp:image_info />` inside. The `geo` attribute (fork) filters by coordinates.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя (можно несколько через запятую). | Name(s), comma-separated. |
| `id` |  | ID (можно несколько через запятую). | ID(s), comma-separated. |
| `category` |  | Категория (имя), можно несколько через запятую. | Category name(s), comma-separated. |
| `author` |  | Логин(ы) автора через запятую. | Author login name(s), comma-separated. |
| `realname` |  | Настоящее имя автора (через запятую). | Author real name(s), comma-separated. |
| `extension` |  | Расширение файла (`.jpg`, `.png` …). | File extension (`.jpg`, `.png` …). |
| `thumbnail` | `1` | `1` — только с миниатюрами, `0` — без; в одиночном теге — выводить миниатюры. | `1` — with thumbnails, `0` — without; in the single tag — show thumbnails. |
| `size` |  | Ориентация: `portrait`, `landscape`, `square` или соотношение. | Orientation: `portrait`, `landscape`, `square` or a ratio. |
| `month` |  | Месяц: `ГГГГ-ММ` (или `ГГГГ`, `ГГГГ-ММ-ДД`). | Month: `YYYY-MM` (or `YYYY`, `YYYY-MM-DD`). |
| `time` |  | Время: `past`, `future`, `any` или дата/выражение `strtotime`. | Time: `past`, `future`, `any` or a date/`strtotime` expression. |
| `exclude` |  | Исключить элементы (ID или имена через запятую). | Exclude items (IDs or names, comma-separated). |
| `auto_detect` | `article, category, author` | Какие параметры URL учитывать автоматически (`category`, `author` …); пусто — не учитывать. | Which URL parameters to pick up automatically (`category`, `author` …); empty to disable. |
| `break` | `br` | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `class` | `images` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |
| `form` |  | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `pageby` |  | Элементов на страницу для `<txp:newer>`, `<txp:older>`, `<txp:pages>`; по умолчанию = `limit`. | Items per page for `<txp:newer>`, `<txp:older>`, `<txp:pages>`; defaults to `limit`. |
| `limit` | `0` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `sort` | `name ASC` | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `geo` |  | `1` — только с координатами, `0` — без (форк). | `1` — with coordinates only, `0` — without (fork). |

```html
<txp:images category="travel" sort="date desc" limit="12" wraptag="div" class="gallery" break="figure">
    <txp:image thumbnail="1" link="1" />
    <figcaption><txp:image_info type="caption" /></figcaption>
</txp:images>
<txp:images geo="1" limit="50"><txp:image_info type="name, latitude, longitude" break=" · " /></txp:images>
```

<a id="txp-image-info"></a>

### `<txp:image_info />`

*одиночный / single*

**RU.** Свойства изображения. `type` (через запятую): `id`, `name`, `category`, `category_title`, `alt`, `caption`, `ext`, `mime`, `author`, `w`, `h`, `thumbnail`, `thumb_w`, `thumb_h`, `date`, `aspect`, а также (форк) `latitude`, `longitude`, `altitude`, `osm_url`.

**EN.** Image properties. `type` (comma-separated): `id`, `name`, `category`, `category_title`, `alt`, `caption`, `ext`, `mime`, `author`, `w`, `h`, `thumbnail`, `thumb_w`, `thumb_h`, `date`, `aspect`, plus (fork) `latitude`, `longitude`, `altitude`, `osm_url`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя изображения; по умолчанию — текущий элемент. | Image name; defaults to the current item. |
| `id` |  | ID изображения; по умолчанию — текущий элемент. | Image ID; defaults to the current item. |
| `type` | `caption` | Свойство(а), см. описание. | Property(ies), see description. |
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `break` |  | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |

```html
<txp:image_info type="caption" />
<a href="<txp:image_info type="osm_url" />"><txp:image_info type="latitude, longitude" break=", " /></a>
```

<a id="txp-image-url"></a>

### `<txp:image_url />`

*одиночный или парный / single or container*

**RU.** URL изображения; парный тег — ссылка на него.

**EN.** Image URL; the container makes a link to it.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя изображения; по умолчанию — текущий элемент. | Image name; defaults to the current item. |
| `id` |  | ID изображения; по умолчанию — текущий элемент. | Image ID; defaults to the current item. |
| `thumbnail` | `0` | URL миниатюры. | Thumbnail URL. |
| `link` | `auto` | `auto` — ссылка, если тег парный. | `auto` — link when used as container. |
| `width` | `0` | Ширина. | Width. |
| `height` | `0` | Высота. | Height. |
| `crop` |  | Обрезка при масштабировании (для сервисов изображений). | Crop mode when resizing (image services). |
| `quality` |  | Качество (для сервисов изображений). | Quality (image services). |
| `type` |  | Контекст поля (`custom_field`), из которого берётся ID. | Custom-field context providing the ID. |

```html
<a href="<txp:image_url />" data-lightbox><txp:image thumbnail="1" /></a>
<meta property="og:image" content="<txp:image_url id="5" />">
```

<a id="txp-image-author"></a>

### `<txp:image_author />`

*одиночный / single*

**RU.** Автор изображения.

**EN.** Image author.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя изображения; по умолчанию — текущий элемент. | Image name; defaults to the current item. |
| `id` |  | ID изображения; по умолчанию — текущий элемент. | Image ID; defaults to the current item. |
| `link` | `0` | Ссылка на список автора. | Link to the author list. |
| `title` | `1` | Настоящее имя (1). | Real name (1). |
| `section` |  | Раздел (имя), можно несколько через запятую. | Section name(s), comma-separated. |
| `this_section` |  | Ссылка в пределах текущего раздела (1). | Link within the current section (1). |

```html
<txp:image_author title="1" />
```

<a id="txp-image-date"></a>

### `<txp:image_date />`

*одиночный / single*

**RU.** Дата загрузки изображения.

**EN.** Image upload date.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя изображения; по умолчанию — текущий элемент. | Image name; defaults to the current item. |
| `id` |  | ID изображения; по умолчанию — текущий элемент. | Image ID; defaults to the current item. |
| `format` |  | Формат `strftime`. | `strftime` format. |

```html
<txp:image_date format="%d.%m.%Y" />
```

<a id="txp-if-thumbnail"></a>

### `<txp:if_thumbnail />`

*парный / container*

**RU.** Условие: у изображения есть миниатюра.

**EN.** Conditional: the image has a thumbnail.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_thumbnail><txp:image thumbnail="1" /><txp:else /><txp:image /></txp:if_thumbnail>
```

<a id="txp-if-image-geo"></a>

### `<txp:if_image_geo />` — ReslexCMS

*парный / container*

**RU.** Условие (форк): у изображения есть координаты GPS.

**EN.** Conditional (fork): the image has GPS coordinates.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя изображения; по умолчанию — текущий элемент. | Image name; defaults to the current item. |
| `id` |  | ID изображения; по умолчанию — текущий элемент. | Image ID; defaults to the current item. |

```html
<txp:if_image_geo>
    <txp:image_map />
<txp:else />
    <p>No location</p>
</txp:if_image_geo>
```

<a id="txp-image-map"></a>

### `<txp:image_map />` — ReslexCMS

*одиночный или парный / single or container*

**RU.** Карта OpenStreetMap (Leaflet) с изображениями (форк). Без атрибутов выбора внутри `<txp:images>` или на странице изображения — текущее изображение; с атрибутами выбора (как у `<txp:images>`) — все подходящие изображения с координатами. Содержимое парного тега — подсказка маркера.

**EN.** OpenStreetMap (Leaflet) map of images (fork). Without selection attributes inside `<txp:images>` or on an image page — the current image; with selection attributes (as `<txp:images>`) — all matching geotagged images. The container content becomes the marker popup.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя (можно несколько через запятую). | Name(s), comma-separated. |
| `id` |  | ID (можно несколько через запятую). | ID(s), comma-separated. |
| `category` |  | Категория (имя), можно несколько через запятую. | Category name(s), comma-separated. |
| `author` |  | Логин(ы) автора через запятую. | Author login name(s), comma-separated. |
| `realname` |  | Настоящее имя автора (через запятую). | Author real name(s), comma-separated. |
| `extension` |  | Расширение файла (`.jpg`, `.png` …). | File extension (`.jpg`, `.png` …). |
| `size` |  | Ориентация: `portrait`, `landscape`, `square` или соотношение. | Orientation: `portrait`, `landscape`, `square` or a ratio. |
| `month` |  | Месяц: `ГГГГ-ММ` (или `ГГГГ`, `ГГГГ-ММ-ДД`). | Month: `YYYY-MM` (or `YYYY`, `YYYY-MM-DD`). |
| `time` |  | Время: `past`, `future`, `any` или дата/выражение `strtotime`. | Time: `past`, `future`, `any` or a date/`strtotime` expression. |
| `exclude` |  | Исключить элементы (ID или имена через запятую). | Exclude items (IDs or names, comma-separated). |
| `auto_detect` |  | Какие параметры URL учитывать автоматически (`category`, `author` …); пусто — не учитывать. | Which URL parameters to pick up automatically (`category`, `author` …); empty to disable. |
| `limit` | `0` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `sort` |  | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `width` |  | Ширина (CSS: `px`, `em`, `rem`, `%`, `vw`; число — пиксели); пусто — по ширине контейнера. | Width (CSS: `px`, `em`, `rem`, `%`, `vw`; a bare number means pixels); empty — the container width. |
| `height` | `300px` | Высота (CSS: `px`, `em`, `rem`, `vh`, `%`; число — пиксели). | Height (CSS: `px`, `em`, `rem`, `vh`, `%`; a bare number means pixels). |
| `ratio` |  | Соотношение сторон вместо высоты: `16:9`, `4/3`, `1.5`. | Aspect ratio instead of the height: `16:9`, `4/3`, `1.5`. |
| `zoom` | `15` | Масштаб (1–19) для одного маркера или центра. | Zoom (1–19) for a single marker or the centre. |
| `min_zoom` |  | Минимальный масштаб (0–19). | Minimum zoom (0–19). |
| `max_zoom` |  | Максимальный масштаб (1–19); если меньше `min_zoom`, значения меняются местами. | Maximum zoom (1–19); swapped with `min_zoom` when smaller. |
| `center` |  | Центр карты `широта,долгота`; с ним карта выводится и без маркеров. | Map centre `latitude,longitude`; the map is shown even without markers. |
| `fit` | `1` | Вписать все маркеры в карту (1); 0 — использовать `zoom` и `center` (или первый маркер). | Fit all markers into the map (1); 0 — use `zoom` and `center` (or the first marker). |
| `padding` | `30` | Отступ при вписывании маркеров, пиксели (0–200). | Padding when fitting the markers, px (0–200). |
| `scroll` | `0` | Масштаб колёсиком мыши: `0`, `1`, `center` (относительно центра). | Mouse wheel zoom: `0`, `1`, `center` (around the centre). |
| `interactive` | `1` | Карту можно двигать и масштабировать; 0 — статичная карта. | The map can be dragged and zoomed; 0 — a static map. |
| `controls` | `1` | Кнопки масштаба. | Zoom buttons. |
| `fullscreen` | `0` | Кнопка полноэкранного режима. | Fullscreen button. |
| `scale` | `0` | Масштабная линейка. | Scale bar. |
| `open` | `0` | Открыть подсказку первого маркера. | Open the popup of the first marker. |
| `link` | `1` | Ссылка на файл в подсказке (1). | Link to the file in the popup (1). |
| `thumbnail` | `1` | Миниатюра в подсказке (1). | Thumbnail in the popup (1). |
| `assets` | `1` | Один раз подключить нужные CSS/JS (1); 0 — тема подключает их сама. | Output the required CSS/JS once (1); 0 if the theme loads them itself. |
| `tiles` |  | URL сервера тайлов; по умолчанию — из настроек. | Tile server URL; defaults to the preference. |
| `attribution` |  | HTML атрибуции карты; по умолчанию — из настроек. | Map attribution HTML; defaults to the preference. |
| `label` |  | Подпись (текст) перед выводом или на кнопке/ссылке. | Label text (before the output or on the button/link). |
| `class` | `image-map` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |

```html
<txp:image_map category="travel" limit="100" zoom="12" height="400px">
    <txp:image thumbnail="1" /><br><txp:image_info type="caption" />
</txp:image_map>
```

```html
<txp:image_map category="travel" ratio="16:9" max_zoom="16" scroll="center" fullscreen="1" scale="1" />
<txp:image_map center="59.9386,30.3141" zoom="11" interactive="0" height="200" />
```

<a id="txp-if-first-image"></a>

### `<txp:if_first_image />`

*парный / container*

**RU.** Условие: первое изображение в `<txp:images>`.

**EN.** Conditional: the first image in `<txp:images>`.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_first_image><div class="row"></txp:if_first_image>
```

<a id="txp-if-last-image"></a>

### `<txp:if_last_image />`

*парный / container*

**RU.** Условие: последнее изображение в `<txp:images>`.

**EN.** Conditional: the last image in `<txp:images>`.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_last_image></div></txp:if_last_image>
```

<a id="group-panoramas"></a>

## Панорамы (ReslexCMS) / Panoramas (ReslexCMS)

<a id="txp-panorama"></a>

### `<txp:panorama />` — ReslexCMS

*одиночный или парный / single or container*

**RU.** Просмотрщик сферической панорамы 360° (форк). Панорама — по `id`/`name` или текущая в `<txp:panoramas>`. Внутри — хотспоты `<txp:panorama_spot />`; переходы между панорамами образуют виртуальный тур. Одновременно активно не больше 4 просмотрщиков (лимит WebGL). Панорамы шире 8192 px показываются из копии для просмотра (создаётся при загрузке или на странице панорамы); постер — миниатюра панорамы, которую можно сделать снимком вида или загрузить.

**EN.** 360° spherical panorama viewer (fork). Panorama by `id`/`name` or the current one in `<txp:panoramas>`. Hotspots go inside as `<txp:panorama_spot />`; links between panoramas form a virtual tour. At most 4 viewers are active at once (WebGL limit). Panoramas wider than 8192 px are shown from the viewer copy (made on upload or on the panorama page); the poster is the panorama thumbnail, which can be a snapshot of the view or an uploaded picture.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id` |  | ID панорамы; по умолчанию — текущий элемент. | Panorama ID; defaults to the current item. |
| `name` |  | Имя панорамы; по умолчанию — текущий элемент. | Panorama name; defaults to the current item. |
| `width` |  | Ширина (CSS); пусто — 100%. | Width (CSS); empty — 100%. |
| `height` | `480px` | Высота (CSS). | Height (CSS). |
| `yaw` |  | Начальный горизонтальный угол. | Initial horizontal angle. |
| `pitch` |  | Начальный вертикальный угол. | Initial vertical angle. |
| `fov` |  | Начальный угол обзора, градусы. | Initial field of view, degrees. |
| `min_fov` | `30` | Минимальный угол обзора. | Minimum field of view. |
| `max_fov` | `120` | Максимальный угол обзора. | Maximum field of view. |
| `autorotate` |  | Автовращение панорамы (1). | Auto-rotate the panorama (1). |
| `autorotate_speed` | `2` | Скорость автовращения; 0 — выключить. | Auto-rotation speed; 0 disables it. |
| `autorotate_delay` | `5000` | Задержка перед автовращением, мс. | Delay before auto-rotation, ms. |
| `little_planet` |  | Вступление «маленькая планета». | «Little planet» intro. |
| `controls` | `fullscreen, setting, video` | Кнопки панели через запятую: `fullscreen`, `setting`, `video`. | Control bar buttons: `fullscreen`, `setting`, `video`. |
| `control_bar` | `1` | Показывать панель управления. | Show the control bar. |
| `autohide_controls` | `0` | Скрывать панель управления при бездействии. | Auto-hide the control bar when idle. |
| `autohide_spots` | `1` | Скрывать хотспоты при бездействии. | Auto-hide hotspots when idle. |
| `reticle` | `0` | Показывать прицел (выбор взглядом). | Show the reticle (gaze selection). |
| `dwell_time` | `1500` | Время наведения прицела для выбора, мс. | Reticle dwell time to select, ms. |
| `reticle_autoselect` | `1` | Автовыбор прицелом. | Reticle auto-select. |
| `indicator` | `0` | Показывать компас-индикатор. | Show the compass indicator. |
| `indicator_size` | `30` | Размер индикатора, пиксели. | Indicator size, px. |
| `mode` | `normal` | Режим: `normal`, `cardboard`, `stereo`. | Mode: `normal`, `cardboard`, `stereo`. |
| `control` | `orbit` | Управление: `orbit` (мышь/палец) или `gyro` (гироскоп). | Control mode: `orbit` (mouse/touch) or `gyro`. |
| `horizontal` | `0` | Только горизонтальное вращение. | Horizontal rotation only. |
| `reverse_drag` | `0` | Инвертировать перетаскивание. | Reverse dragging. |
| `click_tolerance` | `10` | Допуск щелчка (пиксели), чтобы отличить щелчок от перетаскивания. | Click tolerance in pixels (click vs drag). |
| `start` | `visible` | Запуск: `visible` (при появлении), `auto`, `click`. Панорама больше 64 Мп без копии для просмотра всегда запускается по щелчку. | Start: `visible` (when in view), `auto`, `click`. A panorama over 64 MP without a viewer copy always starts on click. |
| `start_label` |  | Текст кнопки запуска. | Start button text. |
| `poster` | `1` | Показывать миниатюру до запуска. | Show the thumbnail before start. |
| `assets` | `1` | Один раз подключить нужные CSS/JS (1); 0 — тема подключает их сама. | Output the required CSS/JS once (1); 0 if the theme loads them itself. |
| `class` | `panorama` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |

```html
<txp:panorama name="hall" start="click" little_planet="1" autorotate="1">
    <txp:panorama_spot yaw="35" pitch="-5" text="To the garden" link="garden" />
    <txp:panorama_spot yaw="-150" text="Back" link="hall" from="garden" />
</txp:panorama>
```

<a id="txp-panorama-spot"></a>

### `<txp:panorama_spot />` — ReslexCMS

*одиночный / single*

**RU.** Хотспот внутри `<txp:panorama>` (форк): подпись, ссылка, изображение или переход на другую панораму.

**EN.** Hotspot inside `<txp:panorama>` (fork): label, URL, image or a jump to another panorama.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `yaw` | `0` | Горизонтальный угол: 0 — центр, плюс — вправо. | Horizontal angle: 0 — centre, positive — right. |
| `pitch` | `0` | Вертикальный угол: 0 — горизонт, +90 — вверх. | Vertical angle: 0 — horizon, +90 — up. |
| `text` |  | Подпись хотспота. | Hotspot label. |
| `link` |  | ID или имя панорамы для перехода (тур). | Panorama ID or name to jump to (tour). |
| `url` |  | Внешняя ссылка (`javascript:` запрещён). | External URL (`javascript:` not allowed). |
| `image` |  | URL или ID изображения для хотспота. | Image URL or ID for the hotspot. |
| `scale` | `300` | Размер хотспота. | Hotspot size. |
| `from` |  | На какой панораме тура находится хотспот (ID или имя). | Which tour panorama the hotspot belongs to (ID or name). |
| `animated` | `1` | Анимация хотспота (1/0). | Animate the hotspot (1/0). |

```html
<txp:panorama_spot yaw="90" pitch="0" text="Info" url="/about/" />
```

<a id="txp-panoramas"></a>

### `<txp:panoramas />` — ReslexCMS

*одиночный или парный / single or container*

**RU.** Список опубликованных панорам (форк).

**EN.** List of published panoramas (fork).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id` |  | ID (можно несколько через запятую). | ID(s), comma-separated. |
| `name` |  | Имя (можно несколько через запятую). | Name(s), comma-separated. |
| `category` |  | Категория (имя), можно несколько через запятую. | Category name(s), comma-separated. |
| `author` |  | Логин(ы) автора через запятую. | Author login name(s), comma-separated. |
| `realname` |  | Настоящее имя автора (через запятую). | Author real name(s), comma-separated. |
| `geo` |  | `1` — только с координатами, `0` — только без них. | `1` — only with coordinates, `0` — only without. |
| `month` |  | Месяц: `ГГГГ-ММ` (или `ГГГГ`, `ГГГГ-ММ-ДД`). | Month: `YYYY-MM` (or `YYYY`, `YYYY-MM-DD`). |
| `time` |  | Время: `past`, `future`, `any` или дата/выражение `strtotime`. | Time: `past`, `future`, `any` or a date/`strtotime` expression. |
| `exclude` |  | Исключить элементы (ID или имена через запятую). | Exclude items (IDs or names, comma-separated). |
| `sort` |  | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `limit` | `0` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `pageby` |  | Элементов на страницу для `<txp:newer>`, `<txp:older>`, `<txp:pages>`; по умолчанию = `limit`. | Items per page for `<txp:newer>`, `<txp:older>`, `<txp:pages>`; defaults to `limit`. |
| `form` |  | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `break` |  | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `class` | `panoramas` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |

```html
<txp:panoramas category="tours" limit="6" wraptag="ul" break="li">
    <txp:panorama_thumbnail link="/pano/{id}" />
    <txp:panorama_info type="title" />
</txp:panoramas>
```

<a id="txp-panorama-info"></a>

### `<txp:panorama_info />` — ReslexCMS

*одиночный / single*

**RU.** Свойства панорамы (форк). `type`: `id`, `name`, `title`, `caption`, `category`, `category_title`, `author`, `realname`, `date`, `w`, `h`, `ext`, `size`, `url`, `viewer_url`, `thumbnail_url`, `thumb_w`, `thumb_h`, `latitude`, `longitude`, `altitude`, `osm_url`, `yaw`, `pitch`, `fov`.

**EN.** Panorama properties (fork). `type`: `id`, `name`, `title`, `caption`, `category`, `category_title`, `author`, `realname`, `date`, `w`, `h`, `ext`, `size`, `url`, `viewer_url`, `thumbnail_url`, `thumb_w`, `thumb_h`, `latitude`, `longitude`, `altitude`, `osm_url`, `yaw`, `pitch`, `fov`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id` |  | ID панорамы; по умолчанию — текущий элемент. | Panorama ID; defaults to the current item. |
| `name` |  | Имя панорамы; по умолчанию — текущий элемент. | Panorama name; defaults to the current item. |
| `type` | `title` | Свойство(а), см. описание. | Property(ies), see description. |
| `format` |  | Формат даты для `type="date"`. | Date format for `type="date"`. |
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `break` |  | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |

```html
<h2><txp:panorama_info type="title" /></h2><p><txp:panorama_info type="caption" escape="" /></p>
```

`viewer_url` — адрес, с которого просмотрщик загружает панораму: копия для просмотра (до 8192 px), если она есть, иначе оригинал (`url`). / `viewer_url` is the address the viewer loads the panorama from: the viewer copy (up to 8192 px) when there is one, otherwise the original (`url`).

<a id="txp-panorama-thumbnail"></a>

### `<txp:panorama_thumbnail />` — ReslexCMS

*одиночный / single*

**RU.** Миниатюра панорамы (`<img>`), при `link` — ссылкой (`file` — на файл, шаблон с `{id}`/`{name}`).

**EN.** Panorama thumbnail (`<img>`), linked with `link` (`file` — to the file, or a template with `{id}`/`{name}`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id` |  | ID панорамы; по умолчанию — текущий элемент. | Panorama ID; defaults to the current item. |
| `name` |  | Имя панорамы; по умолчанию — текущий элемент. | Panorama name; defaults to the current item. |
| `link` |  | `file` или шаблон URL с `{id}`, `{name}`. | `file` or a URL template with `{id}`, `{name}`. |
| `loading` | `lazy` | Атрибут `loading` (`lazy`, `eager`). | The `loading` attribute (`lazy`, `eager`). |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |

```html
<txp:panorama_thumbnail link="/tour/{name}" />
```

<a id="txp-if-panorama-geo"></a>

### `<txp:if_panorama_geo />` — ReslexCMS

*парный / container*

**RU.** Условие (форк): у панорамы есть координаты.

**EN.** Conditional (fork): the panorama has coordinates.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id` |  | ID панорамы; по умолчанию — текущий элемент. | Panorama ID; defaults to the current item. |
| `name` |  | Имя панорамы; по умолчанию — текущий элемент. | Panorama name; defaults to the current item. |

```html
<txp:if_panorama_geo><txp:panorama_map /></txp:if_panorama_geo>
```

<a id="txp-panorama-map"></a>

### `<txp:panorama_map />` — ReslexCMS

*одиночный или парный / single or container*

**RU.** Карта OSM с панорамами (форк), как `<txp:image_map>`.

**EN.** OSM map of panoramas (fork), like `<txp:image_map>`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id` |  | ID (можно несколько через запятую). | ID(s), comma-separated. |
| `name` |  | Имя (можно несколько через запятую). | Name(s), comma-separated. |
| `category` |  | Категория (имя), можно несколько через запятую. | Category name(s), comma-separated. |
| `author` |  | Логин(ы) автора через запятую. | Author login name(s), comma-separated. |
| `realname` |  | Настоящее имя автора (через запятую). | Author real name(s), comma-separated. |
| `month` |  | Месяц: `ГГГГ-ММ` (или `ГГГГ`, `ГГГГ-ММ-ДД`). | Month: `YYYY-MM` (or `YYYY`, `YYYY-MM-DD`). |
| `time` |  | Время: `past`, `future`, `any` или дата/выражение `strtotime`. | Time: `past`, `future`, `any` or a date/`strtotime` expression. |
| `exclude` |  | Исключить элементы (ID или имена через запятую). | Exclude items (IDs or names, comma-separated). |
| `limit` | `0` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `sort` |  | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `width` |  | Ширина (CSS: `px`, `em`, `rem`, `%`, `vw`; число — пиксели); пусто — по ширине контейнера. | Width (CSS: `px`, `em`, `rem`, `%`, `vw`; a bare number means pixels); empty — the container width. |
| `height` | `300px` | Высота (CSS: `px`, `em`, `rem`, `vh`, `%`; число — пиксели). | Height (CSS: `px`, `em`, `rem`, `vh`, `%`; a bare number means pixels). |
| `ratio` |  | Соотношение сторон вместо высоты: `16:9`, `4/3`, `1.5`. | Aspect ratio instead of the height: `16:9`, `4/3`, `1.5`. |
| `zoom` | `15` | Масштаб (1–19) для одного маркера или центра. | Zoom (1–19) for a single marker or the centre. |
| `min_zoom` |  | Минимальный масштаб (0–19). | Minimum zoom (0–19). |
| `max_zoom` |  | Максимальный масштаб (1–19); если меньше `min_zoom`, значения меняются местами. | Maximum zoom (1–19); swapped with `min_zoom` when smaller. |
| `center` |  | Центр карты `широта,долгота`; с ним карта выводится и без маркеров. | Map centre `latitude,longitude`; the map is shown even without markers. |
| `fit` | `1` | Вписать все маркеры в карту (1); 0 — использовать `zoom` и `center` (или первый маркер). | Fit all markers into the map (1); 0 — use `zoom` and `center` (or the first marker). |
| `padding` | `30` | Отступ при вписывании маркеров, пиксели (0–200). | Padding when fitting the markers, px (0–200). |
| `scroll` | `0` | Масштаб колёсиком мыши: `0`, `1`, `center` (относительно центра). | Mouse wheel zoom: `0`, `1`, `center` (around the centre). |
| `interactive` | `1` | Карту можно двигать и масштабировать; 0 — статичная карта. | The map can be dragged and zoomed; 0 — a static map. |
| `controls` | `1` | Кнопки масштаба. | Zoom buttons. |
| `fullscreen` | `0` | Кнопка полноэкранного режима. | Fullscreen button. |
| `scale` | `0` | Масштабная линейка. | Scale bar. |
| `open` | `0` | Открыть подсказку первого маркера. | Open the popup of the first marker. |
| `link` |  | Ссылка в подсказке: `file` или шаблон `/pano/{id}`. | Popup link: `file` or a template `/pano/{id}`. |
| `thumbnail` | `1` | Использовать миниатюру (1). | Use the thumbnail (1). |
| `assets` | `1` | Один раз подключить нужные CSS/JS (1); 0 — тема подключает их сама. | Output the required CSS/JS once (1); 0 if the theme loads them itself. |
| `tiles` |  | URL сервера тайлов; по умолчанию — из настроек. | Tile server URL; defaults to the preference. |
| `attribution` |  | HTML атрибуции карты; по умолчанию — из настроек. | Map attribution HTML; defaults to the preference. |
| `class` | `panorama-map` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |

```html
<txp:panorama_map category="tours" link="/pano/{id}">
    <txp:panorama_thumbnail /><br><txp:panorama_info type="title" />
</txp:panorama_map>
```

```html
<txp:panorama_map width="600" ratio="4:3" min_zoom="5" fullscreen="1" link="/pano/{id}" />
```

<a id="txp-if-first-panorama"></a>

### `<txp:if_first_panorama />` — ReslexCMS

*парный / container*

**RU.** Условие (форк): первая панорама в `<txp:panoramas>`.

**EN.** Conditional (fork): the first panorama in `<txp:panoramas>`.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_first_panorama><h2>Tours</h2></txp:if_first_panorama>
```

<a id="txp-if-last-panorama"></a>

### `<txp:if_last_panorama />` — ReslexCMS

*парный / container*

**RU.** Условие (форк): последняя панорама в `<txp:panoramas>`.

**EN.** Conditional (fork): the last panorama.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_last_panorama><hr></txp:if_last_panorama>
```

<a id="group-splats"></a>

## Gaussian Splat и погода (ReslexCMS) / Gaussian splats and weather (ReslexCMS)

Сплаты — файлы раздела «Файлы» с расширением `.ply`, `.compressed.ply`, `.sog`, `.spz`; показываются во встроенном SuperSplat Viewer (`?reslex_splat=ID`) или с superspl.at. Без `id`/`name` теги берут текущий файл `<txp:splats>`.

Splats are files of the Files panel with the `.ply`, `.compressed.ply`, `.sog` or `.spz` extension, shown in the bundled SuperSplat Viewer (`?reslex_splat=ID`) or from superspl.at. Without `id`/`name` the tags use the current file of `<txp:splats>`.

<a id="txp-splat"></a>

### `<txp:splat />` — ReslexCMS

*одиночный / single*

**RU.** Встраивает 3D-сцену: постер и кнопка запуска, по щелчку — iframe вьюера.

**EN.** Embeds a 3D scene: a poster with a start button; a click loads the viewer frame.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id` |  | ID файла; по умолчанию — текущий элемент. | File ID; defaults to the current item. |
| `name` |  | Имя файла. | File name. |
| `width` |  | Ширина (`100%`, `640px`, `640`). | Width. |
| `height` | `480px` | Высота (`70vh`, `480px`). | Height. |
| `start` | `click` | `click` — по щелчку, `auto` — сразу. | `click` — on click, `auto` — at once. |
| `source` | `auto` | `auto` (= `superspl`) — superspl.at, если указана сцена, иначе свой вьюер; `site` — всегда свой. | `auto` (= `superspl`) — superspl.at when a scene is set, else the own viewer; `site` — always the own one. |
| `poster` | `1` | Показывать постер до запуска. | Show the poster before start. |
| `start_label` |  | Текст кнопки (по умолчанию «Смотреть 3D-сцену»). | Button text. |
| `class` | `splat` | CSS-класс обёртки. | CSS class of the wrapper. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |
| `assets` | `1` | Подключить `splatview.css/js` (один раз на страницу). | Include `splatview.css/js` (once per page). |

```html
<txp:splat id="12" height="70vh" />
```

<a id="txp-splats"></a>

### `<txp:splats />` — ReslexCMS

*одиночный или парный / single or container*

**RU.** Список опубликованных сплатов; одиночный выводит `<txp:splat />` для каждого.

**EN.** Lists published splats; the single tag outputs `<txp:splat />` for each.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id` |  | Список ID (в этом порядке). | List of IDs (in this order). |
| `category` |  | Категории файлов (`*` — маска). | File categories (`*` — wildcard). |
| `author`, `realname` |  | Авторы. | Authors. |
| `month`, `time` | `past` | Как в `<txp:article_custom>`. | As in `<txp:article_custom>`. |
| `sort` | `created DESC` | Сортировка. | Sort order. |
| `limit`, `offset`, `pageby` | `10` | Количество, смещение, разбивка на страницы. | Count, offset, paging. |
| `form`, `break`, `wraptag`, `class`, `html_id` |  | Как у списков. | As for lists. |

```html
<txp:splats limit="6" wraptag="ul" break="li">
  <a href="<txp:splat_info type="viewer_url" />"><txp:splat_poster /><txp:splat_info /></a>
</txp:splats>
```

<a id="txp-splat-info"></a>

### `<txp:splat_info />` — ReslexCMS

*одиночный / single*

**RU.** Поля сплата. `type` (через запятую): `id`, `title`, `description`, `filename`, `format`, `ext`, `size`, `bytes`, `category`, `category_title`, `author`, `realname`, `created`, `modified`, `downloads`, `viewer_url`, `scene_url`, `poster_url`, `thumbnail_url`, `download_url`.

**EN.** Splat fields; `type` takes a comma-separated list of the names above.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id`, `name` |  | Файл; по умолчанию — текущий. | File; defaults to the current one. |
| `type` | `title` | Поля. | Fields. |
| `format` |  | Формат даты для `created`/`modified`. | Date format. |
| `escape` | `1` | Экранировать HTML. | Escape HTML. |
| `wraptag`, `break`, `class` |  | Обёртка. | Wrapper. |

<a id="txp-splat-poster"></a>

### `<txp:splat_poster />` — ReslexCMS

*одиночный / single*

**RU.** Постер сплата (`<img>`), миниатюра по умолчанию; пусто, если постера нет.

**EN.** The splat poster (`<img>`), the thumbnail by default; empty without a poster.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `id`, `name` |  | Файл. | File. |
| `thumbnail` | `1` | `0` — полноразмерное изображение. | `0` — the full image. |
| `alt` |  | По умолчанию — заголовок. | Defaults to the title. |
| `class` | `splat-thumb` | CSS-класс. | CSS class. |
| `html_id`, `loading` | `lazy` | `id`, `loading`. | `id`, `loading`. |

<a id="txp-if-splat"></a>

### `<txp:if_splat />` — ReslexCMS

*парный / container*

**RU.** Условие: файл — опубликованный сплат; `poster="1"` — есть постер, `superspl="1"` — есть сцена на superspl.at (`0` — наоборот).

**EN.** Conditional: the file is a published splat; `poster`, `superspl` also test the poster and the superspl.at scene.

```html
<txp:if_splat superspl="1"><a href="<txp:splat_info type="scene_url" />">superspl.at</a></txp:if_splat>
```

<a id="txp-weather"></a>

### `<txp:weather />` — ReslexCMS

*одиночный / single*

**RU.** Текущая погода (Open-Meteo, кэш сайта; Настройки → Погода). `type` через запятую: `main` (`−2°, снег`), `title`, `temp`, `feels`, `summary`, `wind`, `note`, `line`, `humidity`, `updated`, `code`, `state` (`ok`, `stale`, `empty`), `age`, `ttl`, `url` (JSON `?reslex_weather=1` для обновления скриптом).

**EN.** Current weather (Open-Meteo, cached by the site; Preferences → Weather); `type` takes the names above.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `type` | `main` | Поля. | Fields. |
| `escape` | `1` | Экранировать HTML. | Escape HTML. |
| `wraptag`, `break`, `class` |  | Обёртка. | Wrapper. |

```html
<txp:if_weather><p><txp:weather type="title" />: <txp:weather /> · <txp:weather type="line" /></p></txp:if_weather>
```

<a id="txp-if-weather"></a>

### `<txp:if_weather />` — ReslexCMS

*парный / container*

**RU.** Условие: погода включена и заданы координаты; `data="1"` — уже есть сохранённая погода.

**EN.** Conditional: the weather is on and has coordinates; `data="1"` — stored weather exists.

<a id="group-support"></a>

## Участники и поддержка (ReslexCMS) / Members and support (ReslexCMS)

<a id="txp-member-account"></a>

### `<txp:member_account />` — ReslexCMS

*одиночный / single*

**RU.** Весь личный кабинет одним тегом (форк): гостю — вход, регистрация, поиск обращения по номеру (и новое обращение, если разрешены гостевые); участнику — обзор, обращения, новое обращение, чат, wiki (`?view=wiki`, страница — `&page=slug`, поиск — `&q=`), профиль. Вкладка выбирается параметром `?view=`. Страница помечается как приватная (`noindex`).

**EN.** The whole member area in one tag (fork): for guests — login, registration, ticket lookup (and a new ticket if guest tickets are allowed); for members — overview, tickets, new ticket, chat, wiki (`?view=wiki`, a page with `&page=slug`, search with `&q=`), profile. The tab is chosen via `?view=`. The page is marked private (`noindex`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<!-- page "account" -->
<main><txp:member_account /></main>
```

<a id="txp-member-bar"></a>

### `<txp:member_bar />` — ReslexCMS

*одиночный / single*

**RU.** Панель участника (форк): «Войти / Регистрация» или имя и «Выйти».

**EN.** Member bar (fork): «Log in / Sign up» or the name and «Log out».

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `assets` | `1` | Один раз подключить нужные CSS/JS (1); 0 — тема подключает их сама. | Output the required CSS/JS once (1); 0 if the theme loads them itself. |

```html
<header><txp:member_bar class="top-bar" /></header>
```

<a id="txp-support-messages"></a>

### `<txp:support_messages />` — ReslexCMS

*одиночный / single*

**RU.** Флеш-сообщения модуля поддержки (форк): «Письмо отправлено», «Ссылка недействительна» и т. п.

**EN.** Flash messages of the support module (fork): «E-mail sent», «Link invalid» etc.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:support_messages />
```

<a id="txp-if-member"></a>

### `<txp:if_member />` — ReslexCMS

*парный / container*

**RU.** Условие (форк): посетитель вошёл как участник.

**EN.** Conditional (fork): a member is logged in.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_member>
    Hello, <txp:member_info type="name" />! <txp:member_logout />
<txp:else />
    <txp:login_button /> <txp:register_button />
</txp:if_member>
```

<a id="txp-if-support-online"></a>

### `<txp:if_support_online />` — ReslexCMS

*парный / container*

**RU.** Условие (форк): сотрудники поддержки сейчас в сети (чат).

**EN.** Conditional (fork): support staff are online (chat).

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_support_online>We are online<txp:else />Leave a message</txp:if_support_online>
```

<a id="txp-member-info"></a>

### `<txp:member_info />` — ReslexCMS

*одиночный / single*

**RU.** Данные вошедшего участника (форк). `type`: `name`, `first_name` (первое слово имени), `initials` (до двух букв), `email`, `phone`, `created`, `last_login`, `tickets`, `open_tickets`.

**EN.** Data of the logged-in member (fork). `type`: `name`, `first_name` (first word of the name), `initials` (up to two letters), `email`, `phone`, `created`, `last_login`, `tickets`, `open_tickets`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `type` | `name` | Поле, см. описание. | Field, see description. |
| `default` |  | Значение для гостя. | Value for guests. |

```html
Open tickets: <txp:member_info type="open_tickets" default="0" />
```

<a id="txp-wiki-url"></a>

### `<txp:wiki_url />` — ReslexCMS

*одиночный / single*

**RU.** Адрес wiki участников в личном кабинете (форк) или одной её страницы; при выключенной wiki — пусто (ссылку можно скрыть через `<txp:evaluate test="wiki_url">`).

**EN.** Address of the members' wiki in the personal account (fork) or of one of its pages; empty when the wiki is off (hide the link with `<txp:evaluate test="wiki_url">`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `page` |  | Адрес (slug) страницы wiki; пусто — список страниц. | Slug of a wiki page; empty for the list of pages. |

```html
<a href="<txp:wiki_url page="getting-started" />">Getting started</a>
```

<a id="txp-privacy-policy"></a>

### `<txp:privacy_policy />` — ReslexCMS

*одиночный / single*

**RU.** Политика конфиденциальности, собранная из настроек сайта (Настройки → Приватность): оператор и контакт, какие данные собираются, цели и основания (152-ФЗ, GDPR), сроки хранения, таблица cookie, сторонние сервисы (карты, superspl.at, погода), права посетителя. Включённые и выключенные функции (чат, комментарии, журнал, прокси карт) сразу меняют текст.

**EN.** Privacy policy made from the site settings (Preferences → Privacy): controller and contact, data collected, purposes and legal bases (152-FZ, GDPR), retention, a cookie table, other services (maps, superspl.at, weather), visitor rights. Enabling or disabling features (chat, comments, visit log, map proxy) changes the text at once.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки. | Class of a wrapper element. |

```html
<h1>Политика конфиденциальности</h1>
<txp:privacy_policy />
```

<a id="txp-privacy-url"></a>

### `<txp:privacy_url />` — ReslexCMS

*одиночный / single*

**RU.** Адрес политики конфиденциальности: своя страница из настройки `privacy_url`, иначе раздел `privacy`, иначе страница в личном кабинете (`?view=privacy`). Пусто, если нет ни того, ни другого.

**EN.** Address of the privacy policy: the own page from the `privacy_url` preference, otherwise the `privacy` section, otherwise the page in the personal account (`?view=privacy`). Empty when there is none.

```html
<txp:evaluate test="privacy_url"><a href="<txp:privacy_url />">Privacy policy</a></txp:evaluate>
```

<a id="txp-register-button"></a>

### `<txp:register_button />` — ReslexCMS

*одиночный / single*

**RU.** Кнопка «Регистрация» (форк); скрыта для вошедших и при выключенной регистрации.

**EN.** «Sign up» button (fork); hidden for members and when registration is off.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `label` |  | Текст кнопки; по умолчанию — из языкового файла. | Button text; defaults to the language string. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `assets` | `1` | Один раз подключить нужные CSS/JS (1); 0 — тема подключает их сама. | Output the required CSS/JS once (1); 0 if the theme loads them itself. |

```html
<txp:register_button label="Join" />
```

<a id="txp-login-button"></a>

### `<txp:login_button />` — ReslexCMS

*одиночный / single*

**RU.** Кнопка «Войти» (форк); скрыта для вошедших.

**EN.** «Log in» button (fork); hidden for members.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `label` |  | Текст кнопки; по умолчанию — из языкового файла. | Button text; defaults to the language string. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `assets` | `1` | Один раз подключить нужные CSS/JS (1); 0 — тема подключает их сама. | Output the required CSS/JS once (1); 0 if the theme loads them itself. |

```html
<txp:login_button class="btn" />
```

<a id="txp-account-button"></a>

### `<txp:account_button />` — ReslexCMS

*одиночный / single*

**RU.** Кнопка «Личный кабинет» (форк); гостю ведёт на вход.

**EN.** «My account» button (fork); leads guests to login.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `label` |  | Текст кнопки; по умолчанию — из языкового файла. | Button text; defaults to the language string. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `assets` | `1` | Один раз подключить нужные CSS/JS (1); 0 — тема подключает их сама. | Output the required CSS/JS once (1); 0 if the theme loads them itself. |

```html
<txp:account_button />
```

<a id="txp-ticket-button"></a>

### `<txp:ticket_button />` — ReslexCMS

*одиночный / single*

**RU.** Кнопка «Новое обращение» (форк); для гостей — только если разрешены гостевые обращения.

**EN.** «New ticket» button (fork); for guests only when guest tickets are allowed.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `label` |  | Текст кнопки; по умолчанию — из языкового файла. | Button text; defaults to the language string. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `assets` | `1` | Один раз подключить нужные CSS/JS (1); 0 — тема подключает их сама. | Output the required CSS/JS once (1); 0 if the theme loads them itself. |

```html
<txp:ticket_button label="Contact support" />
```

<a id="txp-member-logout"></a>

### `<txp:member_logout />` — ReslexCMS

*одиночный / single*

**RU.** Кнопка «Выйти» (форк; маленькая POST-форма с токеном).

**EN.** «Log out» button (fork; a small POST form with a token).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `label` |  | Текст кнопки. | Button text. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `return` |  | Адрес, куда вернуться после действия. | URL to return to after the action. |

```html
<txp:member_logout return="/" />
```

<a id="txp-member-register-form"></a>

### `<txp:member_register_form />` — ReslexCMS

*одиночный / single*

**RU.** Форма регистрации участника (форк): имя, e-mail, пароль, телефон (`phone="1"`). Письмо с подтверждением.

**EN.** Member registration form (fork): name, e-mail, password, phone (`phone="1"`). Sends a confirmation e-mail.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `phone` | `0` | Показывать поле «Телефон» (1). | Show the «Phone» field (1). |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<txp:member_register_form phone="1" />
```

<a id="txp-member-login-form"></a>

### `<txp:member_login_form />` — ReslexCMS

*одиночный / single*

**RU.** Форма входа участника (форк).

**EN.** Member login form (fork).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `return` |  | Адрес, куда вернуться после действия. | URL to return to after the action. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<txp:member_login_form return="/account/" />
```

<a id="txp-member-reset-form"></a>

### `<txp:member_reset_form />` — ReslexCMS

*одиночный / single*

**RU.** Форма сброса пароля (форк): запрос письма и ввод нового пароля по ссылке.

**EN.** Password reset form (fork): request an e-mail and set a new password via the link.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<txp:member_reset_form />
```

<a id="txp-member-resend-form"></a>

### `<txp:member_resend_form />` — ReslexCMS

*одиночный / single*

**RU.** Повторная отправка письма подтверждения (форк).

**EN.** Resend the confirmation e-mail (fork).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<txp:member_resend_form />
```

<a id="txp-member-profile-form"></a>

### `<txp:member_profile_form />` — ReslexCMS

*одиночный / single*

**RU.** Профиль участника (форк): имя, телефон, смена пароля, удаление аккаунта.

**EN.** Member profile (fork): name, phone, password change, account deletion.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `delete` | `1` | Показывать кнопку удаления аккаунта (1/0). | Show the delete-account button (1/0). |

```html
<txp:member_profile_form delete="0" />
```

<a id="txp-ticket-form"></a>

### `<txp:ticket_form />` — ReslexCMS

*одиночный / single*

**RU.** Форма нового обращения (форк): отдел, тема, сообщение, вложения.

**EN.** New ticket form (fork): department, subject, message, attachments.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `department` |  | ID отдела, выбранного по умолчанию. | Preselected department ID. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<txp:ticket_form department="2" />
```

<a id="txp-ticket-list"></a>

### `<txp:ticket_list />` — ReslexCMS

*одиночный / single*

**RU.** Обращения вошедшего участника (форк).

**EN.** Tickets of the logged-in member (fork).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `status` | `all` | `all`, `open`, `closed`. | `all`, `open`, `closed`. |
| `limit` | `50` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<txp:ticket_list status="open" limit="10" />
```

<a id="txp-ticket-view"></a>

### `<txp:ticket_view />` — ReslexCMS

*одиночный / single*

**RU.** Просмотр обращения с перепиской и формой ответа (форк; по `?ticket=` или ключу доступа гостя).

**EN.** Ticket view with the conversation and reply form (fork; by `?ticket=` or a guest access key).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<txp:ticket_view />
```

<a id="txp-ticket-lookup-form"></a>

### `<txp:ticket_lookup_form />` — ReslexCMS

*одиночный / single*

**RU.** Поиск обращения гостем по номеру и e-mail (форк).

**EN.** Guest ticket lookup by number and e-mail (fork).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |

```html
<txp:ticket_lookup_form />
```

<a id="txp-chat-button"></a>

### `<txp:chat_button />` — ReslexCMS

*одиночный / single*

**RU.** Плавающая кнопка онлайн-чата (форк).

**EN.** Floating live chat button (fork).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `label` |  | Текст кнопки. | Button text. |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `position` | `right` | Положение: `right` или `left`. | Position: `right` or `left`. |
| `assets` | `1` | Один раз подключить нужные CSS/JS (1); 0 — тема подключает их сама. | Output the required CSS/JS once (1); 0 if the theme loads them itself. |

```html
<txp:chat_button label="Ask us" position="left" />
```

<a id="txp-chat-widget"></a>

### `<txp:chat_widget />` — ReslexCMS

*одиночный / single*

**RU.** Встроенное окно чата на странице (форк).

**EN.** Inline chat window on the page (fork).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `assets` | `1` | Один раз подключить нужные CSS/JS (1); 0 — тема подключает их сама. | Output the required CSS/JS once (1); 0 if the theme loads them itself. |

```html
<txp:chat_widget />
```

<a id="group-search"></a>

## Поиск / Search

<a id="txp-search-input"></a>

### `<txp:search_input />`

*одиночный или парный / single or container*

**RU.** Форма поиска по сайту.

**EN.** Site search form.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `form` |  | Своя форма поиска. | Custom search form. |
| `wraptag` | `p` | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `class` | `search_input` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `size` | `15` | Атрибут `size` поля. | The `size` attribute. |
| `html_id` |  | Атрибут `id` обёртки. | The `id` attribute of the wrapper. |
| `label` | gTxt `search` | Подпись (текст) перед выводом или на кнопке/ссылке. | Label text (before the output or on the button/link). |
| `aria_label` |  | Атрибут `aria-label` поля. | The `aria-label` attribute of the field. |
| `placeholder` |  | Атрибут `placeholder` поля. | The `placeholder` attribute of the field. |
| `button` |  | Текст кнопки отправки; пусто — без кнопки. | Submit button text; empty for no button. |
| `section` |  | Раздел для страницы результатов. | Section for the results page. |
| `match` | `exact` | Режим поиска: `exact`, `any`, `all`. | Search mode: `exact`, `any`, `all`. |

```html
<txp:search_input placeholder="Search…" button="Go" section="search" wraptag="" />
```

<a id="txp-search-term"></a>

### `<txp:search_term />`

*одиночный / single*

**RU.** Строка поиска (экранированная).

**EN.** The search query (escaped).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |

```html
<h1>Results for “<txp:search_term />”</h1>
```

<a id="txp-search-result-title"></a>

### `<txp:search_result_title />`

*одиночный / single*

**RU.** Заголовок найденной статьи (ссылкой).

**EN.** Found article title (linked).

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<h3><txp:search_result_title /></h3>
```

<a id="txp-search-result-excerpt"></a>

### `<txp:search_result_excerpt />`

*одиночный / single*

**RU.** Фрагменты текста с подсвеченными словами запроса.

**EN.** Text fragments with the search words highlighted.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `hilight` | `strong` | Тег для подсветки найденных слов. | Tag used to highlight the search words. |
| `limit` | `5` | Число фрагментов. | Number of fragments. |
| `separator` | `" &#8230;"` | Разделитель фрагментов. | Fragment separator. |

```html
<p><txp:search_result_excerpt hilight="mark" limit="3" /></p>
```

<a id="txp-search-result-url"></a>

### `<txp:search_result_url />`

*одиночный / single*

**RU.** URL найденной статьи.

**EN.** Found article URL.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<a href="<txp:search_result_url />"><txp:search_result_url /></a>
```

<a id="txp-search-result-date"></a>

### `<txp:search_result_date />` — устаревший / deprecated

*одиночный / single*

**RU.** Дата найденной статьи. **Устаревший** — используйте `<txp:posted />`.

**EN.** Found article date. **Deprecated** — use `<txp:posted />`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `calendar` |  | Календарь ICU (`persian`, `buddhist` …). | ICU calendar (`persian`, `buddhist` …). |
| `format` |  | Формат `strftime` или `iso8601`, `w3cdtf`, `rfc822`, `since`; по умолчанию — из настроек. | `strftime` format or `iso8601`, `w3cdtf`, `rfc822`, `since`; defaults to the preference. |
| `gmt` |  | Выводить время по Гринвичу (1). | Output GMT/UTC time (1). |
| `lang` |  | Язык (код, например `ru`). | Language code (e.g. `en`). |
| `time` | `posted` | Поле даты (предустановлено для этого тега). | Date field (preset for this tag). |
| `type` | `article` | Контекст (предустановлен для этого тега). | Context (preset for this tag). |

```html
<txp:posted />
```

<a id="txp-search-result-count"></a>

### `<txp:search_result_count />` — устаревший / deprecated

*одиночный / single*

**RU.** Число результатов. **Устаревший** — используйте `<txp:items_count />`.

**EN.** Result count. **Deprecated** — use `<txp:items_count />`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `text` |  | Текст после числа. | Text after the number. |
| `pageby` | `1` | Элементов на страницу для `<txp:newer>`, `<txp:older>`, `<txp:pages>`; по умолчанию = `limit`. | Items per page for `<txp:newer>`, `<txp:older>`, `<txp:pages>`; defaults to `limit`. |

```html
<txp:items_count />
```

<a id="txp-if-search"></a>

### `<txp:if_search />`

*парный / container*

**RU.** Условие: страница результатов поиска.

**EN.** Conditional: this is a search results page.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_search>
    <txp:article searchform="search_results" />
<txp:else />
    <txp:article />
</txp:if_search>
```

<a id="txp-if-search-results"></a>

### `<txp:if_search_results />`

*парный / container*

**RU.** Условие: число результатов поиска в диапазоне `min`…`max`.

**EN.** Conditional: the result count is between `min` and `max`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `min` | `1` | Минимальное число. | Minimum count. |
| `max` | `0` | Максимальное число (0 — без ограничения). | Maximum count (0 — no limit). |
| `pageby` | `1` | Считать страницы вместо статей (`1` или число на страницу). | Count pages instead of articles. |

```html
<txp:if_search_results><txp:items_count /><txp:else />Nothing found.</txp:if_search_results>
```

<a id="group-files"></a>

## Файлы / Files

<a id="txp-file-download-list"></a>

### `<txp:file_download_list />`

*одиночный или парный / single or container*

**RU.** Список файлов для скачивания.

**EN.** List of downloadable files.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `break` | `br` | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |
| `category` |  | Категория (имя), можно несколько через запятую. | Category name(s), comma-separated. |
| `author` |  | Логин(ы) автора через запятую. | Author login name(s), comma-separated. |
| `realname` |  | Настоящее имя автора (через запятую). | Author real name(s), comma-separated. |
| `exclude` |  | Исключить элементы (ID или имена через запятую). | Exclude items (IDs or names, comma-separated). |
| `auto_detect` | `category, author` | Какие параметры URL учитывать автоматически (`category`, `author` …); пусто — не учитывать. | Which URL parameters to pick up automatically (`category`, `author` …); empty to disable. |
| `class` | `file_download_list` | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `form` | `files` | Форма элемента (`files`). | Item form (`files`). |
| `id` |  | ID (можно несколько через запятую). | ID(s), comma-separated. |
| `pageby` |  | Элементов на страницу для `<txp:newer>`, `<txp:older>`, `<txp:pages>`; по умолчанию = `limit`. | Items per page for `<txp:newer>`, `<txp:older>`, `<txp:pages>`; defaults to `limit`. |
| `limit` | `10` | Максимальное число элементов (0 — без ограничения). | Maximum number of items (0 — no limit). |
| `offset` | `0` | Пропустить N первых элементов. | Skip the first N items. |
| `month` |  | Месяц: `ГГГГ-ММ` (или `ГГГГ`, `ГГГГ-ММ-ДД`). | Month: `YYYY-MM` (or `YYYY`, `YYYY-MM-DD`). |
| `time` |  | Время: `past`, `future`, `any` или дата/выражение `strtotime`. | Time: `past`, `future`, `any` or a date/`strtotime` expression. |
| `sort` | `filename asc` | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `status` | `live` | Статус файлов (`live`, `hidden`, `pending`). | File status (`live`, `hidden`, `pending`). |

```html
<txp:file_download_list category="docs" wraptag="ul" break="li">
    <a href="<txp:file_download_link />"><txp:file_download_name title="1" /></a>
    (<txp:file_download_size format="auto" />)
</txp:file_download_list>
```

<a id="txp-file-download"></a>

### `<txp:file_download />`

*одиночный / single*

**RU.** Один файл через форму (по `id` или `filename`).

**EN.** A single file rendered with a form (by `id` or `filename`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `filename` |  | Имя файла; по умолчанию — текущий. | File name; defaults to the current one. |
| `form` | `files` | Форма для вывода каждого элемента; вместо неё можно использовать содержимое парного тега. | Form used for each item; the container content can be used instead. |
| `id` |  | ID файла; по умолчанию — текущий элемент. | File ID; defaults to the current item. |
| `sort` |  | Сортировка: `поле asc\|desc` через запятую, `rand()`. | Sort order: `field asc\|desc`, comma-separated, or `rand()`. |
| `type` |  | Контекст поля (`custom_field`), из которого берётся ID. | Custom-field context providing the ID. |

```html
<txp:file_download id="3" form="files" />
```

<a id="txp-file-download-info"></a>

### `<txp:file_download_info />`

*одиночный / single*

**RU.** Свойства файла. `type`: `id`, `filename`, `title`, `category`, `category_title`, `description`, `ext`, `mime`, `author`, `size`, `downloads`, `status`, `created`, `modified`.

**EN.** File properties. `type`: `id`, `filename`, `title`, `category`, `category_title`, `description`, `ext`, `mime`, `author`, `size`, `downloads`, `status`, `created`, `modified`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `filename` |  | Имя файла; по умолчанию — текущий. | File name; defaults to the current one. |
| `id` |  | ID файла; по умолчанию — текущий элемент. | File ID; defaults to the current item. |
| `type` | `description` | Свойство(а), см. описание. | Property(ies), see description. |
| `escape` | `html` | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |
| `wraptag` |  | HTML-тег-обёртка всего вывода (без `<>`). | HTML tag wrapped around the whole output (no `<>`). |
| `class` |  | CSS-класс обёртки или элемента. | CSS class of the wrapper or element. |
| `break` |  | Разделитель элементов: HTML-тег без `<>` (`li`, `br`) или произвольная строка. | Item separator: an HTML tag name (`li`, `br`) or any string. |

```html
<txp:file_download_info type="title, ext" break=" " />
```

<a id="txp-file-download-link"></a>

### `<txp:file_download_link />`

*одиночный или парный / single or container*

**RU.** Ссылка на скачивание (счётчик загрузок); одиночный тег — URL.

**EN.** Download link (counted); the single tag outputs the URL.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `download` |  | Ссылка на прямое скачивание без счётчика страницы. | Direct download link. |
| `filename` |  | Имя файла; по умолчанию — текущий. | File name; defaults to the current one. |
| `id` |  | ID файла; по умолчанию — текущий элемент. | File ID; defaults to the current item. |

```html
<txp:file_download_link id="3">Download PDF</txp:file_download_link>
```

<a id="txp-file-download-size"></a>

### `<txp:file_download_size />`

*одиночный / single*

**RU.** Размер файла.

**EN.** File size.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `decimals` | `2` | Знаков после запятой. | Decimal places. |
| `format` |  | `b`, `kb`, `mb`, `gb`, `auto`. | `b`, `kb`, `mb`, `gb`, `auto`. |

```html
<txp:file_download_size format="auto" decimals="1" />
```

<a id="txp-file-download-id"></a>

### `<txp:file_download_id />`

*одиночный / single*

**RU.** ID файла.

**EN.** File ID.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:file_download_id />
```

<a id="txp-file-download-name"></a>

### `<txp:file_download_name />`

*одиночный / single*

**RU.** Имя файла или его заголовок (`title="1"`).

**EN.** File name or title (`title="1"`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `title` | `0` | Атрибут `title` или показывать название вместо имени (1). | The `title` attribute, or show the title instead of the name (1). |

```html
<txp:file_download_name title="1" />
```

<a id="txp-file-download-category"></a>

### `<txp:file_download_category />`

*одиночный / single*

**RU.** Категория файла.

**EN.** File category.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `title` | `0` | Атрибут `title` или показывать название вместо имени (1). | The `title` attribute, or show the title instead of the name (1). |

```html
<txp:file_download_category title="1" />
```

<a id="txp-file-download-author"></a>

### `<txp:file_download_author />`

*одиночный / single*

**RU.** Автор файла.

**EN.** File author.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `link` | `0` | Вывести как ссылку (1/0). | Output as a link (1/0). |
| `title` | `1` | Атрибут `title` или показывать название вместо имени (1). | The `title` attribute, or show the title instead of the name (1). |
| `section` |  | Раздел (имя), можно несколько через запятую. | Section name(s), comma-separated. |
| `this_section` |  | Ссылка в пределах текущего раздела (1). | Link within the current section (1). |

```html
<txp:file_download_author link="1" />
```

<a id="txp-file-download-downloads"></a>

### `<txp:file_download_downloads />`

*одиночный / single*

**RU.** Число скачиваний.

**EN.** Download count.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:file_download_downloads /> downloads
```

<a id="txp-file-download-description"></a>

### `<txp:file_download_description />`

*одиночный / single*

**RU.** Описание файла.

**EN.** File description.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `escape` |  | Экранирование вывода (см. глобальный атрибут `escape`). | Output escaping (see the global `escape` attribute). |

```html
<txp:file_download_description />
```

<a id="txp-file-download-created"></a>

### `<txp:file_download_created />`

*одиночный / single*

**RU.** Дата загрузки файла (как `<txp:date>`).

**EN.** File upload date (as `<txp:date>`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `calendar` |  | Календарь ICU (`persian`, `buddhist` …). | ICU calendar (`persian`, `buddhist` …). |
| `format` |  | Формат `strftime` или `iso8601`, `w3cdtf`, `rfc822`, `since`; по умолчанию — из настроек. | `strftime` format or `iso8601`, `w3cdtf`, `rfc822`, `since`; defaults to the preference. |
| `gmt` |  | Выводить время по Гринвичу (1). | Output GMT/UTC time (1). |
| `lang` |  | Язык (код, например `ru`). | Language code (e.g. `en`). |
| `time` | `created` | Поле даты (предустановлено для этого тега). | Date field (preset for this tag). |
| `type` | `file` | Контекст (предустановлен для этого тега). | Context (preset for this tag). |

```html
<txp:file_download_created format="%d.%m.%Y" />
```

<a id="txp-file-download-modified"></a>

### `<txp:file_download_modified />`

*одиночный / single*

**RU.** Дата изменения файла.

**EN.** File modification date.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `calendar` |  | Календарь ICU (`persian`, `buddhist` …). | ICU calendar (`persian`, `buddhist` …). |
| `format` |  | Формат `strftime` или `iso8601`, `w3cdtf`, `rfc822`, `since`; по умолчанию — из настроек. | `strftime` format or `iso8601`, `w3cdtf`, `rfc822`, `since`; defaults to the preference. |
| `gmt` |  | Выводить время по Гринвичу (1). | Output GMT/UTC time (1). |
| `lang` |  | Язык (код, например `ru`). | Language code (e.g. `en`). |
| `time` | `modified` | Поле даты (предустановлено для этого тега). | Date field (preset for this tag). |
| `type` | `file` | Контекст (предустановлен для этого тега). | Context (preset for this tag). |

```html
<txp:file_download_modified />
```

<a id="txp-if-first-file"></a>

### `<txp:if_first_file />`

*парный / container*

**RU.** Условие: первый файл в списке.

**EN.** Conditional: the first file in the list.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_first_file><ul></txp:if_first_file>
```

<a id="txp-if-last-file"></a>

### `<txp:if_last_file />`

*парный / container*

**RU.** Условие: последний файл в списке.

**EN.** Conditional: the last file in the list.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_last_file></ul></txp:if_last_file>
```

<a id="group-cond"></a>

## Условные теги / Conditional tags

<a id="txp-if-individual-article"></a>

### `<txp:if_individual_article />`

*парный / container*

**RU.** Условие: страница отдельной статьи.

**EN.** Conditional: an individual article page.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_individual_article><txp:link_to_prev /> <txp:link_to_next /></txp:if_individual_article>
```

<a id="txp-if-article-list"></a>

### `<txp:if_article_list />`

*парный / container*

**RU.** Условие: страница списка статей. `type` уточняет, что задано в URL: `s`, `c`, `q`, `month`, `author`.

**EN.** Conditional: an article list page. `type` narrows it down by URL parameters: `s`, `c`, `q`, `month`, `author`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `type` |  | Параметр(ы) URL, `1` — любой из перечисленных. | URL parameter(s), `1` — any of them. |

```html
<txp:if_article_list type="c"><h1><txp:category title="1" /></h1></txp:if_article_list>
```

<a id="txp-if-excerpt"></a>

### `<txp:if_excerpt />`

*парный / container*

**RU.** Условие: у статьи есть отрывок.

**EN.** Conditional: the article has an excerpt.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_excerpt><txp:excerpt /><txp:else /><txp:body /></txp:if_excerpt>
```

<a id="txp-if-category"></a>

### `<txp:if_category />`

*парный / container*

**RU.** Условие по категории страницы (или текущей в `<txp:category_list>`).

**EN.** Conditional on the page category (or the current one in `<txp:category_list>`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `category` |  | Проверяемая категория; `1` — текущая из списка. | Category to test; `1` — current list category. |
| `type` |  | Тип категории. | Category type. |
| `name` |  | Имена для сравнения. | Names to compare with. |
| `parent` | `0` | Родитель (имя) или уровень. | Parent (name) or level. |
| `level` |  | Уровень вложенности категории. | Category nesting level. |

```html
<txp:if_category name="news,events">…</txp:if_category>
<txp:if_category parent="travel">Travel subcategory</txp:if_category>
```

<a id="txp-if-article-category"></a>

### `<txp:if_article_category />`

*парный / container*

**RU.** Условие: у статьи есть категория (или одна из `name`).

**EN.** Conditional: the article has a category (or one of `name`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имена категорий. | Category names. |
| `number` |  | Номер категории статьи (1 или 2). | Article category number (1 or 2). |

```html
<txp:if_article_category name="sale" number="1">On sale</txp:if_article_category>
```

<a id="txp-if-section"></a>

### `<txp:if_section />`

*парный / container*

**RU.** Условие по разделу страницы (`name=""` — главная).

**EN.** Conditional on the page section (`name=""` — home).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `filter` |  | Только разделы с включённым свойством (`on_frontpage`, `in_rss`, `searchable`). | Only sections with the given flag set (`on_frontpage`, `in_rss`, `searchable`). |
| `name` |  | Имена разделов. | Section names. |
| `section` |  | Проверяемый раздел; `1` — текущий из `<txp:section_list>`. | Section to test; `1` — current list section. |

```html
<txp:if_section name="">Home<txp:else /><txp:section title="1" /></txp:if_section>
```

<a id="txp-if-article-section"></a>

### `<txp:if_article_section />`

*парный / container*

**RU.** Условие: раздел текущей статьи.

**EN.** Conditional: the current article section.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `filter` |  | Только разделы с включённым свойством (`on_frontpage`, `in_rss`, `searchable`). | Only sections with the given flag set (`on_frontpage`, `in_rss`, `searchable`). |
| `name` |  | Имена разделов. | Section names. |

```html
<txp:if_article_section name="blog">Blog post</txp:if_article_section>
```

<a id="txp-if-first-article"></a>

### `<txp:if_first_article />`

*парный / container*

**RU.** Условие: первая статья в списке.

**EN.** Conditional: the first article in the list.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_first_article><ul></txp:if_first_article>
```

<a id="txp-if-last-article"></a>

### `<txp:if_last_article />`

*парный / container*

**RU.** Условие: последняя статья в списке.

**EN.** Conditional: the last article in the list.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_last_article></ul></txp:if_last_article>
```

<a id="txp-if-first-category"></a>

### `<txp:if_first_category />`

*парный / container*

**RU.** Условие: первая категория в списке.

**EN.** Conditional: the first category in the list.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_first_category><ul></txp:if_first_category>
```

<a id="txp-if-last-category"></a>

### `<txp:if_last_category />`

*парный / container*

**RU.** Условие: последняя категория в списке.

**EN.** Conditional: the last category in the list.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_last_category></ul></txp:if_last_category>
```

<a id="txp-if-first-section"></a>

### `<txp:if_first_section />`

*парный / container*

**RU.** Условие: первый раздел в списке.

**EN.** Conditional: the first section in the list.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_first_section><ul></txp:if_first_section>
```

<a id="txp-if-last-section"></a>

### `<txp:if_last_section />`

*парный / container*

**RU.** Условие: последний раздел в списке.

**EN.** Conditional: the last section in the list.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:if_last_section></ul></txp:if_last_section>
```

<a id="txp-if-logged-in"></a>

### `<txp:if_logged_in />`

*парный / container*

**RU.** Условие: посетитель вошёл в админку (пользователь Textpattern, не участник поддержки).

**EN.** Conditional: the visitor is logged into the admin (a Textpattern user, not a support member).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `group` |  | Группа(ы) пользователей. | User group(s). |
| `name` |  | Логины. | Logins. |

```html
<txp:if_logged_in group="publisher">[Edit]</txp:if_logged_in>
```

<a id="txp-password-protect"></a>

### `<txp:password_protect />`

*одиночный / single*

**RU.** HTTP Basic-авторизация для страницы.

**EN.** HTTP Basic authentication for the page.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `login` |  | Логин для HTTP-авторизации. | HTTP authentication login. |
| `pass` |  | Пароль для HTTP-авторизации. | HTTP authentication password. |
| `privs` |  | Пускать пользователей админки с этими правами. | Allow admin users with these privileges. |

```html
<txp:password_protect login="guest" pass="secret" />
```

<a id="txp-if-request"></a>

### `<txp:if_request />`

*парный / container*

**RU.** Условие по данным запроса: параметр GET/POST/COOKIE/SERVER/HEADER.

**EN.** Conditional on request data: GET/POST/COOKIE/SERVER/HEADER parameter.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя параметра. | Parameter name. |
| `type` | `request` | `request`, `get`, `post`, `cookie`, `session`, `server`, `header`, `system`, `name`. | `request`, `get`, `post`, `cookie`, `session`, `server`, `header`, `system`, `name`. |
| `value` |  | Значение для сравнения; без него — проверка на непустоту. | Value to compare with; without it — non-empty test. |
| `match` |  | Способ сравнения: `exact`, `any`, `all`, `pattern` (regex), `begins`, `ends`, `contains`, `fuzzy`, `<`, `>` … | Comparison: `exact`, `any`, `all`, `pattern` (regex), `begins`, `ends`, `contains`, `fuzzy`, `<`, `>` … |
| `separator` |  | Разделитель, если значение — список. | Separator when the value is a list. |

```html
<txp:if_request type="get" name="utm_source">Welcome, visitor!</txp:if_request>
```

<a id="txp-if-status"></a>

### `<txp:if_status />`

*парный / container*

**RU.** Условие: HTTP-статус страницы (на страницах ошибок).

**EN.** Conditional: the page HTTP status (error pages).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `status` | `200` | HTTP-код. | HTTP code. |

```html
<txp:if_status status="404">Page not found</txp:if_status>
```

<a id="txp-if-different"></a>

### `<txp:if_different />`

*парный / container*

**RU.** Условие: значение (содержимое) отличается от предыдущего в цикле — для группировки.

**EN.** Conditional: the value (content) differs from the previous iteration — for grouping.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `test` |  | Проверять это значение вместо содержимого. | Test this value instead of the content. |
| `not` |  | Инвертировать условие. | Invert the condition. |
| `id` |  | Ключ группы проверок. | Group key. |

```html
<txp:article_custom limit="50" sort="Posted desc">
    <txp:if_different><h2><txp:posted format="%B %Y" /></h2></txp:if_different>
    <a href="<txp:permlink />"><txp:title /></a>
</txp:article_custom>
```

<a id="txp-if-variable"></a>

### `<txp:if_variable />`

*парный / container*

**RU.** Условие: переменная задана (или равна `value`).

**EN.** Conditional: the variable is set (or equals `value`).

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя переменной. | Variable name. |
| `value` |  | Значение для сравнения; без него — проверка на непустоту. | Value to compare with; without it — non-empty test. |
| `match` |  | Способ сравнения: `exact`, `any`, `all`, `pattern` (regex), `begins`, `ends`, `contains`, `fuzzy`, `<`, `>` … | Comparison: `exact`, `any`, `all`, `pattern` (regex), `begins`, `ends`, `contains`, `fuzzy`, `<`, `>` … |
| `separator` |  | Разделитель, если значение — список. | Separator when the value is a list. |

```html
<txp:if_variable name="theme" value="dark"><body class="dark"></txp:if_variable>
```

<a id="group-service"></a>

## Переменные и служебные теги / Variables and utility tags

<a id="txp-variable"></a>

### `<txp:variable />`

*одиночный или парный / single or container*

**RU.** Переменная шаблона: установить (`value` или содержимое), прибавить (`add`), вывести.

**EN.** Template variable: set (`value` or content), add (`add`), output.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `name` |  | Имя переменной. | Variable name. |
| `value` |  | Значение; `1` без содержимого — задать, только если ещё не задана. | Value; `1` without content — set only if not yet set. |
| `default` |  | Значение при выводе, если переменная пуста. | Output value when empty. |
| `add` |  | Прибавить значение к переменной (число — сложение, строка — дописать через `separator`). | Add to the variable (numbers are summed, strings appended with `separator`). |
| `reset` |  | Сбросить переменную. | Reset the variable. |
| `separator` |  | Разделитель для `add` со строками. | Separator for string `add`. |
| `output` |  | Вывести значение при установке переменной. | Output the value when setting the variable. |

```html
<txp:variable name="hero" value="1" />
<txp:variable name="year"><txp:posted format="%Y" /></txp:variable>
<txp:variable name="counter" add />
<txp:variable name="year" />
```

<a id="txp-hide"></a>

### `<txp:hide />`

*парный / container*

**RU.** Скрыть содержимое (комментарий шаблона). С `process` — обработать без вывода/в определённом режиме.

**EN.** Hide the content (template comment). With `process` — process it without output / in a given mode.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `process` |  | Обработать содержимое: `1` — да (без вывода), число — на N-м проходе, имя статуса (`debug`, `testing`, `live`) — только в этом режиме. | Process the content: `1` — yes (no output), a number — on pass N, a status name (`debug`, `testing`, `live`) — only in that mode. |

```html
<txp:hide>Note for designers</txp:hide>
<txp:hide process="debug"><txp:variable name="hero" /></txp:hide>
```

<a id="txp-php"></a>

### `<txp:php />`

*парный / container*

**RU.** Выполнить PHP-код (если разрешено в настройках). **Не рекомендуется** — используйте теги.

**EN.** Execute PHP code (if allowed in preferences). **Not recommended** — use tags instead.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:php>echo date("Y");</txp:php>
```

<a id="txp-error-message"></a>

### `<txp:error_message />`

*одиночный / single*

**RU.** Текст ошибки на странице ошибки.

**EN.** Error message on an error page.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<h1><txp:error_status /></h1><p><txp:error_message /></p>
```

<a id="txp-error-status"></a>

### `<txp:error_status />`

*одиночный / single*

**RU.** Код HTTP-ошибки на странице ошибки.

**EN.** HTTP error code on an error page.

Атрибутов нет (кроме глобальных). / No attributes (except global ones).

```html
<txp:error_status />
```

<a id="txp-txp-die"></a>

### `<txp:txp_die />`

*одиночный / single*

**RU.** Прервать вывод с HTTP-статусом (страница ошибки) или редиректом.

**EN.** Stop with an HTTP status (error page) or redirect.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `msg` |  | Текст сообщения. | Message text. |
| `status` | `503` | HTTP-код. | HTTP code. |
| `url` |  | Адрес для перенаправления (301/302/307/308). | Redirect URL (301/302/307/308). |

```html
<txp:if_section name="old"><txp:txp_die status="301" url="/new/" /></txp:if_section>
<txp:txp_die status="404" />
```

<a id="txp-die"></a>

### `<txp:die />`

*одиночный / single*

**RU.** Синоним `<txp:txp_die />`.

**EN.** Alias of `<txp:txp_die />`.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `msg` |  | Текст сообщения. | Message text. |
| `status` | `503` | HTTP-код. | HTTP code. |
| `url` |  | Адрес для перенаправления. | Redirect URL. |

```html
<txp:die status="410" msg="Gone" />
```

<a id="txp-evaluate"></a>

### `<txp:evaluate />`

*парный / container*

**RU.** Обработать содержимое и вывести его только при выполнении условия (`query`, XPath) или если оно непустое; `<txp:else />` — иначе.

**EN.** Process the content and output it only if the condition (`query`, XPath) holds or it is non-empty; `<txp:else />` otherwise.

| Атрибут / Attribute | По умолчанию / Default | Описание | Description |
|---|---|---|---|
| `alias` |  | Псевдонимы для `query`, через запятую. | Aliases usable in `query`, comma-separated. |
| `query` |  | Выражение XPath; без него проверяется непустота содержимого. | XPath expression; without it the content is tested for being non-empty. |
| `test` |  | Проверять только непустоту этих тегов (имена через запятую). | Test only these tags for non-emptiness (comma-separated). |

```html
<txp:evaluate>
    <ul><txp:article_custom section="news" wraptag="" break="li" /></ul>
<txp:else />
    <p>No news yet.</p>
</txp:evaluate>
```

<a id="removed"></a>

## Удалённые теги / Removed tags

- `<txp:if_plugin>` — удалён вместе с системой плагинов (см. `README.md`). Плагины в ReslexCMS не
  поддерживаются. / Removed together with the plugin system; plugins are not supported in ReslexCMS.

## См. также / See also

- [`README.md`](README.md) — возможности форка, панорамы, карты, личный кабинет / fork features.
- [`API.md`](API.md) — REST API для мобильного приложения / REST API for the mobile app.
- [Textpattern tag reference](https://docs.textpattern.com/tags/) — оригинальная документация по
  тегам ядра / upstream documentation of the core tags.
