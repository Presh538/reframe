'use client'

import { ArrowUpIcon, UploadSimpleIcon } from '@phosphor-icons/react/ssr'
import { useRouter } from 'next/navigation'
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { MobileGateActions } from '@/components/ui/MobileGateActions'
import { useToast } from '@/components/ui/Toast'
import { trackHomeAction, trackLibraryItemSelected } from '@/lib/analytics'
import { AI_PROMPT_LIMIT } from '@/lib/custom-animation/limits'
import { EDITOR_PATH } from '@/lib/routes'
import { clearEditor, loadSample, warmEditor } from '@/lib/start/open'
import { getSample, sampleLook, sampleMarkup, type Sample } from '@/lib/start/samples'
import { passFileToEditor } from '@/lib/store/incoming-file'
import { validateSvgFile } from '@/lib/svg/sanitize'
import { SiteNav } from './SiteNav'
import styles from './StartPage.module.css'

/** Fanned out along the foot of the first screen, the middle one highest. */
const TILES = ['loader', 'jelly', 'player', 'sunrise', 'payment', 'planet', 'bloom', 'poster', 'toggle']
  .map(getSample).map((sample, index, all) => ({ sample, html: { __html: sampleMarkup(sample) }, place: index - (all.length - 1) / 2 }))

/** The homepage's first screen. The sections below come in as children, so they stay server-rendered. */
export function StartPage({ children }: { children: ReactNode }) {
  const router = useRouter()
  const { toast } = useToast()
  const [prompt, setPrompt] = useState('')
  const [dropping, setDropping] = useState(false)
  const dragDepth = useRef(0)
  const fileRef = useRef<HTMLInputElement>(null)

  const chooseFile = () => fileRef.current?.click()

  const startWith = (file: File | undefined, how: 'upload' | 'drop') => {
    if (!file) return
    const check = validateSvgFile(file)
    if (!check.ok) { toast(check.error!, 'error'); return }
    trackHomeAction({ action: `hero:${how}${prompt.trim() ? '_with_prompt' : ''}` })
    clearEditor()
    passFileToEditor(file, prompt.trim())
    router.push(EDITOR_PATH)
  }

  const openSample = (sample: Sample) => {
    loadSample(sample, sampleLook(sample))
    trackLibraryItemSelected({ itemId: sample.id, itemName: sample.name, category: 'sample', source: 'start' })
    router.push(EDITOR_PATH)
  }

  return (
    <div
      className={styles.page}
      onDragOver={event => event.preventDefault()}
      onDragEnter={event => { event.preventDefault(); if (++dragDepth.current === 1) setDropping(true) }}
      onDragLeave={event => { event.preventDefault(); if (--dragDepth.current === 0) setDropping(false) }}
      onDrop={event => {
        event.preventDefault()
        dragDepth.current = 0
        setDropping(false)
        startWith(event.dataTransfer.files[0], 'drop')
      }}
    >
      <SiteNav home />
      <div className={styles.first}>
      <main className={styles.main}>
        <div className={styles.hero} data-hero>
          <h1 className={styles.title}>Animate any SVG with a sentence</h1>
          <p className={styles.lead}>Reframe is a free AI SVG animator. Say how it should move, then export a GIF, WebM, Lottie or animated SVG.</p>

          <form className={styles.edge} onSubmit={event => { event.preventDefault(); chooseFile() }}>
            <div className={styles.box}>
              <textarea
                className={styles.input}
                aria-label="Describe how your SVG should move"
                placeholder="Describe the motion, for example: draw the logo, then fill it with colour"
                value={prompt}
                onFocus={warmEditor}
                maxLength={AI_PROMPT_LIMIT}
                onChange={event => setPrompt(event.target.value)}
                onKeyDown={event => {
                  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
                  event.preventDefault()
                  chooseFile()
                }}
              />
              <div className={styles.actions}>
                <span className={styles.hint}>{prompt.trim() ? 'Next, choose the SVG to animate' : 'Or drop an SVG anywhere'}</span>
                <Button type="submit" variant="primary" size="lg">
                  {prompt.trim() ? <ArrowUpIcon size={16} weight="bold" aria-hidden="true" /> : <UploadSimpleIcon size={16} aria-hidden="true" />}
                  {prompt.trim() ? 'Choose SVG and animate' : 'Upload an SVG'}
                </Button>
              </div>
            </div>
          </form>
          <p className={styles.note}>No account needed to try it. Or open one of these.</p>

          <div className={styles.phone}>
            <p>The editor needs a computer.</p>
            <MobileGateActions />
          </div>
        </div>

        <ul className={styles.gallery} aria-label="Sample animations">
          {TILES.map(({ sample, html, place }) => (
            <li key={sample.id} className={styles.item} style={{ '--place': place, '--drop': place * place } as CSSProperties}>
              <button type="button" className={styles.tile} style={{ '--tile': sample.background } as CSSProperties} aria-label={`Open the ${sample.name.toLowerCase()} animation in the editor`} onPointerEnter={warmEditor} onClick={() => openSample(sample)}>
                <span className={styles.art} aria-hidden="true" dangerouslySetInnerHTML={html} />
                <span className={styles.open} aria-hidden="true">Open</span>
              </button>
            </li>
          ))}
        </ul>
      </main>
      </div>
      {children}

      <input
        ref={fileRef}
        type="file"
        accept=".svg,image/svg+xml"
        hidden
        onChange={event => { startWith(event.target.files?.[0], 'upload'); event.target.value = '' }}
      />
      {dropping && <div className={styles.drop}>Drop to open in the editor</div>}
    </div>
  )
}
