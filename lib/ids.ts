/**
 * Project ID from a URL segment. WhatsApp URL buttons append the project ID to the template's base
 * URL. If the template was saved with the placeholder written out as text (for example
 * "%7B%7B1%7D%7D", the URL-encoded form of "{{1}}"), the ID arrives with that text in front of it.
 * Strip it, so a template saved that way still works.
 */
export function cleanProjectId(raw: string): string {
  let id = raw;
  try {
    id = decodeURIComponent(raw);
  } catch {
    /* keep raw */
  }
  return id.replace(/^(\{\{\s*1\s*\}\}|%7B%7B1%7D%7D)+/i, "").trim();
}
