'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArtworkPreview, useCanAnimateOnHover } from '@/components/ui/ArtworkPreview'
import { Segmented } from '@/components/ui/Segmented'
import { Slider } from '@/components/ui/Slider'
import type { SiteCopy } from '@/content/en'
import { getSample } from '@/lib/start/samples'
import { DEFAULT_PARAMS, type EasingType } from '@/types'
import styles from './HomeSections.module.css'

const HEY = getSample('hey')
const SECONDS = HEY.plan.duration
const EASINGS = [['ease-in-out', 'smooth'], ['spring', 'spring'], ['linear', 'linear']] as const
const BACKGROUNDS = [['lime', '#D6FF4B'], ['lilac', '#C9B6FF'], ['pink', '#FFB3D1'], ['cream', '#F6F1E7']] as const

/** Three of the editor's own settings, working. */
export function TuneDemo({ copy }: { copy: SiteCopy['features']['tune'] }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)
  const [duration, setDuration] = useState(SECONDS)
  const [easing, setEasing] = useState<EasingType>('ease-in-out')
  const [background, setBackground] = useState(HEY.background)
  const params = useMemo(() => ({ ...DEFAULT_PARAMS, easing, speed: SECONDS / duration }), [easing, duration])
  const canAnimate = useCanAnimateOnHover()

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting))
    observer.observe(boxRef.current!)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={boxRef} className={styles.demo} style={{ '--tile': background } as CSSProperties}>
      <div className={styles.demoArt}>
        <ArtworkPreview source={HEY.source} presetId={null} plan={HEY.plan} params={params} playing={seen && canAnimate} rest="finished" />
      </div>
      <div className={styles.controls} data-buttons="canvas">
        <span>{copy.duration}</span>
        <Slider label={copy.duration} value={duration} min={0.8} max={4} step={0.1} format={value => `${value.toFixed(1)}s`} onChange={setDuration} />
        <span>{copy.easing}</span>
        <Segmented label={copy.easing} options={EASINGS.map(([value, name]) => ({ value, label: copy[name] }))} value={easing as (typeof EASINGS)[number][0]} onChange={setEasing} />
        <span>{copy.background}</span>
        <div className={styles.swatches}>
          {BACKGROUNDS.map(([name, colour]) => (
            <button key={colour} type="button" aria-label={copy[name]} aria-pressed={colour === background} style={{ background: colour }} onClick={() => setBackground(colour)} />
          ))}
        </div>
      </div>
    </div>
  )
}
