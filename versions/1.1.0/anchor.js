const htmlNamespace = "http://www.w3.org/1999/xhtml";
const tags = new Set(
  "a article aside button details dialog div fieldset footer form h1 h2 h3 h4 h5 h6 header img input label legend li main nav ol p section select small span strong summary table tbody td textarea tfoot th thead tr ul".split(" "),
);

export function validAnchorPath(path) {
  if (typeof path !== "string" || !path || path.length > 128) return false;
  const parts = path.split(" > ");
  return parts.length <= 5 && parts.every((part) => {
    const match = /^([a-z][a-z0-9]*):nth-of-type\(([1-9]\d{0,2})\)$/.exec(part);
    return match && match[0] === part && tags.has(match[1]);
  });
}

export const keyboardTarget =
  "a[href], button, input, select, textarea, summary, [tabindex], [contenteditable], [role='button'], [role='link']";
const semanticTarget = `${keyboardTarget}, label, h1, h2, h3, td, th`;

function isAllowed(element) {
  return element.namespaceURI === htmlNamespace && tags.has(element.localName);
}

export function anchorTarget(element) {
  if (!element || !document.body?.contains(element)) return null;
  // For display:contents, find a visual box without diving into page content.
  for (let target = element.closest(semanticTarget) ?? element;
    target && target !== document.body; target = target.parentElement) {
    if (isAllowed(target) && target.getClientRects().length) return target;
  }
  return null;
}

export function anchorPath(target) {
  const segments = [];
  let length = 0;
  for (let element = target; element && isAllowed(element) && segments.length < 5; element = element.parentElement) {
    // Read only allowlisted HTML tags and sibling positions, never content or attributes.
    let index = 1;
    for (let sibling = element.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
      if (sibling.namespaceURI === htmlNamespace && sibling.localName === element.localName) index++;
      if (index > 999) break;
    }
    if (index > 999) break;
    const segment = `${element.localName}:nth-of-type(${index})`;
    length += segment.length + (segments.length ? 3 : 0);
    if (length > 128) break;
    segments.unshift(segment);
  }
  return segments.length ? segments.join(" > ") : undefined;
}
