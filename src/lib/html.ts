/** Markup that is safe to put in the page. Only the `html` tag creates it. */
export class SafeHtml {
  constructor(private readonly markup: string) {}
  toString() { return this.markup; }
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

type Value = string | number | false | null | undefined | SafeHtml | Value[];

function toMarkup(value: Value): string {
  if (Array.isArray(value)) return value.map(toMarkup).join('');
  if (value instanceof SafeHtml) return value.toString();
  if (value === false || value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, c => ENTITIES[c]!);
}

/** Template tag that escapes every inserted value, so user text can never become markup. */
export function html(strings: TemplateStringsArray, ...values: Value[]): SafeHtml {
  return new SafeHtml(strings.reduce((out, s, i) => out + toMarkup(values[i - 1]) + s));
}

export function setHtml(el: Element, content: SafeHtml) { el.innerHTML = content.toString(); }

/** Finds an element that must exist. */
export function $<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}
