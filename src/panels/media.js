// Image media helpers: add to library (compressed data URLs) and insert into pages.
import { uid, textNode, walk, isText } from '../model.js';
import { commit, select, getState, toast, insertNodes } from '../store.js';
import { parseHtml } from '../model.js';

const MAX_DIM = 1600;
const QUALITY = 0.82;

/** Re-encode an image File to a compressed JPEG/PNG data URL. */
export function addImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Not an image'));
      return;
    }
    // SVGs are stored as-is (text)
    if (file.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onload = () => resolve({ id: uid('img'), name: file.name, src: reader.result });
      reader.onerror = reject;
      reader.readAsDataURL(file);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(1, MAX_DIM / Math.max(width, height));
        width = Math.round(width * scale);
        height = Math.round(height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const isPng = file.type === 'image/png' && scale === 1;
        const dataUrl = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', QUALITY);
        resolve({ id: uid('img'), name: file.name, src: dataUrl });
      };
      img.onerror = () => reject(new Error('Decode failed'));
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Add an image by URL (or data URL) into the project media library. */
export function addImageByUrl(url, name) {
  const img = { id: uid('img'), name: name || url.split('/').pop()?.slice(0, 40) || 'image', src: url };
  commit('Add image', (draft) => {
    draft.images = draft.images || [];
    draft.images.push(img);
    return true;
  });
  return img;
}

export function registerImage(img) {
  commit('Add image', (draft) => {
    draft.images = draft.images || [];
    if (!draft.images.find((i) => i.id === img.id)) draft.images.push(img);
    return true;
  });
}

export function removeImage(id) {
  commit('Delete image', (draft) => {
    draft.images = (draft.images || []).filter((i) => i.id !== id);
    return true;
  });
}

/** Insert an <img> node at the given drop location (or after selection). */
export function insertImageNode(img, drop) {
  const s = getState();
  const page = s.project.pages.find((p) => p.id === s.project.activePageId) || s.project.pages[0];
  const used = new Set();
  walk(page.root, (n) => used.add(n.id));
  const { nodes } = parseHtml(
    `<img src="${img.src.replace(/"/g, '&quot;')}" class="img-fluid" alt="${(img.name || 'Image').replace(/"/g, '')}">`,
    used
  );
  let parentId = drop?.parentId;
  let index = drop?.index;
  if (!parentId) {
    parentId = s.ui.selectedId || page.root.id;
    index = null;
  }
  insertNodes(nodes, parentId, index);
}
