// Overview (Layers) panel — hierarchical tree of the active page.
import React, { useState, useCallback } from 'react';
import { useStore, select, setUi, commit, toast, openContextMenu } from '../store.js';
import { useHover, setHover } from '../hoverStore.js';
import { isText, nodeLabel, walk } from '../model.js';
import { layerContextMenu } from '../ui/context.js';

const TAG_ICONS = {
  div: 'bi-square', section: 'bi-window', header: 'bi-window-top', footer: 'bi-window-bottom',
  main: 'bi-window-stack', article: 'bi-file-earmark-text', aside: 'bi-layout-sidebar-inset',
  nav: 'bi-menu-button-wide', a: 'bi-link-45deg', img: 'bi-image', video: 'bi-play-circle',
  iframe: 'bi-window-stack', button: 'bi-hand-index', input: 'bi-input-cursor-text',
  form: 'bi-ui-checks-grid', ul: 'bi-list-ul', ol: 'bi-list-ol', li: 'bi-dot',
  p: 'bi-paragraph', span: 'bi-type', h1: 'bi-type-h1', h2: 'bi-type-h2', h3: 'bi-type-h3',
  h4: 'bi-type-h4', h5: 'bi-type-h5', h6: 'bi-type-h6', figure: 'bi-file-earmark-richtext',
  table: 'bi-table', tr: 'bi-layout-three-columns', td: 'bi-square', select: 'bi-menu-down',
  textarea: 'bi-card-text', label: 'bi-tag', hr: 'bi-dash', br: 'bi-slash-circle',
  blockquote: 'bi-quote', time: 'bi-clock', pre: 'bi-code-slash', code: 'bi-code',
};

const LayerRow = React.memo(function LayerRow({ node, depth, selectedIds, expanded, toggle, onContext, dropState }) {
  const hoverId = useHover();
  const isOpen = expanded[node.id] !== false; // default expanded
  const text = isText(node);
  const selected = selectedIds.includes(node.id);
  const hasElChildren = !text && node.children && node.children.some((c) => !isText(c));
  const dropCls = dropState && dropState.id === node.id ? `drop-${dropState.pos}` : '';

  return (
    <>
      <div
        data-rid={node.id}
        className={`layer-row ${selected ? 'is-selected' : ''} ${hoverId === node.id ? 'is-hover' : ''} ${dropCls}`}
        style={{ paddingLeft: 6 + depth * 14 }}
        onClick={() => select(node.id)}
        onMouseEnter={() => setHover(node.id)}
        onMouseLeave={() => setHover(null)}
        onContextMenu={(e) => { e.preventDefault(); select(node.id); onContext(e, node.id); }}
        onDragStart={(e) => {
          e.dataTransfer.setData('application/x-reslex-builder', JSON.stringify({ type: 'node', id: node.id }));
          e.dataTransfer.effectAllowed = 'move';
        }}
        draggable
      >
        {hasElChildren ? (
          <button
            className={`layer-twist ${isOpen ? 'open' : ''}`}
            onClick={(e) => { e.stopPropagation(); toggle(node.id); }}
          >
            <i className="bi bi-chevron-right"></i>
          </button>
        ) : (
          <span className="layer-twist-spacer"></span>
        )}
        <i className={`bi layer-icon ${text ? 'bi-fonts' : TAG_ICONS[node.tag] || 'bi-square'}`}></i>
        <span className={`layer-label ${text ? 'layer-text' : ''}`}>{node.label || nodeLabel(node)}</span>
        {node.hidden && <i className="bi bi-eye-slash layer-flag" title="Hidden"></i>}
        {node.loop && <i className="bi bi-arrow-repeat layer-flag" title="CMS Loop"></i>}
        {node.bind && <i className="bi bi-link-45deg layer-flag" title="Bound to CMS field"></i>}
        <button
          className="layer-eye"
          title={node.hidden ? 'Show' : 'Hide'}
          onClick={(e) => {
            e.stopPropagation();
            commit(node.hidden ? 'Show element' : 'Hide element', (draft) => {
              const page = draft.pages.find((p) => p.id === draft.activePageId);
              if (!page) return false;
              let t = null;
              walk(page.root, (n) => { if (n.id === node.id) t = n; });
              if (!t) return false;
              t.hidden = !t.hidden;
              return true;
            });
          }}
        >
          <i className={`bi ${node.hidden ? 'bi-eye-slash' : 'bi-eye'}`}></i>
        </button>
      </div>
      {!text && isOpen && node.children && node.children.map((c) => (
        <LayerRow
          key={c.id}
          node={c}
          depth={depth + 1}
          selectedIds={selectedIds}
          expanded={expanded}
          toggle={toggle}
          onContext={onContext}
          dropState={dropState}
        />
      ))}
    </>
  );
});

