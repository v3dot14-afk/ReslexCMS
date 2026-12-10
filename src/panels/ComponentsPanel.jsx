// Left-top panel: Components / Blocks library with search, favorites, drag & drop.
import { useMemo, useRef } from 'react';
import {
  useStore, setUi, toast, openContextMenu, updateLibrary, openDialog, commit,
  insertComponentInstance, enterComponentEdit, deleteComponentMaster,
} from '../store.js';
import { ALL_COMPONENTS, COMPONENT_GROUPS, componentByKey } from '../data/components.js';
import { BLOCKS, BLOCK_GROUPS } from '../data/blocks.js';
import { bookSafeKeys, BOOK_BLOCK_KEYS } from '../data/bookLibrary.js';
import { componentContextMenu, insertByKey } from '../ui/context.js';
import { setDragPayload } from '../dragState.js';

const DRAG_TYPE = 'application/x-reslex-builder';

export function startItemDrag(e, type, key) {
  e.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ type, key }));
  setDragPayload({ type, key });
  e.dataTransfer.effectAllowed = 'copy';
}

function Tile({ item, type, fav, onContext }) {
  const [col1, col2] = gradFor(item.key);
  return (
    <button
      type="button"
      className="lib-tile"
      draggable
      onDragStart={(e) => startItemDrag(e, type, item.masterId || item.key)}
      onClick={() => (item.master ? insertComponentInstance(item.masterId) : insertByKey(item))}
      onContextMenu={(e) => { e.preventDefault(); onContext(e); }}
      title={`${item.name} — drag onto the stage or click to insert`}
    >
      <span className="lib-tile-icon" style={{ background: `linear-gradient(135deg, ${col1}, ${col2})` }}>
        <i className={`bi ${item.icon}`}></i>
        {fav && <i className="bi bi-star-fill lib-fav-mark"></i>}
      </span>
      <span className="lib-tile-name">{item.name}</span>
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
  const search = st.ui.componentSearch.trim().toLowerCase();
  const favs = st.library.favorites;
  const custom = st.library.custom;
  const listRef = useRef(null);
  // In a book the library offers what an e-reader can actually render; the full
  // Bootstrap catalog stays one click away (and always in website mode).
  const isBook = st.project?.format === 'epub';
  const bookOnly = isBook && !st.ui.libraryFull;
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
    return base.filter(
      (c) =>
        c.name.toLowerCase().includes(search) ||
        c.group.toLowerCase().includes(search) ||
        (c.keywords || []).some((k) => k.includes(search))
    );
  }, [mode, search, bookOnly, safeKeys]);

  const masters = useMemo(() => st.project?.componentMasters || [], [st.project?.componentMasters]);
  const groups = useMemo(() => {
    const map = new Map();
    if (mode === 'components' && masters.length && !search) {
      map.set('Linked', masters.map((m) => ({
        key: `link-${m.id}`, masterId: m.id, name: m.name, group: 'Linked',
        icon: 'bi-boxes', keywords: ['linked', 'component'], master: true,
      })));
    }
    if (mode === 'components' && favs.length && !search) {
      const favItems = favs.map((k) => componentByKey(k)).filter(Boolean);
      if (favItems.length) map.set('★ Favorites', favItems);
    }
    if (mode === 'components' && custom.length && !search) {
      map.set('User', custom.map((c) => ({
        key: `user-${c.id}`, name: c.name, group: 'User', icon: 'bi-bookmark-star', html: c.html, keywords: [], user: true,
      })));
    }
    const groupOrder = mode === 'blocks'
      ? (bookOnly ? BLOCK_GROUPS.filter((g) => g === 'Book Pages') : BLOCK_GROUPS)
      : (bookOnly ? ['Content', 'EPUB'] : COMPONENT_GROUPS);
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
  }, [filtered, mode, favs, custom, search, masters, bookOnly]);

  const openContext = (e, item) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (item.master) {
      openContextMenu(rect.right + 4, e.clientY, [
        { label: 'Insert into page', icon: 'bi-plus-circle', onClick: () => insertComponentInstance(item.masterId) },
        { label: 'Edit component', icon: 'bi-pencil-square', onClick: () => enterComponentEdit(item.masterId) },
        { label: 'Rename…', icon: 'bi-pencil', onClick: () => openDialog('prompt', {
          title: 'Rename component', label: 'Component name', value: item.name,
          onOk: (name) => {
            if (!name.trim()) return;
            commit('Rename component', (d) => {
              const m = (d.componentMasters || []).find((x) => x.id === item.masterId);
              if (!m) return false;
              m.name = name.trim();
              return true;
            });
          },
        }) },
        { label: 'Delete component', icon: 'bi-trash', danger: true, onClick: () => openDialog('confirm', {
          title: 'Delete component',
          message: 'Instances will be detached and keep their current content. This can be undone with Ctrl+Z.',
          confirmLabel: 'Delete',
          onConfirm: () => deleteComponentMaster(item.masterId),
        }) },
      ]);
      return;
    }
    if (item.user) {
      openContextMenu(e.clientX, e.clientY, [
        { label: 'Insert into page', icon: 'bi-plus-circle', onClick: () => insertByKey(item) },
        { label: 'Delete from library', icon: 'bi-trash', danger: true, onClick: () => {
          updateLibrary((lib) => { lib.custom = lib.custom.filter((c) => `user-${c.id}` !== item.key); });
          toast('Component removed');
        } },
      ]);
      return;
    }
    openContextMenu(rect.right + 4, e.clientY, componentContextMenu(item));
  };

  return (
    <div className="panel panel-lib">
      {isBook && (
        <div className="lib-mode">
          <button
            className={!bookOnly ? 'is-active' : ''}
            onClick={() => setUi({ libraryFull: false })}
            title="Elements an e-reader can render (text, images, tables, EPUB blocks)"
          ><i className="bi bi-book"></i> EPUB set</button>
          <button
            className={bookOnly ? '' : 'is-active'}
            onClick={() => setUi({ libraryFull: true })}
            title="The whole Bootstrap catalog — things like carousels and modals only work in a website"
          ><i className="bi bi-grid"></i> Full Bootstrap</button>
        </div>
      )}
      <div className="panel-search">
        <i className="bi bi-search"></i>
        <input
          value={st.ui.componentSearch}
          onChange={(e) => setUi({ componentSearch: e.target.value })}
          placeholder={mode === 'blocks' ? 'Search blocks…' : 'Search components…'}
        />
        {st.ui.componentSearch && (
          <button className="panel-search-clear" onClick={() => setUi({ componentSearch: '' })}><i className="bi bi-x"></i></button>
        )}
      </div>
      <div className="panel-scroll" ref={listRef}>
        {groups.length === 0 && (
          <div className="panel-empty"><i className="bi bi-search"></i><div>Nothing found</div></div>
        )}
        {groups.map(([group, list]) => (
          <details key={group} className="lib-group" open>
            <summary><i className="bi bi-chevron-right"></i>{group}<span className="lib-count">{list.length}</span></summary>
            <div className="lib-grid">
              {list.map((item) => (
                <Tile
                  key={item.key}
                  item={item}
                  type={item.master ? 'component-link' : mode === 'blocks' ? 'block' : 'component'}
                  fav={favs.includes(item.key)}
                  onContext={(e) => openContext(e, item)}
                />
              ))}
            </div>
          </details>
        ))}
        {bookOnly && !search && (
          <div className="lib-hint">
            Book mode hides elements an e-reader cannot render (navbars, modals, video, scripts).
            {' '}Switch to <b>Full Bootstrap</b> to see everything.
          </div>
        )}
        {mode === 'components' && !search && !bookOnly && (
          <div className="lib-hint">Double-click or drag a component onto the stage. Right-click for options.</div>
        )}
      </div>
    </div>
  );
}

export { DRAG_TYPE };
