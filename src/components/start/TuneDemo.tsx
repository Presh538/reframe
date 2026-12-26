'use client'

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArtworkPreview, useCanAnimateOnHover } from '@/components/ui/ArtworkPreview'
import { Segmented } from '@/components/ui/Segmented'
import { Slider } from '@/components/ui/Slider'
import { getSample } from '@/lib/start/samples'
import { DEFAULT_PARAMS, type EasingType } from '@/types'
import styles from './HomeSections.module.css'

const HEY = getSample('hey')
const SECONDS = HEY.plan.duration
const EASINGS = [{ value: 'ease-in-out', label: 'Smooth' }, { value: 'spring', label: 'Spring' }, { value: 'linear', label: 'Linear' }] as const
const BACKGROUNDS = [['Lime', '#D6FF4B'], ['Lilac', '#C9B6FF'], ['Pink', '#FFB3D1'], ['Cream', '#F6F1E7']]

/** Three of the editor's own settings, working. */
export function TuneDemo() {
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
        <span>Duration</span>
        <Slider label="Duration" value={duration} min={0.8} max={4} step={0.1} format={value => `${value.toFixed(1)}s`} onChange={setDuration} />
        <span>Easing</span>
        <Segmented label="Easing" options={EASINGS} value={easing as (typeof EASINGS)[number]['value']} onChange={setEasing} />
        <span>Background</span>
        <div className={styles.swatches}>
          {BACKGROUNDS.map(([name, colour]) => (
            <button key={colour} type="button" aria-label={name} aria-pressed={colour === background} style={{ background: colour }} onClick={() => setBackground(colour)} />
          ))}
        </div>
      </div>
    </div>
  )
}
