import { ARTWORK_ID_PATTERN, artworkIdFor, exportOutlook, sameArtwork } from '@/lib/billing/export-rules'

const base = { unlimited: false, authenticated: true, passes: [], freeRemaining: 3, artworkId: 'a:b' }
const until = '2027-01-21T00:00:00.000Z'

it('recognises a project by its content or its file name', () => {
  const logo = artworkIdFor('<svg/>', 'Logo.svg')
  expect(logo).toMatch(ARTWORK_ID_PATTERN)
  expect(sameArtwork(logo, artworkIdFor('<svg><g/></svg>', ' logo.svg'))).toBe(true)
  expect(sameArtwork(logo, artworkIdFor('<svg/>', 'final.svg'))).toBe(true)
  expect(sameArtwork(logo, artworkIdFor('<svg><g/></svg>', 'icon.svg'))).toBe(false)
})
it('describes each export before it happens, in the order the server decides', () => {
  const open = { availableUntil: until, artworkId: null }
  const bound = { availableUntil: until, artworkId: 'a:z' }
  expect(exportOutlook({ ...base, unlimited: true }).kind).toBe('unlimited')
  expect(exportOutlook({ ...base, authenticated: false }).kind).toBe('sign_in')
  expect(exportOutlook({ ...base, passes: [open, bound] }).kind).toBe('pass')
  expect(exportOutlook({ ...base, passes: [open] }).kind).toBe('binds_pass')
  expect(exportOutlook({ ...base, passes: [{ ...bound, artworkId: 'x:y' }] })).toEqual({ kind: 'free', remaining: 3 })
  expect(exportOutlook({ ...base, freeRemaining: 0 }).kind).toBe('limit')
})
