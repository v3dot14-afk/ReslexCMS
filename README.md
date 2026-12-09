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
- **195 компонентов** в 12 группах (Layout, Typography, Forms, Cards, UI, Icons…) +
  **32 готовых блока** (headers, heroes, pricing, testimonials, footers, целые страницы)
- **Поиск** по библиотеке, **избранное**, **пользовательские компоненты** (Add to Library)
- **Multi-page**: создание, переименование, дублирование, настройки страницы (title/description/slug)

### Оформление
- **Панель Style** — визуальный CSS-редактор: 9 групп свойств (Layout, Flexbox, Size,
  Spacing, Typography, Background, Border, Effects, Transitions), состояния **Base / :hover**,
  брейкпоинты **All / sm / md / lg / xl / xxl** → автоматически генерируется `styles.css`
  с media-запросами
- **Панель Options** — тег, id, label, ссылки, изображения, формы, атрибуты,
  менеджер классов с пресетами утилит Bootstrap и матрицей отступов m/p
- **28 тем Bootswatch** (Flatly, Darkly, Solar…) — переключение в один клик
- **Google Fonts** — поиск и подключение шрифтов
- **Анимации** — entrance-анимации при скролле (fade/zoom/bounce/rotate), hover-эффекты
  (lift, scale, glow, grayscale…), sticky navbar со скролл-порогом

### Код
- Нижняя панель **HTML / CSS / JS** с подсветкой синтаксиса: `custom.css`, `script.js`,
  автоматически сгенерированный `styles.css` и библиотечные файлы (read-only)
- **Custom Code** — сырой HTML без ограничений, конвертация элемента ⇄ Custom Code
- История **Undo/Redo** со списком действий (как в BSS 9), Ctrl+Z / Ctrl+Shift+Z

### CMS (аналог BSS 9)
- **Коллекции** с типизированными полями (text, markdown, rich text, image, url, date, number)
- **CMS Loop** — повторение шаблона на каждый элемент коллекции
- **Привязка элементов** к полям (text/src/href) + контент страницы из выбранного элемента
- **Markdown**-компонент с рендером в HTML
- На экспорте всё разворачивается в статический HTML

### Компоненты нового Bootstrap Studio 9
Marquee, Scroll To Top, Preloader, Scroll Tracker, Markdown, Hover-анимации.

### Экспорт и хранение
- **Export HTML** — самодостаточный файл (тема, шрифты иконок и CSS инлайнятся) или через CDN;
  минификация; постраничный экспорт
- **.rbsx** — файл проекта (сохранение/открытие), автосохранение в localStorage
- **Preview** — полноэкранный предпросмотр с переключением ширины устройства, открытие во вкладке

## Запуск

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # production-сборка в dist/
npm run preview    # предпросмотр сборки
npm test           # 39 smoke-тестов (модель, CMS, история, рендер, UI)
```

## Архитектура

```
src/
├── model.js          # дерево документа: parseHtml ↔ serialize, генерация CSS
├── store.js          # единое состояние: project + UI, история, автосейв
├── render.js         # сборка документов: канвас, preview, экспорт
├── behavior.js       # CSS/JS поведений компонентов (marquee, reveal, preloader…)
├── cms.js            # коллекции, биндинги, markdown
├── export.js         # экспорт HTML / .rbsx, открытие проектов
├── canvas/Canvas.jsx # Stage: iframe, dnd, выбор, inline-edit, оверлеи
├── panels/           # Components, Blocks, Overview, Design, Options, Style, Editor
├── toolbar/TopBar.jsx# меню, история, вьюпорты, темы, шрифты
├── ui/               # контекстные меню, диалоги, тосты, preview
└── data/             # каталоги: 195 компонентов, 32 блока, 5 шаблонов, стили
```

**Модель документа** — JSON-дерево; каждый элемент имеет `id` (он же DOM id),
`class`, `attrs`, `styles` по брейкпоинтам и `children` (текст — листовые узлы).
На канвасе документ сериализуется в HTML с атрибутом `data-rid` для обратной связи
с моделью, а стили генерируются в `styles.css` селекторами `[data-rid="…"]` —
поэтому стили переживают правку HTML и работают для всех экземпляров CMS-цикла.

## Тесты

- `npm test` — jsdom: парсинг/сериализация, media-запросы, markdown, разворачивание
  CMS-цикла, история undo/redo, вставка/дублирование, монтирование UI
- `scripts/browser-check.mjs` — реальный Chromium: рендер стейжа, выбор, вкладки,
  темы, вьюпорты, inline-edit, стили, drag-&-drop, preview (скриншоты в `shots/`)
- `scripts/export-test.mjs` — скачивание экспорта и .rbsx через CDP
