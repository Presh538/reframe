'use client'

import { ArrowUpIcon, UploadSimpleIcon } from '@phosphor-icons/react/ssr'
import { useRouter } from 'next/navigation'
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'
import { trackHomeAction, trackLibraryItemSelected } from '@/lib/analytics'
import { AI_PROMPT_LIMIT } from '@/lib/custom-animation/limits'
import type { SiteCopy } from '@/content/en'
import { editorPath, fill, type Locale } from '@/lib/i18n'
import { clearEditor, loadSample, warmEditor } from '@/lib/start/open'
import { getSample, sampleLook, sampleMarkup, type Sample } from '@/lib/start/samples'
import { passFileToEditor } from '@/lib/store/incoming-file'
import { validateSvgFile } from '@/lib/svg/sanitize'
import { SiteNav, type NavCopy } from './SiteNav'
import styles from './StartPage.module.css'

/** Fanned out along the foot of the first screen, the middle one highest. */
const TILES = ['loader', 'jelly', 'player', 'sunrise', 'payment', 'planet', 'bloom', 'poster', 'toggle']
  .map(getSample).map((sample, index, all) => ({ sample, html: { __html: sampleMarkup(sample) }, place: index - (all.length - 1) / 2 }))

/** The homepage's first screen. The sections below come in as children, so they stay server-rendered. */
export function StartPage({ locale, copy, samples, nav, children }: { locale: Locale; copy: SiteCopy['start']; samples: SiteCopy['samples']; nav: NavCopy; children: ReactNode }) {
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
    if (!check.ok) { toast(check.tooLarge ? copy.tooLarge : copy.notSvg, 'error'); return }
    trackHomeAction({ action: `hero:${how}${prompt.trim() ? '_with_prompt' : ''}` })
    clearEditor()
    void passFileToEditor(file, prompt.trim()).then(() => router.push(editorPath(locale)))
  }

  const openSample = (sample: Sample) => {
    loadSample(sample, sampleLook(sample))
    trackLibraryItemSelected({ itemId: sample.id, itemName: sample.name, category: 'sample', source: 'start' })
    router.push(editorPath(locale))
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
      <SiteNav home locale={locale} copy={nav} />
      <div className={styles.first}>
      <main className={styles.main}>
        <div className={styles.hero} data-hero>
          <h1 className={styles.title}>{copy.title}</h1>
          <p className={styles.lead}>{copy.lead}</p>

          <form className={styles.edge} onSubmit={event => { event.preventDefault(); chooseFile() }}>
            <div className={styles.box}>
              <textarea
                className={styles.input}
                aria-label={copy.promptLabel}
                placeholder={copy.placeholder}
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
                <span className={styles.hint} data-drop={!prompt.trim() || undefined}>{prompt.trim() ? copy.next : copy.drop}</span>
                <Button type="submit" variant="primary" size="lg">
                  {prompt.trim() ? <ArrowUpIcon size={16} weight="bold" aria-hidden="true" /> : <UploadSimpleIcon size={16} aria-hidden="true" />}
                  {prompt.trim() ? copy.choose : copy.upload}
                </Button>
              </div>
            </div>
          </form>
          <p className={styles.note}>{copy.note}</p>
        </div>

        <ul className={styles.gallery} aria-label={copy.samples}>
          {TILES.map(({ sample, html, place }) => (
            <li key={sample.id} className={styles.item} style={{ '--place': place, '--drop': place * place } as CSSProperties}>
              <button type="button" className={styles.tile} style={{ '--tile': sample.background } as CSSProperties} aria-label={fill(copy.openSample, { name: locale === 'en' ? sample.name.toLowerCase() : samples[sample.id as keyof typeof samples] })} onPointerEnter={warmEditor} onClick={() => openSample(sample)}>
                <span className={styles.art} aria-hidden="true" dangerouslySetInnerHTML={html} />
                <span className={styles.open} aria-hidden="true">{copy.open}</span>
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
      {dropping && <div className={styles.drop}>{copy.dropping}</div>}
    </div>
  )
}
