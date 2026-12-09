// Isolated hover state — kept out of the main store so that pointer movement
// over the stage or the layers tree does not re-render the whole application.
import { useSyncExternalStore } from 'react';

let hoverId = null;
const listeners = new Set();

function emit() {
  for (const fn of listeners) fn();
}

export function setHover(id) {
  const next = id || null;
  if (hoverId === next) return;
  hoverId = next;
  emit();
}

export function getHover() {
  return hoverId;
}

export function subscribeHover(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useHover() {
  return useSyncExternalStore(subscribeHover, getHover, getHover);
}
