// Last drag payload started from a panel. Browsers hide dataTransfer contents
// during `dragover`, so the canvas remembers what is being dragged from here.
let payload = null;

export function setDragPayload(p) {
  payload = p || null;
}

export function getDragPayload() {
  return payload;
}
