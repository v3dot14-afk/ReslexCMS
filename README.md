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

### Прочее

- `textpattern/checksums.txt` пересобран штатным `.github/txp-checksums.php`,
  поэтому «Диагностика» не сообщает об удалённых или изменённых файлах.
- Копия `sites/site1/admin/textpattern.js` синхронизирована с основной.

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
  Textile 4.1.13 (релиз вместо dev-снимка). Мёртвый код удалён.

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
