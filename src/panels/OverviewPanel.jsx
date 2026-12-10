// Overview (Layers) panel — hierarchical tree of the active page.
import React, { useState, useCallback } from 'react';
import { useT } from '../i18n.js';
import { useStore, select, setUi, commit, toast, openContextMenu, treeRoot, treeOf, moveElementTo } from '../store.js';
import { useHover, setHover } from '../hoverStore.js';
import { isText, nodeLabel, walk } from '../model.js';
import { layerContextMenu } from '../ui/context.js';
import { setDragPayload } from '../dragState.js';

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
  const t = useT();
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
          setDragPayload({ type: 'node', id: node.id });
          e.dataTransfer.effectAllowed = 'move';
        }}
        draggable
      >
        {hasElChildren ? (
          <button
            className={`layer-twist ${isOpen ? 'open' : ''}`}
            title={isOpen ? t('layers.collapse') : t('layers.expand')}
            aria-label={isOpen ? t('layers.collapse') : t('layers.expand')}
            aria-expanded={isOpen}
            onClick={(e) => { e.stopPropagation(); toggle(node.id); }}
          >
            <i className="bi bi-chevron-right"></i>
          </button>
        ) : (
          <span className="layer-twist-spacer"></span>
        )}
        <i className={`bi layer-icon ${text ? 'bi-fonts' : TAG_ICONS[node.tag] || 'bi-square'}`}></i>
        <span className={`layer-label ${text ? 'layer-text' : ''}`}>{node.label || nodeLabel(node)}</span>
        {node.hidden && <i className="bi bi-eye-slash layer-flag" title={t('opt.hidden')}></i>}
        {node.loop && <i className="bi bi-arrow-repeat layer-flag" title={t('opt.cmsLoop')}></i>}
        {node.bind && <i className="bi bi-link-45deg layer-flag" title={t('layers.bound')}></i>}
        <button
          className="layer-eye"
          title={node.hidden ? t('layers.show') : t('layers.hide')}
          onClick={(e) => {
            e.stopPropagation();
            commit(node.hidden ? t('layers.showElement') : t('layers.hideElement'), (draft) => {
              const tree = treeOf(draft);
              if (!tree) return false;
              let t = null;
              walk(tree.root, (n) => { if (n.id === node.id) t = n; });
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
  const t = useT();
  const page = st.project?.pages.find((p) => p.id === st.project.activePageId) || st.project?.pages[0];
  const [dropState, setDropState] = useState(null); // {id, pos}

  const expanded = st.ui.expandedLayers;

  // Collapse by setting the key to false; expanding removes the key again so the
  // "expanded by default" behaviour keeps working after a project switch.
  const toggle = useCallback((id) => {
    setUi((ui) => {
      const next = { ...ui.expandedLayers };
      if (next[id] === false) delete next[id];
      else next[id] = false;
      return { expandedLayers: next };
    });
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

    const root = treeRoot();
    if (!root) return;
    let parentId;
    let index;
    if (target.pos === 'inside') {
      parentId = target.id;
      index = 0;
    } else {
      const parent = findParentOf(root, target.id);
      if (!parent) return;
      const i = parent.children.findIndex((c) => c.id === target.id);
      parentId = parent.id;
      index = target.pos === 'after' ? i + 1 : i;
    }
    const ok = moveElementTo(dragId, parentId, index);
    if (!ok) toast('toast.cannotMoveInside', 'error');
    else select(dragId);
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

  const editingId = st.ui.editingComponent;
  const master = editingId
    ? (st.project?.componentMasters || []).find((m) => m.id === editingId) || null
    : null;
  const root = master ? master.node : (page ? page.root : null);

  if (!root) return <div className="panel"><div className="panel-empty">{t('layers.noPage')}</div></div>;

  return (
    <div
      className="panel panel-layers"
      onDragOver={(e) => {
        const raw = e.dataTransfer.types.includes('application/x-reslex-builder');
        if (!raw) return;
        e.preventDefault();
        const row = e.target.closest?.('.layer-row');
        if (!row) {
          setDropState({ id: root.id, pos: 'inside' });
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
          className={`layer-root-label ${dropState?.id === root.id && dropState.pos === 'inside' ? 'drop-inside' : ''}`}
        >
          <i className={`bi ${master ? 'bi-boxes' : 'bi-file-earmark-text'}`}></i> {master ? `${t('layers.component')} · ${master.name}` : page.name}
        </div>
        <LayerRowWrapper
          root={root}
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

function LayerRowWrapper({ root, selectedIds, expanded, toggle, onContext, dropState }) {
  const t = useT();
  return root.children && root.children.length ? (
    root.children.map((c) => (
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
    <div className="panel-empty small">{t('ok.empty')}</div>
  );
}
