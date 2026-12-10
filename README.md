# Reslex Studio

**Онлайн-аналог Bootstrap Studio** — визуальный конструктор сайтов на Bootstrap 5 прямо в браузере.
Drag-&-drop редактор, библиотека компонентов и блоков, панель слоёв, визуальный CSS-редактор
с брейкпоинтами, встроенные редакторы HTML/CSS/JS, CMS с контентными циклами и экспорт
чистого HTML одним файлом.

![Reslex Studio](shots/01-initial.png)

## Возможности

### Редактирование
- **Stage (канвас)** — iframe с реальным Bootstrap: клик для выбора, подсветка при наведении,
  индикаторы при перетаскивании, inline-редактирование текста по двойному клику,
  drag-&-drop элементов по холсту, контекстные меню
- **Smart guides** — при перетаскивании показываются линии выравнивания: края и центры
  будущего элемента сравниваются с соседними (порог 6 px), линии тянутся только между
  связанными элементами; исчезают на drop/dragleave
- **195 компонентов** в 12 группах (Layout, Typography, Forms, Cards, UI, Icons…) +
  **32 готовых блока** (headers, heroes, pricing, testimonials, footers, целые страницы)
- **Поиск** по библиотеке, **избранное**, **пользовательские компоненты** (Add to Library)
- **Multi-page сайты**: 55 дизайнов-многостраничников (Home + раздел + About + Contact),
  выбор страниц при создании (Home закреплён), рабочее меню на каждой странице,
  **Alt+click** по ссылке переключает страницу в редакторе, в Preview ссылки ведут на
  нужную страницу; создание, переименование, дублирование, настройки страницы

### Галерея дизайнов
- **Живые миниатюры**: каждая карточка — реальный рендер первой страницы дизайна
  (тема, цвета, типографика) в масштабе, плюс чипы палитры темы
- **Выбор страниц с превью**: макет слева, страницы справа; Home закреплён
- **Preview как в редакторе**: ширина по умолчанию совпадает со сценой (одинаковая
  вёрстка и размеры шрифтов), переключение Laptop/Tablet/Mobile с масштабированием

### Оформление
- **Панель Style** — визуальный CSS-редактор: 9 групп свойств (Layout, Flexbox, Size,
  Spacing, Typography, Background, Border, Effects, Transitions), состояния **Base / :hover**,
  брейкпоинты **All / sm / md / lg / xl / xxl** → автоматически генерируется `styles.css`
  с media-запросами
- **Несколько CSS-файлов** (как в BSS): локальные и внешние (URL) стили, видимость
  по страницам (все / выбранные), порядок и настройки через диалог, редактор каждого файла
- **Linked Components** (как в BSS): «Create Component…» из элемента → мастер +
  инстансы; правка мастера в режиме изоляции (баннер + Esc) синхронизирует все
  инстансы; вставка из группы **Linked**, «Update from Instance», «Detach»,
  удаление мастера с отсоединением инстансов
- **Панель Options** — тег, id, label, ссылки, изображения, формы, атрибуты,
  менеджер классов с пресетами утилит Bootstrap и матрицей отступов m/p
- **28 тем Bootswatch** (Flatly, Darkly, Solar…) — переключение в один клик
- **Google Fonts** — поиск и подключение шрифтов
- **Анимации** — entrance-анимации при скролле (fade/zoom/bounce/rotate), hover-эффекты
  (lift, scale, glow, grayscale…), sticky navbar со скролл-порогом

### Код
- Нижняя панель **HTML / CSS / JS** с подсветкой синтаксиса: `custom.css`, `script.js`,
  автоматически сгенерированный `styles.css` и библиотечные файлы (read-only)
- **Find & Replace** (Ctrl+F): счётчик совпадений, навигация Enter/Shift+Enter,
  Match case, Replace / Replace All — для всех файлов редактора
- **Custom Code** — сырой HTML без ограничений, конвертация элемента ⇄ Custom Code
- История **Undo/Redo** со списком действий (как в BSS 9), Ctrl+Z / Ctrl+Shift+Z
- **Multi-select** — Ctrl/Shift+click для выбора нескольких элементов на стейже
  и в панели слоёв; массовые Duplicate / Delete (Ctrl+D / Del)

### CMS (аналог BSS 9)
- **Коллекции** с типизированными полями (text, markdown, rich text, image, url, date, number)
- **CMS Loop** — повторение шаблона на каждый элемент коллекции
- **Привязка элементов** к полям (text/src/href) + контент страницы из выбранного элемента
- **Markdown**-компонент с рендером в HTML
- На экспорте всё разворачивается в статический HTML

### Компоненты нового Bootstrap Studio 9
Marquee, Scroll To Top, Preloader, Scroll Tracker, Markdown, Hover-анимации.

### Экспорт и хранение
- **Export HTML** — многостраничный дизайн выгружается одним `.zip` со всеми страницами
  (index.html, about.html…, тема и шрифт иконок инлайн в каждой) и рабочим меню;
  «Active page only» — один самодостаточный файл; или через CDN;
  минификация; постраничный экспорт
- **SEO**: Open Graph + Twitter meta-теги и **sitemap.xml** при экспорте
  (URL сайта задаётся в Settings или прямо в диалоге экспорта)
