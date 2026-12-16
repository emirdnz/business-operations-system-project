export const originalText = new WeakMap<Node, string>();

export const translationState = { active: false };

export function sourceText(el: Element): string {
  if (!translationState.active) return el.textContent ?? "";
  let out = "";
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    out += originalText.get(n) ?? n.nodeValue ?? "";
  }
  return out;
}
