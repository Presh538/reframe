import styles from './loading.module.css'

/**
 * loading.tsx: server-rendered shell for the editor.
 *
 * Next.js streams this to the browser immediately while the client bundle
 * downloads. It shows the editor's cards and playback bar in the same places
 * and the same theme, so the editor appears to fill in.
 */
export default function Loading() {
  return (
    <div className="canvas-bg" style={{ position: 'fixed', inset: 0, overflow: 'hidden' }}>
      {[styles.presets, styles.file, styles.account, styles.bar].map(place => <div key={place} className={`${styles.card} ${place}`} />)}
    </div>
  )
}
