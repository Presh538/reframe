import { stripExternalRefs } from '@/lib/svg/external-refs'

describe('stripExternalRefs', () => {
  it('takes the whole address, so the file stays readable', () => {
    expect(stripExternalRefs('<a href="https://example.com/a?b=1"><rect/></a>')).toBe('<a><rect/></a>')
    expect(stripExternalRefs(`<a xlink:href='//example.com' id="x"/>`)).toBe('<a id="x"/>')
    expect(stripExternalRefs('<a href="javascript:alert(1)" src=""/>')).toBe('<a/>')
  })
  it('keeps references inside the file', () => {
    const svg = `<use href="#shape"/><linearGradient xlink:href='#a'/><image href="data:image/png;base64,AA"/>`
    expect(stripExternalRefs(svg)).toBe(svg)
  })
})
