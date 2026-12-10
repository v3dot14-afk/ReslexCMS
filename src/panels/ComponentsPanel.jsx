// Left-top panel: Components / Blocks library with search, favorites, drag & drop.
//
// In a book the panel shows only what an EPUB can render and a book can use —
// prose, chapter furniture, figures, tables — and says so. There is no switch
// back to the website catalog: a carousel or a navbar has no place in a book,
// and a page that needs one is a website, not a chapter.
import { useMemo, useRef } from 'react';
import {
  useStore, setUi, toast, openContextMenu, updateLibrary, openDialog, commit,
  insertComponentInstance, enterComponentEdit, deleteComponentMaster,
} from '../store.js';
import { ALL_COMPONENTS, COMPONENT_GROUPS, componentByKey } from '../data/components.js';
import { BLOCKS, BLOCK_GROUPS } from '../data/blocks.js';
import {
  bookSafeKeys, BOOK_BLOCK_KEYS, BOOK_COMPONENT_GROUPS, BOOK_BLOCK_GROUPS,
} from '../data/bookLibrary.js';
import { componentContextMenu, insertByKey } from '../ui/context.js';
import { setDragPayload } from '../dragState.js';
import { useT } from '../i18n.js';

const DRAG_TYPE = 'application/x-reslex-builder';

export function startItemDrag(e, type, key) {
  e.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ type, key }));
  setDragPayload({ type, key });
  e.dataTransfer.effectAllowed = 'copy';
}

function Tile({ item, type, fav, onContext, t }) {
  const [col1, col2] = gradFor(item.key);
  return (
    <button
      type="button"
      className="lib-tile"
      draggable
      onDragStart={(e) => startItemDrag(e, type, item.masterId || item.key)}
      onClick={() => (item.master ? insertComponentInstance(item.masterId) : insertByKey(item))}
      onContextMenu={(e) => { e.preventDefault(); onContext(e); }}
      title={`${t(`lib.${item.name}`)} — ${t('lib.dragHint')}`}
    >
      <span className="lib-tile-icon" style={{ background: `linear-gradient(135deg, ${col1}, ${col2})` }}>
        <i className={`bi ${item.icon}`}></i>
        {fav && <i className="bi bi-star-fill lib-fav-mark"></i>}
      </span>
      <span className="lib-tile-name">{t(`lib.${item.name}`)}</span>
    </button>
  );
}

function gradFor(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 360;
  return [`hsl(${h} 70% 52%)`, `hsl(${(h + 60) % 360} 70% 45%)`];
}

