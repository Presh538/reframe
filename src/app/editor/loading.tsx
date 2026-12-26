/**
 * loading.tsx: server-rendered shell for the editor.
 *
 * Next.js streams this to the browser immediately while the client bundle
 * downloads. It shows the editor's preset panel, cards and playback bar in the same
 * places and the same theme, so the editor appears to fill in.
 */

const card: React.CSSProperties = {
  position: 'absolute',
  top: 'var(--gap, 8px)',
  height: 36,
  borderRadius: 'var(--card-radius, 18px)',
  background: 'var(--ui-card)',
  boxShadow: 'var(--ui-card-shadow)',
}

export default function Loading() {
  return (
    <div className="canvas-bg" style={{ position: 'fixed', inset: 0, overflow: 'hidden' }}>
      <div style={{ ...card, left: 8, width: 216, height: 205 }} />
      <div style={{ ...card, left: 232, width: 68 }} />
      <div style={{ ...card, right: 8, width: 240 }} />
      <div style={{ ...card, top: 'auto', bottom: 8, left: 8, right: 8, height: 44, borderRadius: 22 }} />
    </div>
  )
}
