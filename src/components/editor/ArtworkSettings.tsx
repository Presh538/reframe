'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { ColorField } from '@/components/ui/ColorField'
import { Slider } from '@/components/ui/Slider'
import { updateArtworkLive, useEditorStore } from '@/lib/store/editor'
import { Row } from './PanelRow'
import styles from './Panel.module.css'

/** Enough for a logo or an icon. An illustration can have hundreds. */
const FIRST_COLORS = 12

/** How the artwork itself looks, whatever its animation. */
export function ArtworkSettings() {
  const { background, padding, colors } = useEditorStore(s => s.artwork)
  const found = useEditorStore(s => s.artworkColors)
  const update = useEditorStore(s => s.updateArtwork)
  const [showAll, setShowAll] = useState(false)

  const swap = (from: string, to: string) => {
    const next = { ...colors }
    if (to === from) delete next[from]
    else next[from] = to
    return { colors: next }
  }
  const shown = showAll ? found : found.slice(0, FIRST_COLORS)

  return (
    <>
      <div className={styles.rows}>
        <Row label="Background">
          <ColorField
            label="Background"
            value={background}
            onPick={color => updateArtworkLive({ background: color })}
            onChange={color => update({ background: color })}
            onClear={background ? () => update({ background: null }) : undefined}
            clear="remove"
          />
        </Row>
        <Row label="Padding">
          <Slider label="Padding" value={padding} min={0} max={50} step={1} format={v => `${v}%`} onChange={value => update({ padding: value })} />
        </Row>
      </div>
      <div className={styles.rows}>
        <div className={styles.easingHead}><span>Colours</span>{found.length > 0 && <span>{found.length}</span>}</div>
        {found.length === 0 && <p className={styles.note}>There are no plain colours to change in this file.</p>}
        <div className={styles.colors}>
          {shown.map(color => (
            <ColorField
              key={color}
              label={`Colour ${color.toUpperCase()}`}
              value={colors[color] ?? color}
              onPick={to => updateArtworkLive(swap(color, to))}
              onChange={to => update(swap(color, to))}
              onClear={colors[color] ? () => update(swap(color, color)) : undefined}
              clear="restore"
            />
          ))}
        </div>
        {found.length > FIRST_COLORS && (
          <Button size="sm" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : `Show all ${found.length}`}</Button>
        )}
      </div>
    </>
  )
}