export default function ComponentsPanel({ mode }) {
  const st = useStore();
  const t = useT();
  const search = st.ui.componentSearch.trim().toLowerCase();
  const favs = st.library.favorites;
  const custom = st.library.custom;
  const listRef = useRef(null);
  // In a book the library offers only what an e-reader can render and a book
  // can use; in a website it is the whole Bootstrap catalog.
  const isBook = st.project?.format === 'epub';
  const bookOnly = isBook;
  const safeKeys = useMemo(() => bookSafeKeys(), []);

  const filtered = useMemo(() => {
    let base = mode === 'blocks' ? BLOCKS : ALL_COMPONENTS;
    if (mode === 'components' && !search) {
      base = ALL_COMPONENTS.filter((c) => c.group !== 'Icons');
    }
    if (bookOnly) {
      base = mode === 'blocks'
        ? base.filter((b) => BOOK_BLOCK_KEYS.includes(b.key))
        : base.filter((c) => safeKeys.has(c.key));
    }
    if (!search) return base;
    // search matches both languages: a Russian user types «кнопка», an English
    // one types “button”, and both must find the same tile
    return base.filter(
      (c) =>
        c.name.toLowerCase().includes(search) ||
        t(`lib.${c.name}`).toLowerCase().includes(search) ||
        c.group.toLowerCase().includes(search) ||
        t(`grp.${c.group}`).toLowerCase().includes(search) ||
        (c.keywords || []).some((k) => k.includes(search))
    );
  }, [mode, search, bookOnly, safeKeys, t]);

  const masters = useMemo(() => st.project?.componentMasters || [], [st.project?.componentMasters]);
  const groups = useMemo(() => {
    const map = new Map();
    if (mode === 'components' && masters.length && !search) {
      map.set('grp.Linked', masters.map((m) => ({
        key: `link-${m.id}`, masterId: m.id, name: m.name, group: 'Linked',
        icon: 'bi-boxes', keywords: ['linked', 'component'], master: true,
      })));
    }
    if (mode === 'components' && favs.length && !search) {
      const favItems = favs.map((k) => componentByKey(k)).filter(Boolean);
      if (favItems.length) map.set(`★ ${t('lib.favorites')}`, favItems);
    }
    if (mode === 'components' && custom.length && !search) {
      map.set('grp.User', custom.map((c) => ({
        key: `user-${c.id}`, name: c.name, group: 'User', icon: 'bi-bookmark-star', html: c.html, keywords: [], user: true,
      })));
    }
    const groupOrder = mode === 'blocks'
      ? (bookOnly ? BOOK_BLOCK_GROUPS : BLOCK_GROUPS)
      : (bookOnly ? BOOK_COMPONENT_GROUPS : COMPONENT_GROUPS);
    for (const g of groupOrder) {
      const list = filtered.filter((c) => c.group === g);
      if (list.length) map.set(g, list);
    }
    // any leftovers (e.g. icons when searching)
    const rest = filtered.filter((c) => !groupOrder.includes(c.group) && !map.has(c.group));
    if (rest.length) {
      for (const c of rest) {
        if (!map.has(c.group)) map.set(c.group, []);
        map.get(c.group).push(c);
      }
    }
    return Array.from(map.entries());
  }, [filtered, mode, favs, custom, search, masters, bookOnly, t]);

  const openContext = (e, item) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (item.master) {
      openContextMenu(rect.right + 4, e.clientY, [
        { label: t('lib.insert'), icon: 'bi-plus-circle', onClick: () => insertComponentInstance(item.masterId) },
        { label: t('lib.editComponent'), icon: 'bi-pencil-square', onClick: () => enterComponentEdit(item.masterId) },
        { label: t('ok.rename') + '…', icon: 'bi-pencil', onClick: () => openDialog('prompt', {
          title: t('lib.renameComponent'), label: t('lib.componentName'), value: item.name,
          onOk: (name) => {
            if (!name.trim()) return;
            commit(t('lib.renameComponent'), (d) => {
              const m = (d.componentMasters || []).find((x) => x.id === item.masterId);
              if (!m) return false;
              m.name = name.trim();
              return true;
            });
          },
        }) },
        { label: t('lib.deleteComponent'), icon: 'bi-trash', danger: true, onClick: () => openDialog('confirm', {
          title: t('lib.deleteComponent'),
          message: t('lib.deleteComponentMsg'),
          confirmLabel: t('ok.delete'),
          onConfirm: () => deleteComponentMaster(item.masterId),
        }) },
      ]);
      return;
    }
    if (item.user) {
      openContextMenu(e.clientX, e.clientY, [
        { label: t('lib.insert'), icon: 'bi-plus-circle', onClick: () => insertByKey(item) },
        { label: t('lib.deleteFromLibrary'), icon: 'bi-trash', danger: true, onClick: () => {
          updateLibrary((lib) => { lib.custom = lib.custom.filter((c) => `user-${c.id}` !== item.key); });
          toast('lib.componentRemoved');
        } },
      ]);
      return;
    }
    openContextMenu(rect.right + 4, e.clientY, componentContextMenu(item));
  };

  return (
    <div className="panel panel-lib">
      {isBook && (
        <div className="lib-mode lib-mode-book" title={t('lib.bookHint')}
          onClick={() => setUi({ leftBottomTab: 'book' })} role="button" tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setUi({ leftBottomTab: 'book' }); }}>
          <i className="bi bi-book"></i>
          <span>{mode === 'blocks' ? t('lib.bookPages') : t('lib.forEpub')}</span>
          <span className="lib-mode-count">{groups.reduce((n, [, list]) => n + list.length, 0)}</span>
        </div>
      )}
      <div className="panel-search">
        <i className="bi bi-search"></i>
        <input
          value={st.ui.componentSearch}
          onChange={(e) => setUi({ componentSearch: e.target.value })}
          placeholder={mode === 'blocks' ? t('lib.searchBlocks') : t('lib.searchComponents')}
        />
        {st.ui.componentSearch && (
          <button className="panel-search-clear" onClick={() => setUi({ componentSearch: '' })}><i className="bi bi-x"></i></button>
        )}
      </div>
      <div className="panel-scroll" ref={listRef}>
        {groups.length === 0 && (
          <div className="panel-empty"><i className="bi bi-search"></i><div>{t('ok.nothingFound')}</div></div>
        )}
        {groups.map(([group, list]) => (
          <details key={group} className="lib-group" open>
            <summary><i className="bi bi-chevron-right"></i>{group.startsWith('★') ? group : t(`grp.${group.replace(/^grp\./, '')}`)}<span className="lib-count">{list.length}</span></summary>
            <div className="lib-grid">
              {list.map((item) => (
                <Tile
                  key={item.key}
                  item={item}
                  type={item.master ? 'component-link' : mode === 'blocks' ? 'block' : 'component'}
                  fav={favs.includes(item.key)}
                  onContext={(e) => openContext(e, item)}
                  t={t}
                />
              ))}
            </div>
          </details>
        ))}
        {bookOnly && !search && (
          <div className="lib-hint">
            <i className="bi bi-book"></i> {t('lib.bookHint')}
          </div>
        )}
        {mode === 'components' && !search && !bookOnly && (
          <div className="lib-hint">{t('lib.siteHint')}</div>
        )}
      </div>
    </div>
  );
}

export { DRAG_TYPE };
