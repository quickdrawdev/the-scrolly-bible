// Allow-list sanitizer for study-note HTML. The data pipeline already emits
// only these tags, but notes are rendered with innerHTML, so check again on
// the device: anything not listed here is dropped (its text is kept).

const TAGS = new Set(['P', 'H3', 'H4', 'B', 'STRONG', 'EM', 'SPAN', 'SUP', 'SUB', 'A'])
const CLASSES = new Set(['lead', 'sc', 'refs', 'list', 'indent'])
const DATA_REF = /^[0-9A-Z]{3}\.\d+\.\d+(-[0-9A-Z]{3}\.\d+\.\d+)?$/
const DATA_ITEM = /^[\w.:-]+$/

export function sanitizeNoteHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  clean(doc.body)
  return doc.body.innerHTML
}

function clean(el: Element) {
  for (const child of [...el.children]) {
    clean(child)
    if (!TAGS.has(child.tagName)) {
      child.replaceWith(...child.childNodes)
      continue
    }
    for (const attr of [...child.attributes]) {
      const ok =
        (attr.name === 'class' && attr.value.split(' ').every((c) => CLASSES.has(c))) ||
        (attr.name === 'data-ref' && DATA_REF.test(attr.value)) ||
        (attr.name === 'data-item' && DATA_ITEM.test(attr.value))
      if (!ok) child.removeAttribute(attr.name)
    }
  }
}
