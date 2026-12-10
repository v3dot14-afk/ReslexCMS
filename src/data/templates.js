// Templates registry — starter designs for the New Design dialog.
// Designs live per-category under ./templates/; this file flattens them.
import { TEMPLATES_BASICS } from './templates/basics.js';
import { TEMPLATES_BUSINESS } from './templates/business.js';
import { TEMPLATES_STARTUP } from './templates/startup.js';
import { TEMPLATES_PERSONAL } from './templates/personal.js';
import { TEMPLATES_STORE } from './templates/store.js';
import { TEMPLATES_CONTENT } from './templates/content.js';
import { TEMPLATES_FOOD } from './templates/food.js';
import { TEMPLATES_TRAVEL } from './templates/travel.js';
import { TEMPLATES_HEALTH } from './templates/health.js';
import { TEMPLATES_CREATIVE } from './templates/creative.js';
import { TEMPLATES_EDUCATION } from './templates/education.js';
import { TEMPLATES_NONPROFIT } from './templates/nonprofit.js';
import { TEMPLATES_BOOKS } from './templates/books.js';
import { withSite } from './templates/helpers.js';

const RAW_TEMPLATES = [
  ...TEMPLATES_BASICS,
  ...TEMPLATES_BUSINESS,
  ...TEMPLATES_STARTUP,
  ...TEMPLATES_PERSONAL,
  ...TEMPLATES_STORE,
  ...TEMPLATES_CONTENT,
  ...TEMPLATES_FOOD,
  ...TEMPLATES_TRAVEL,
  ...TEMPLATES_HEALTH,
  ...TEMPLATES_CREATIVE,
  ...TEMPLATES_EDUCATION,
  ...TEMPLATES_NONPROFIT,
  ...TEMPLATES_BOOKS,
];

/**
 * Every design is published as a multi-page site: Home plus category pages,
 * About and Contact, with a working menu on every page.
 */
export const TEMPLATES = RAW_TEMPLATES.map((t) => (t.format === 'epub' ? t : withSite(t)));

export function templateByKey(key) {
  return TEMPLATES.find((t) => t.key === key) || null;
}