- **.rbsx** — файл проекта (сохранение/открытие), автосохранение в localStorage
- **Preview** — полноэкранный предпросмотр в sandboxed-iframe с переключением ширины
  устройства, открытие во вкладке

## Запуск

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # production-сборка в dist/
npm run preview    # предпросмотр сборки
npm test           # 128 smoke-проверок (модель, CMS, история, рендер, UI, шаблоны)
```

## Десктопный релиз

Приложение распространяется как **один самодостаточный файл**: скачал → распаковал →
двойной клик по `index.html`. Ни Node.js, ни сервера, ни установки.

```bash
npm run release        # build → release/Reslex-Studio/ (index.html + vendor/) + zip
npm run release:check  # проверка собранного релиза: открытие с диска (file://), сеть отключена
npm run icons          # пересобрать встроенный набор иконок (base64)
npm run themes         # пересобрать встроенные CSS всех тем после смены Bootswatch
```

Как это работает без сервера:

- бандл собирается в **классический IIFE-скрипт**, инлайн в конце `<body>` — браузеры не
  исполняют ES-модули с `file://`;
- CSS, шрифт иконок и все чанки инлайнятся в тот же файл (`vite-plugin-singlefile`);
- канвас — `srcdoc`-iframe с тем же origin вместо `/canvas.html`;
- **все 27 тем вшиты в бандл** (`src/data/themeCss.js`), поэтому превью и экспорт
  стилизованы без сети и без чтения файлов; `fetch`/CSSOM — только резервный путь;
- шрифт иконок для экспорта вшит как base64 (`src/ui/iconCss.js`, генерируется скриптом).

Сеть нужна только для Google Fonts; всё остальное работает офлайн.

## Архитектура

```
src/
├── model.js          # дерево документа: parseHtml ↔ serialize, генерация CSS
├── store.js          # единое состояние: project + UI, история, автосейв, multi-select
├── hoverStore.js     # изолированное hover-состояние (без ререндера всего аппа)
├── render.js         # сборка документов: канвас, preview, экспорт (SEO, темы)
├── behavior.js       # CSS/JS поведений компонентов (marquee, reveal, preloader…)
├── markdown.js       # безопасный Markdown → HTML
├── cms.js            # коллекции, биндинги, поля
├── editor/find.js    # чистые функции Find & Replace
├── export.js         # экспорт HTML / .rbsx, открытие проектов
├── canvas/Canvas.jsx # Stage: iframe, dnd, выбор, inline-edit, оверлеи
├── panels/           # Components, Blocks, Overview, Design, Options, Style, Editor
├── toolbar/TopBar.jsx# меню, история, вьюпорты, темы, шрифты
├── ui/               # контекстные меню, диалоги, тосты, preview
├── dragState.js      # payload перетаскивания для smart guides
└── data/             # каталоги: 195 компонентов, 32 блока, 55 шаблонов, стили
```

**Модель документа** — JSON-дерево; каждый элемент имеет `id` (он же DOM id),
`class`, `attrs`, `styles` по брейкпоинтам и `children` (текст — листовые узлы).
На канвасе документ сериализуется в HTML с атрибутом `data-rid` для обратной связи
с моделью, а стили генерируются в `styles.css` селекторами `[data-rid="…"]` —
поэтому стили переживают правку HTML и работают для всех экземпляров CMS-цикла.

## Тесты и качество

- `npm test` — jsdom (128 проверок): парсинг/сериализация, media-запросы, markdown,
  разворачивание CMS-цикла, история undo/redo, multi-select, find/replace,
  SEO/sitemap, CSS-файлы (миграция, фильтр по страницам), linked components
  (создание/синхронизация/изоляция/detach), санитизация, монтирование UI
- `npm run lint` — ESLint (0 ошибок): no-undef, no-unused-vars, eqeqeq,
  react-hooks, защита от eval/debugger
- `scripts/browser-check.mjs` — реальный Chromium: рендер стейжа, выбор, вкладки,
  темы, вьюпорты, inline-edit, стили, drag-&-drop, preview (скриншоты в `shots/`)
- `scripts/features-check.mjs` — Find&Replace, мультивыбор, диалог экспорта
- `scripts/components-check.mjs` — linked components и стили end-to-end
- `scripts/export-test.mjs` — скачивание экспорта и .rbsx через CDP
- `scripts/preview-check.mjs` — sandboxed-превью: контент и скрипты работают
- `scripts/pages-check.mjs` — smart guides, выбор страниц, навигация по меню в превью
- `scripts/release-check.mjs` — собранный релиз с диска (`file://`) при полностью отключённой сети: 17 проверок

## Безопасность

- Markdown: схемы URL ограничены (`javascript:`, `data:text/html`, `vbscript:` блокируются),
  кавычки экранируются в атрибутах
- Имена атрибутов валидируются при сериализации (нет пробелов/кавычек/`<`/`=`)
- Путь темы санитизируется (`themeSlug`) — файл проекта не может подставить путь или сломать разметку
- Превью рендерится в `<iframe sandbox="allow-scripts …">` — контент не имеет доступа к приложению
- `window.open(..., 'noopener')`, JSON-файлы проектов валидируются при открытии
