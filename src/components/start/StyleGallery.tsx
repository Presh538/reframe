'use client'

import { ArrowRightIcon } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { PresetIcon } from '@/components/editor/PresetIcon'
import { ArtworkPreview, useCanAnimateOnHover } from '@/components/ui/ArtworkPreview'
import { Segmented } from '@/components/ui/Segmented'
import { trackHomeAction, trackLibraryItemSelected } from '@/lib/analytics'
import { getPresetsByCategory, type Preset } from '@/lib/presets'
import { EDITOR_PATH } from '@/lib/routes'
import { loadSample, warmEditor } from '@/lib/start/open'
import { getSample, styleLook } from '@/lib/start/samples'
import { STYLE_ART, type StyleArt } from '@/lib/start/style-art'
import { DEFAULT_PARAMS } from '@/types'
import styles from './HomeSections.module.css'

const PANEL = 'style-sets'
const COLUMNS = 5

type SetName = 'Logo' | 'Icon' | 'Illustration' | 'UI'

/** Drawings for the sets whose styles have none of their own, in the editor's order. */
const DRAWINGS: Record<Exclude<SetName, 'UI'>, string[]> = {
  Logo: ['bloom', 'hey', 'layers', 'loader', 'buddy', 'toggle', 'payment'],
  Icon: ['toggle', 'bloom', 'loader', 'buddy', 'layers', 'hey', 'payment'],
  Illustration: ['buddy', 'layers', 'bloom', 'payment', 'hey', 'toggle', 'loader'],
}
const artFor = (set: SetName, id: string, index: number): StyleArt =>
  set === 'UI' ? STYLE_ART[id] : getSample(DRAWINGS[set][index % DRAWINGS[set].length])

const SETS = (['Logo', 'Icon', 'Illustration', 'UI'] satisfies SetName[]).map(name => ({
  name,
  items: getPresetsByCategory(name).map((preset, index) => ({ preset, art: artFor(name, preset.id, index) })),
}))

/** All the styles, a set at a time. They play only while they can be seen. */
export function StyleGallery() {
  const router = useRouter()
  const boxRef = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  const [current, setCurrent] = useState<SetName>('Logo')
  const canAnimate = useCanAnimateOnHover()

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting))
    observer.observe(boxRef.current!)
    return () => observer.disconnect()
  }, [])

  const open = (preset: Preset, art: StyleArt) => {
    loadSample(art, styleLook(preset.id, art))
    trackLibraryItemSelected({ itemId: preset.id, itemName: preset.name, category: 'style', source: 'start' })
    router.push(EDITOR_PATH)
  }

  return (
    <>
      <div className={styles.styleTabs}>
        <Segmented
          label="Style sets"
          panelId={PANEL}
          options={SETS.map(({ name }) => ({ value: name, label: name }))}
          value={current}
          onChange={name => { setCurrent(name); trackHomeAction({ action: `styles:${name.toLowerCase()}` }) }}
        />
      </div>
      <div ref={boxRef} id={PANEL} role="tabpanel" aria-labelledby={`${PANEL}-tab-${current}`}>
        {SETS.map(({ name, items }) => {
          const left = (COLUMNS - items.length % COLUMNS) % COLUMNS
          return (
            <ul key={name} className={styles.styles} hidden={name !== current}>
              {items.map(({ preset, art }) => (
                <li key={preset.id}>
                  <button
                    type="button"
                    data-icon-row
                    className={styles.style}
                    aria-label={`Open the ${preset.name} style in the editor`}
                    onPointerEnter={warmEditor}
                    onClick={() => open(preset, art)}
                  >
                    <span className={styles.styleArt} style={{ '--tile': art.background } as CSSProperties}>
                      <ArtworkPreview source={art.source} presetId={preset.id} params={DEFAULT_PARAMS} playing={seen && canAnimate && name === current} rest="finished" />
                    </span>
                    <span className={styles.styleName}><PresetIcon id={preset.id} />{preset.name}</span>
                  </button>
                </li>
              ))}
              {left > 0 && (
                <li className={styles.ownCell} data-span={left}>
                  <Link href={EDITOR_PATH} data-track="styles:own" className={styles.own}>
                    <span><strong>Or describe your own</strong>The AI makes it for your drawing.</span>
                    <ArrowRightIcon size={20} aria-hidden="true" />
                  </Link>
                </li>
              )}
            </ul>
          )
        })}
      </div>
    </>
  )
}
