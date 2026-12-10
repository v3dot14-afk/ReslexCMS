// Bootstrap 5 bundle (Popper included), imported as text so it can be inlined
// into the stage iframe, the Preview modal and single-file exports.
//
// Why inline instead of a <script src>: the desktop release runs from file://,
// where a srcdoc iframe cannot fetch a sibling script. As text it also travels
// inside the exported .zip without a second request.
import BS_RAW from '../../node_modules/bootstrap/dist/js/bootstrap.bundle.min.js?raw';

/** The bundle text, safe to drop inside <script>…</script>. */
export const BOOTSTRAP_JS = String(BS_RAW).replace(/<\/script/gi, '<\\/script');

/** True when this markup needs Bootstrap's JS behaviour (modals, tabs, …). */
export function usesBootstrap(html) {
  return /data-bs-(toggle|target|ride|dismiss|spy|slide|parent|title|content)/.test(String(html || ''));
}

/** Do any of the project's pages need it? */
export function projectUsesBootstrap(project) {
  if (!project?.pages) return false;
  return project.pages.some((p) => usesBootstrap(JSON.stringify(p.root || {})));
}