export default function OverviewPanel() {
  const st = useStore();
  const page = st.project?.pages.find((p) => p.id === st.project.activePageId) || st.project?.pages[0];
  const [dropState, setDropState] = useState(null); // {id, pos}

  const expanded = st.ui.expandedLayers;

  const toggle = useCallback((id) => {
    setUi((ui) => ({
      expandedLayers: { ...ui.expandedLayers, [id]: ui.expandedLayers[id] === false },
    }));
  }, []);

  const onContext = useCallback((e, id) => {
    const rect = { x: e.clientX, y: e.clientY };
    openContextMenu(rect.x, rect.y, layerContextMenu(id));
  }, []);

  const handleDrop = (e) => {
    e.preventDefault();
    const target = dropState;
    setDropState(null);
    if (!target) return;
    const raw = e.dataTransfer.getData('application/x-reslex-builder');
    if (!raw) return;
    let payload;
    try { payload = JSON.parse(raw); } catch { return; }
    if (payload.type !== 'node') return;
    const { id: dragId } = payload;
    if (dragId === target.id) return;

    commit('Move element', (draft) => {
      const pg = draft.pages.find((p) => p.id === draft.activePageId);
      if (!pg) return false;
      // cannot move into own descendant
      let node = null;
      let isDesc = false;
      const findTarget = (n) => {
        if (n.id === target.id) { node = n; return; }
        if (n.children) n.children.forEach(findTarget);
      };
      findTarget(pg.root);
      if (!node) return false;
      walk(node, (n) => { if (n.id === dragId) isDesc = true; });
      if (isDesc) { toast('Cannot move an element inside itself', 'error'); return false; }

      let dragged = null;
      let oldParent = null;
      let removedIndex = -1;
      const rec = (n) => {
        if (!n.children) return false;
        const i = n.children.findIndex((c) => c.id === dragId);
        if (i >= 0) { dragged = n.children[i]; oldParent = n; removedIndex = i; n.children.splice(i, 1); return true; }
        return n.children.some(rec);
      };
      rec(pg.root);
      if (!dragged) return false;

      if (target.pos === 'inside') {
        node.children = node.children || [];
        node.children.unshift(dragged);
      } else {
        const parent = findParentOf(pg.root, target.id);
        if (!parent) { node.children.push(dragged); return true; }
        let idx = parent.children.findIndex((c) => c.id === target.id);
        if (target.pos === 'after') idx += 1;
        if (oldParent === parent && removedIndex < idx) idx -= 1;
        parent.children.splice(Math.max(0, idx), 0, dragged);
      }
      return true;
    });
    select(dragId);
  };

  const findParentOf = (root, id, parent = null) => {
    if (root.id === id) return parent;
    if (root.children) {
      for (const c of root.children) {
        const f = findParentOf(c, id, root);
        if (f) return f;
      }
    }
    return null;
  };

  if (!page) return <div className="panel"><div className="panel-empty">No page</div></div>;

  return (
    <div
      className="panel panel-layers"
      onDragOver={(e) => {
        const raw = e.dataTransfer.types.includes('application/x-reslex-builder');
        if (!raw) return;
        e.preventDefault();
        const row = e.target.closest?.('.layer-row');
        if (!row) {
          setDropState({ id: page.root.id, pos: 'inside' });
          return;
        }
        const rect = row.getBoundingClientRect();
        const pos = e.clientY < rect.top + rect.height * 0.3 ? 'before'
          : e.clientY > rect.bottom - rect.height * 0.3 ? 'after' : 'inside';
        // resolve id from row — find via data attr
        setDropState({ id: row.dataset.rid, pos });
      }}
      onDragLeave={() => setDropState(null)}
      onDragEnd={() => setDropState(null)}
      onDrop={handleDrop}
    >
      <div className="panel-scroll">
        <div
          className={`layer-root-label ${dropState?.id === page.root.id && dropState.pos === 'inside' ? 'drop-inside' : ''}`}
        >
          <i className="bi bi-file-earmark-text"></i> {page.name}
        </div>
        <LayerRowWrapper
          page={page}
          selectedIds={st.ui.selectedIds || []}
          expanded={expanded}
          toggle={toggle}
          onContext={onContext}
          dropState={dropState}
        />
      </div>
    </div>
  );
}

function LayerRowWrapper({ page, selectedIds, expanded, toggle, onContext, dropState }) {
  return page.root.children && page.root.children.length ? (
    page.root.children.map((c) => (
      <LayerRow
        key={c.id}
        node={c}
        depth={1}
        selectedIds={selectedIds}
        expanded={expanded}
        toggle={toggle}
        onContext={onContext}
        dropState={dropState}
      />
    ))
  ) : (
    <div className="panel-empty small">Empty page — drag components here</div>
  );
}
