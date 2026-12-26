/**
 * The safety cleaner deletes any id that is also a built-in name of the page,
 * such as "head", "body", "title" or "target". Parts lost their names that way,
 * and gradients and clip paths stopped working. An underscore keeps them apart.
 */
export function renameClashingIds(raw: string, clashes: (id: string) => boolean): string {
  const ids = new Set([...raw.matchAll(/\sid\s*=\s*(["'])(.*?)\1/g)].map(match => match[2]))
  const taken = [...ids].filter(clashes)
  if (!taken.length) return raw

  let result = raw
  for (const id of taken) {
    let name = `${id}_`
    while (ids.has(name)) name += '_'
    ids.add(name)
    const text = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    result = result
      .replace(new RegExp(`(\\sid\\s*=\\s*)(["'])${text}\\2`, 'g'), (_, start: string, quote: string) => `${start}${quote}${name}${quote}`)
      // url(#id), href="#id" and #id in the file's own styles.
      .replace(new RegExp(`#${text}(?![\\w-])`, 'g'), () => `#${name}`)
  }
  return result
}
