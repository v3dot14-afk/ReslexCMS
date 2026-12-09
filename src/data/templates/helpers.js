// Shared helpers for composing starter templates from library blocks.
import { BLOCKS } from '../blocks.js';

export { ph } from '../components.js';

/** Inline a library block by key (returns '' when missing). */
export const block = (key) => BLOCKS.find((b) => b.key === key)?.html || '';
