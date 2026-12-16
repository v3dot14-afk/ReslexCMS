'use strict';
/* Reslex PIM Web — клиент. Без сборки и внешних библиотек; весь пользовательский текст экранируется. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = Md.esc;

  // ---------------- Значки (Material Icons, 24×24) ----------------
  const ICONS = {
    mindmap: 'M22 11V3h-7v3H9V3H2v8h7V8h2v10h4v3h7v-8h-7v3h-2V8h2v3z',
    menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
    search: 'M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
    close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    delete: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
    today: 'M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM7 10h5v5H7z',
    event: 'M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm0-12H5V6h14v2z',
    task: 'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-9 14-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
    note: 'M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z',
    contact: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
    password: 'M12.65 10A5.99 5.99 0 0 0 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6a5.99 5.99 0 0 0 5.65-4H17v4h4v-4h2v-4H12.65zM7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z',
    tag: 'M21.41 11.58l-9-9C12.05 2.22 11.55 2 11 2H4c-1.1 0-2 .9-2 2v7c0 .55.22 1.05.59 1.42l9 9c.36.36.86.58 1.41.58.55 0 1.05-.22 1.41-.59l7-7c.37-.36.59-.86.59-1.41 0-.55-.23-1.06-.59-1.42zM5.5 7C4.67 7 4 6.33 4 5.5S4.67 4 5.5 4 7 4.67 7 5.5 6.33 7 5.5 7z',
    settings: 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z',
    logout: 'M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z',
    storage: 'M2 20h20v-4H2v4zm2-3h2v2H4v-2zM2 4v4h20V4H2zm4 3H4V5h2v2zm-4 7h20v-4H2v4zm2-3h2v2H4v-2z',
    attach: 'M16.5 6v11.5c0 2.21-1.79 4-4 4s-4-1.79-4-4V5a2.5 2.5 0 0 1 5 0v10.5c0 .55-.45 1-1 1s-1-.45-1-1V6H10v9.5a2.5 2.5 0 0 0 5 0V5c0-2.21-1.79-4-4-4S7 2.79 7 5v12.5c0 3.04 2.46 5.5 5.5 5.5s5.5-2.46 5.5-5.5V6h-1.5z',
    link: 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z',
    download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
    upload: 'M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z',
    lock: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z',
    eye: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
    copy: 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
    back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
    left: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z',
    right: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
    restore: 'M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z',
    star: 'M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
    pin: 'M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z',
    check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
    more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
    open: 'M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z',
    refresh: 'M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
    people: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
    image: 'M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z',
    file: 'M6 2c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6H6zm7 7V3.5L18.5 9H13z',
    table: 'M20 3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM8 19H4v-4h4v4zm0-6H4V9h4v4zm6 6h-4v-4h4v4zm0-6h-4V9h4v4zm6 6h-4v-4h4v4zm0-6h-4V9h4v4z',
    cake: 'M12 6a2 2 0 0 0 2-2c0-.38-.1-.73-.29-1.03L12 0l-1.71 2.97c-.19.3-.29.65-.29 1.03 0 1.1.9 2 2 2zm4.6 9.99-1.07-1.07-1.08 1.07c-1.3 1.3-3.58 1.31-4.89 0l-1.07-1.07-1.09 1.07C6.75 16.64 5.88 17 4.96 17c-.73 0-1.4-.23-1.96-.61V21c0 .55.45 1 1 1h16c.55 0 1-.45 1-1v-4.61c-.56.38-1.23.61-1.96.61-.92 0-1.79-.36-2.44-1.01zM18 9h-5V7h-2v2H6c-1.66 0-3 1.34-3 3v1.54c0 1.08.88 1.96 1.96 1.96.52 0 1.02-.2 1.38-.57l2.14-2.13 2.13 2.13c.74.74 2.03.74 2.77 0l2.14-2.13 2.13 2.13c.37.37.86.57 1.38.57 1.08 0 1.96-.88 1.96-1.96V12C21 10.34 19.66 9 18 9z',
  };
  const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ICONS.file}"/></svg>`;

  // ---------------- Константы предметной области ----------------
  const TYPE_CODE = { event: 'E', task: 'T', note: 'N', contact: 'C', password: 'P' };
  const CODE_TYPE = { E: 'event', T: 'task', N: 'note', C: 'contact', P: 'password' };
  const TABLE = { event: 'events', task: 'tasks', note: 'notes', contact: 'contacts', password: 'passwords' };
  const TYPE_NAME = { event: 'Событие', task: 'Задача', note: 'Заметка', contact: 'Контакт', password: 'Пароль', mindmap: 'Карта мыслей' };
  const CAT_COLORS = ['#78909C', '#43A047', '#1E88E5', '#8E24AA', '#00ACC1', '#E91E63', '#FB8C00', '#E53935'];
  const PRIO_COLORS = ['#90A4AE', '#42A5F5', '#FFA726', '#E53935'];
  const PRIO_NAMES = ['Низкий', 'Обычный', 'Высокий', 'Срочный'];
  // палитра тегов (как в приложении Android: первые 10 — прежние) и произвольный цвет TAG_RGB | 0xRRGGBB
  const TAG_COLORS = ['#1E88E5', '#43A047', '#FB8C00', '#8E24AA', '#E53935', '#00897B', '#6D4C41', '#D81B60', '#3949AB', '#7CB342',
    '#C21020', '#F4511E', '#FFB300', '#FDD835', '#C0CA33', '#00ACC1', '#039BE5', '#5E35B1', '#AD1457', '#F06292', '#8D6E63', '#546E7A', '#757575', '#212121'];
  const TAG_RGB = 0x01000000;
  const tagColorHex = code => {
    if (!Number.isInteger(code) || code < 0) return null;
    if (code >= TAG_RGB && code <= (TAG_RGB | 0xFFFFFF)) return '#' + (code & 0xFFFFFF).toString(16).padStart(6, '0').toUpperCase();
    return TAG_COLORS[code] || null;
  };
  const tagColorCode = hex => {
    const h = String(hex || '').toUpperCase();
    const i = TAG_COLORS.indexOf(h);
    return i >= 0 ? i : (/^#[0-9A-F]{6}$/.test(h) ? (TAG_RGB | parseInt(h.slice(1), 16)) : -1);
  };
  const NOTE_COLORS = ['transparent', '#FFF59D', '#C8E6C9', '#BBDEFB', '#F8BBD0', '#FFCCBC', '#D1C4E9', '#CFD8DC'];
  const AVATAR_COLORS = ['#5C6BC0', '#26A69A', '#EF5350', '#AB47BC', '#42A5F5', '#FFA726', '#66BB6A', '#8D6E63'];
  const STATUS = { NOT_STARTED: 'Не начата', IN_PROGRESS: 'В работе', WAITING: 'Ожидание', DONE: 'Выполнена' };
  const RECUR = { NONE: 'Не повторять', DAILY: 'Ежедневно', WEEKLY: 'Еженедельно', MONTHLY: 'Ежемесячно', YEARLY: 'Ежегодно' };
  const REMINDERS = [[-1, 'Без напоминания'], [0, 'В момент начала'], [5, 'За 5 минут'], [10, 'За 10 минут'], [15, 'За 15 минут'],
    [30, 'За 30 минут'], [60, 'За 1 час'], [120, 'За 2 часа'], [1440, 'За 1 день'], [2880, 'За 2 дня'], [10080, 'За неделю']];
  const THEMES = [
    ['system', 'Как в системе', ['#fff', '#C21020', '#121316']],
    ['light', 'Reslex светлая', ['#fff', '#C21020', '#E3E4E8']],
    ['dark', 'Reslex тёмная', ['#121316', '#E5484D', '#2C2D32']],
    ['carmine', 'Кармин', ['#F5F5F7', '#C21020', '#C21020']],
    ['bordeaux', 'Бордо', ['#1A0A0D', '#FFB3AE', '#3E2227']],
    ['cream', 'Сливки', ['#FAF6EF', '#A3121F', '#E6DDD0']],
    ['graphite', 'Графит', ['#1F2124', '#FF7A6E', '#3A3D42']],
    ['midnight', 'Полночь', ['#000', '#FF453A', '#222']],
    ['contrast', 'Контраст', ['#fff', '#9E0010', '#000']],
  ];
  const DAY = 86400000;
  const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const DOW = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const DOW_LONG = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

  // ---------------- Состояние ----------------
  const S = {
    token: sessionStorage.getItem('reslex.token'),
    user: null, admin: false, shared: false,
    db: JSON.parse(sessionStorage.getItem('reslex.db') || 'null'),
    data: null, module: sessionStorage.getItem('reslex.module') || 'today',
    sel: null, query: '', calMonth: startOfMonth(Date.now()), calSel: startOfDay(Date.now()),
    taskFilter: 'active', tagSel: null, editorMode: localStorage.getItem('reslex.editor') || 'wysiwyg',
  };
  const imgCache = new Map();

  // ---------------- Время ----------------
  function startOfDay(ms) { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function startOfMonth(ms) { const d = new Date(ms); d.setHours(0, 0, 0, 0); d.setDate(1); return d.getTime(); }
  function addDays(ms, n) { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); }
  function addMonths(ms, n) { const d = new Date(ms); d.setMonth(d.getMonth() + n); return d.getTime(); }
  const pad = n => String(n).padStart(2, '0');
  const fmtTime = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const fmtDate = ms => { const d = new Date(ms); return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`; };
  const fmtDateTime = ms => fmtDate(ms) + ', ' + fmtTime(ms);
  const fmtDateLong = ms => { const d = new Date(ms); return `${DOW_LONG[d.getDay()]}, ${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}`; };
  const toLocalInput = ms => { if (!ms) return ''; const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const toDateInput = ms => { if (!ms) return ''; const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const fromInput = v => { if (!v) return 0; const t = new Date(v.length === 10 ? v + 'T00:00' : v).getTime(); return Number.isFinite(t) ? t : 0; };
  const fmtSize = b => b < 1024 ? b + ' Б' : b < 1048576 ? (b / 1024).toFixed(1) + ' КБ' : b < 1073741824 ? (b / 1048576).toFixed(1) + ' МБ' : (b / 1073741824).toFixed(2) + ' ГБ';
  function weekNumber(ms) {
    const d = new Date(startOfDay(ms)); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day + 3);
    const first = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - first) / DAY - 3 + ((first.getDay() + 6) % 7)) / 7);
  }

  /** Вхождения повторяющегося события в [from, to) — порт Recur.starts из приложения. */
  function recurStarts(base, spec, from, to, dur) {
    const out = [];
    if (!spec.freq || spec.freq === 'NONE') { if (base < to && Math.max(base + dur, base + 1) > from) out.push(base); return out; }
    const b = new Date(base);
    const baseDay = startOfDay(base);
    const h = b.getHours(), mi = b.getMinutes();
    const untilEnd = spec.until > 0 ? addDays(startOfDay(spec.until), 1) : Infinity;
    const exc = new Set((spec.exceptions || []).map(x => startOfDay(x)));
    const interval = Math.max(1, spec.interval || 1);
    const at = dayMs => { const d = new Date(dayMs); d.setHours(h, mi, 0, 0); return d.getTime(); };
    const dow = ms => (new Date(ms).getDay() + 6) % 7; // 0 = понедельник
    const nthWeekday = (y, m, wd, nth) => {
      if (nth >= 5) { const d = new Date(y, m + 1, 0); while ((d.getDay() + 6) % 7 !== wd) d.setDate(d.getDate() - 1); return d.getTime(); }
      const d = new Date(y, m, 1); while ((d.getDay() + 6) % 7 !== wd) d.setDate(d.getDate() + 1); d.setDate(d.getDate() + 7 * (nth - 1));
      return d.getMonth() === m ? d.getTime() : null;
    };
    const periodDays = { DAILY: 1, WEEKLY: 7, MONTHLY: 28, YEARLY: 365 }[spec.freq] * interval;
    const datesIn = k => {
      const step = k * interval;
      switch (spec.freq) {
        case 'DAILY': return [addDays(baseDay, step)];
        case 'WEEKLY': {
          const days = spec.days ? [0, 1, 2, 3, 4, 5, 6].filter(i => spec.days & (1 << i)) : [dow(baseDay)];
          const monday = addDays(baseDay, -dow(baseDay) + 7 * step);
          return days.map(i => addDays(monday, i)).filter(x => x >= baseDay).sort((a, c) => a - c);
        }
        case 'MONTHLY': {
          const bd = new Date(baseDay);
          if (!spec.nth) { const d = new Date(bd.getFullYear(), bd.getMonth() + step, bd.getDate()); return d.getDate() === bd.getDate() ? [d.getTime()] : [new Date(bd.getFullYear(), bd.getMonth() + step + 1, 0).getTime()]; }
          const r = nthWeekday(bd.getFullYear(), bd.getMonth() + step, dow(baseDay), spec.nth);
          return r != null && r >= baseDay ? [r] : [];
        }
        case 'YEARLY': {
          const bd = new Date(baseDay);
          if (!spec.nth) return [new Date(bd.getFullYear() + step, bd.getMonth(), bd.getDate()).getTime()];
          const r = nthWeekday(bd.getFullYear() + step, bd.getMonth(), dow(baseDay), spec.nth);
          return r != null && r >= baseDay ? [r] : [];
        }
        default: return k === 0 ? [baseDay] : [];
      }
    };
    const skip = Math.floor((startOfDay(from - dur) - DAY - baseDay) / DAY);
    let k = skip > 0 ? Math.max(0, Math.floor(skip / periodDays) - 1) : 0;
    for (let guard = 0; guard < 5000; guard++, k++) {
      const dates = datesIn(k);
      let stop = false;
      for (const d of dates) {
        const st = at(d);
        if (st >= to || st >= untilEnd) { stop = true; break; }
        if (exc.has(d)) continue;
        if (Math.max(st + dur, st + 1) > from) out.push(st);
      }
      if (stop) break;
      if (!dates.length && k > 0 && spec.freq !== 'MONTHLY' && spec.freq !== 'YEARLY') break;
    }
    return out;
  }

  function occurrences(from, to) {
    const res = [];
    for (const e of alive('event')) {
      const end = e.end < e.start ? e.start + (e.allDay ? 0 : 3600000) : e.end;
      const dur = e.allDay ? (startOfDay(end) - startOfDay(e.start)) + DAY : end - e.start;
      const spec = { freq: e.recurrence, interval: e.recurInterval, days: e.recurDays, nth: e.recurNth, until: e.recurUntil, exceptions: e.recurExceptions };
      for (const st of recurStarts(e.start, spec, from, to, dur)) res.push({ e, start: st, end: st + dur });
    }
    return res.sort((a, b) => (b.e.allDay - a.e.allDay) || a.start - b.start);
  }

  // ---------------- Сеть ----------------
  async function api(method, url, body, opt = {}) {
    const headers = Object.assign({}, opt.headers || {});
    if (S.token) headers.Authorization = 'Bearer ' + S.token;
    let payload = body;
    if (body !== undefined && !(body instanceof Blob)) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    let r;
    try { r = await fetch('/api' + url, { method, headers, body: payload }); } catch { throw new Error('Нет связи с сервером'); }
    if (r.status === 401 && S.token && !opt.noLogout) { logoutLocal('Сеанс истёк — войдите снова'); throw new Error('Требуется вход'); }
    if (opt.raw) {
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
      return r;
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Ошибка ' + r.status);
    return j;
  }
  const dbu = () => '/db/' + S.db.scope + '/' + encodeURIComponent(S.db.name);
  const dbsu = (scope, name) => '/dbs/' + scope + '/' + encodeURIComponent(name);

  // ---------------- Мелочи интерфейса ----------------
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  function setTheme(id) {
    localStorage.setItem('reslex.theme', id);
    const t = id === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : id;
    document.documentElement.setAttribute('data-theme', t);
  }

  /** Модальный диалог. fields: [{name,label,type,value,options}] → Promise<values|null>. */
  function dialog({ title, html = '', fields = [], ok = 'OK', cancel = 'Отмена', danger = false, wide = false, onOpen }) {
    return new Promise(resolve => {
      const ov = document.createElement('div');
      ov.className = 'overlay';
      ov.innerHTML = `<form class="dialog ${wide ? 'wide' : ''}" novalidate>
        <h2>${esc(title)}</h2>
        <div class="body">${html}${fields.map(f => fieldHtml(f)).join('')}<div class="error"></div></div>
        <div class="foot">${cancel ? `<button type="button" class="btn outline" data-x>${esc(cancel)}</button>` : ''}
        ${ok ? `<button class="btn ${danger ? 'danger' : ''}">${esc(ok)}</button>` : ''}</div></form>`;
      document.body.appendChild(ov);
      const form = $('form', ov);
      const close = v => { ov.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
      const onKey = e => { if (e.key === 'Escape') close(null); };
      document.addEventListener('keydown', onKey);
      ov.addEventListener('mousedown', e => { if (e.target === ov) close(null); });
      $$('[data-x]', ov).forEach(b => b.onclick = () => close(null));
      form.onsubmit = e => {
        e.preventDefault();
        const v = {};
        fields.forEach(f => { const el = form.elements[f.name]; v[f.name] = f.type === 'checkbox' ? el.checked : el.value; });
        if (form._validate) { const err = form._validate(v); if (err) { $('.error', ov).textContent = err; return; } }
        close(v);
      };
      form._close = close;
      const first = $('input,select,textarea', form);
      if (first) setTimeout(() => first.focus(), 30);
      if (onOpen) onOpen(form, close);
    });
  }
  function fieldHtml(f) {
    const id = 'f_' + f.name;
    if (f.type === 'checkbox') return `<label class="check"><input type="checkbox" name="${f.name}" ${f.value ? 'checked' : ''}> ${esc(f.label)}</label>`;
    if (f.type === 'select') return `<label class="field"><span>${esc(f.label)}</span><select class="input" name="${f.name}" id="${id}">${f.options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(f.value) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
    return `<label class="field"><span>${esc(f.label)}</span><input class="input" name="${f.name}" id="${id}" type="${f.type || 'text'}" value="${esc(f.value || '')}" ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''} autocomplete="${f.autocomplete || 'off'}"></label>`;
  }
  const confirmDlg = (title, text, ok = 'Удалить') => dialog({ title, html: `<p>${esc(text)}</p>`, ok, danger: true }).then(v => !!v);

  function popupMenu(anchor, items) {
    $$('.menu').forEach(m => m.remove());
    const m = document.createElement('div');
    m.className = 'menu';
    m.innerHTML = items.map((it, i) => it ? `<button data-i="${i}">${it.icon ? ic(it.icon) : ''}<span>${esc(it.label)}</span></button>` : '<hr>').join('');
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    m.style.top = Math.min(r.bottom + 4, innerHeight - m.offsetHeight - 8) + 'px';
    m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px';
    const off = e => { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', off, true); } };
    setTimeout(() => document.addEventListener('mousedown', off, true));
    m.onclick = e => { const b = e.target.closest('button'); if (!b) return; m.remove(); document.removeEventListener('mousedown', off, true); items[+b.dataset.i].run(); };
  }

  async function fetchBlobUrl(attId, inline = true) {
    if (imgCache.has(attId)) return imgCache.get(attId);
    const r = await api('GET', `${dbu()}/attachments/${encodeURIComponent(attId)}${inline ? '?inline=1' : ''}`, undefined, { raw: true });
    const url = URL.createObjectURL(await r.blob());
    imgCache.set(attId, url);
    return url;
  }
  function hydrateImages(root) {
    $$('img[data-att]', root).forEach(img => {
      if (img.src) return;
      fetchBlobUrl(img.dataset.att).then(u => { img.src = u; }).catch(() => { img.alt = '▣ ' + (img.alt || 'картинка не найдена'); });
    });
  }
  async function downloadAttachment(a) {
    const r = await api('GET', `${dbu()}/attachments/${encodeURIComponent(a.id)}`, undefined, { raw: true });
    saveBlob(await r.blob(), a.name);
  }
  function saveBlob(blob, name) {
    const u = URL.createObjectURL(blob);
    const el = document.createElement('a'); el.href = u; el.download = name; document.body.appendChild(el); el.click(); el.remove();
    setTimeout(() => URL.revokeObjectURL(u), 10000);
  }
  function clearImageCache() { for (const u of imgCache.values()) URL.revokeObjectURL(u); imgCache.clear(); }

  // ---------------- Данные ----------------
  const list = type => (S.data ? S.data[TABLE[type]] : []);
  const alive = type => list(type).filter(x => !x.deletedAt);
  const byRef = ref => {
    const [c, id] = String(ref).split(':');
    if (c === 'K') return ((S.data && S.data.mindmaps) || []).find(x => x.id === id) || null; // карты мыслей — только просмотр
    const t = CODE_TYPE[c]; return t ? list(t).find(x => x.id === id) : null;
  };
  function title(it) {
    if (!it) return '';
    switch (it.type) {
      case 'note': return it.title || (Md.plain(it.content).split('\n').find(l => l.trim()) || '').trim().slice(0, 60) || '(без названия)';
      case 'contact': return [it.firstName, it.middleName, it.lastName].filter(Boolean).join(' ') || it.company || (it.emails[0] || {}).v || (it.phones[0] || {}).v || '(без имени)';
      case 'password': return it.title || it.url || '(без названия)';
      case 'mindmap': return it.title || ((it.nodes || []).find(n => !n.parentId) || {}).text || '(без названия)';
      default: return it.title || '(без названия)';
    }
  }
  function putLocal(it) {
    const arr = S.data[TABLE[it.type]];
    const i = arr.findIndex(x => x.id === it.id);
    if (i >= 0) arr[i] = it; else arr.push(it);
  }
  async function reload() {
    S.data = await api('GET', dbu() + '/data');
    for (const t of Object.keys(TABLE)) S.data[TABLE[t]].forEach(x => { x.type = t; });
  }
  const tagColor = name => { const i = S.data.tagInfo[String(name).toLowerCase()]; return i ? tagColorHex(i.color) : null; };
  const allTags = () => {
    const m = new Map();
    const all = [...Object.keys(TABLE).flatMap(t => alive(t)), ...((S.data && S.data.mindmaps) || []).filter(x => !x.deletedAt)];
    for (const x of all) for (const g of x.tags) { const k = g.toLowerCase(); if (!m.has(k)) m.set(k, { name: g, n: 0 }); m.get(k).n++; }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  };
  const tagChips = tags => tags.map(t => { const c = tagColor(t); return `<span class="tagchip">${c ? `<i class="swatch" style="background:${c}"></i>` : ''}#${esc(t)}</span>`; }).join(' ');
  function initials(c) { const s = title(c).split(/\s+/).filter(Boolean); return esc(((s[0] || '?')[0] + (s[1] ? s[1][0] : '')).toUpperCase()); }
  function hashColor(s, arr) { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return arr[Math.abs(h) % arr.length]; }
  function searchText(it) {
    switch (it.type) {
      case 'event': return [it.title, it.location, it.description].join(' ');
      case 'task': return [it.title, it.notes].join(' ');
      case 'note': return [it.title, it.content].join(' ');
      case 'contact': return [title(it), it.company, it.jobTitle, it.address, it.notes, ...it.phones.map(p => p.v), ...it.emails.map(p => p.v)].join(' ');
      case 'password': return [it.title, it.login, it.url, it.notes, it.group].join(' ');
      default: return '';
    }
  }
  function matches(it, q) {
    if (!q) return true;
    const s = q.trim().toLowerCase();
    if (s.startsWith('#')) return it.tags.some(t => t.toLowerCase().startsWith(s.slice(1)));
    return (searchText(it) + ' ' + it.tags.join(' ')).toLowerCase().includes(s);
  }

  window.__R = { S, $, $$, esc, ic, api, dbu, dbsu, toast, dialog, confirmDlg, popupMenu, setTheme, fetchBlobUrl, hydrateImages, downloadAttachment, saveBlob, clearImageCache,
    list, alive, byRef, title, putLocal, reload, tagColor, allTags, tagChips, initials, hashColor, matches, occurrences, recurStarts,
    startOfDay, startOfMonth, addDays, addMonths, fmtTime, fmtDate, fmtDateTime, fmtDateLong, toLocalInput, toDateInput, fromInput, fmtSize, weekNumber,
    TYPE_CODE, CODE_TYPE, TABLE, TYPE_NAME, CAT_COLORS, PRIO_COLORS, PRIO_NAMES, TAG_COLORS, tagColorHex, tagColorCode, NOTE_COLORS, AVATAR_COLORS, STATUS, RECUR, REMINDERS, THEMES,
    DAY, MONTHS, MONTHS_GEN, DOW, logoutLocal: (...a) => logoutLocal(...a) };

  function logoutLocal(msg) {
    S.token = null; S.data = null; S.db = null;
    sessionStorage.removeItem('reslex.token'); sessionStorage.removeItem('reslex.db');
    clearImageCache();
    window.__R.showLogin(msg);
  }
})();
