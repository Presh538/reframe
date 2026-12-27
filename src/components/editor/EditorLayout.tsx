'use client'

import { ExportIcon, FilmStripIcon, QuestionIcon, SlidersHorizontalIcon, XIcon } from '@phosphor-icons/react/ssr'
import { Button } from '@/components/ui/Button'
import { useState, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import dynamic from 'next/dynamic'
import { SCULPT_3D } from '@/lib/features'
import { AnimatePresence } from 'motion/react'
import { motion } from 'motion/react'
import { hasIncomingFile } from '@/lib/store/incoming-file'
import { useEditorStore, selectSvgReady, selectCanPlay, undoEditor, redoEditor } from '@/lib/store/editor'
import { LibraryBrowser } from './LibraryBrowser'
import { KeyboardShortcutsOverlay } from '@/components/ui/KeyboardShortcutsOverlay'
import { MotionPanel } from './MotionPanel'
import { PresetsPanel } from './PresetsPanel'
import { PhoneTabs, type Sheet } from './PhoneTabs'
import styles from './EditorLayout.module.css'
import { usePhone, useShort, useVisibleFrame } from '@/lib/viewport'
import { AIPromptBar } from './AIPromptBar'
import { useAiStore } from '@/lib/store/ai'
import { useAppTheme, type AppTheme } from '@/lib/theme'
import { useToast } from '@/components/ui/Toast'
import { IS_IT_FREE } from '@/lib/seo/offer-copy'
import { beginFile } from '@/lib/store/latest-file'
import { clearDraft, restoreDraft, saveDraft } from '@/lib/store/draft'
import {
  adoptDraftProject, closeProject, EXAMPLE_FILE_NAME, openProject, startAutosave, useProjectSession,
} from '@/lib/projects/session'
import { recolorSource } from '@/lib/svg/artwork'
import { artworkTone } from '@/lib/svg/tone'
import { ProjectSync } from '@/components/projects/ProjectSync'
import { OpeningProject } from '@/components/projects/OpeningProject'
import { sanitizeSvgClient, normalizeSvgElement, extractLayerInfo } from '@/lib/svg/sanitize'
import { EditorAnalytics } from '@/components/EditorAnalytics'
import modalBackdropStyles from './ModalBackdrop.module.css'
import modalSurfaceStyles from './ModalSurface.module.css'

export type AppMode = 'animate' | '3d'

const PreviewStage = dynamic(() => import('./PreviewStage').then(m => ({ default: m.PreviewStage })), { ssr: false })
const TopBar       = dynamic(() => import('./TopBar').then(m => ({ default: m.TopBar })),             { ssr: false })
const ThreeDMode        = dynamic(() => import('../threed/ThreeDMode').then(m => ({ default: m.ThreeDMode })),               { ssr: false })

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4]

/** Below this there is only room for one panel beside the artwork. */
const BOTH_PANELS = '(min-width: 1024px)'

export function EditorLayout() {
  const [appMode,        setAppMode]        = useState<AppMode>('animate')
  const [isLibraryOpen,  setIsLibraryOpen]  = useState(false)
  const [showShortcuts,  setShowShortcuts]  = useState(false)
  const [showInfo,       setShowInfo]       = useState(false)
  const [presetsOpen,    setPresetsOpen]    = useState(true)
  const [motionOpen,     setMotionOpen]     = useState(true)
  /** On a phone, the panel that is open over the lower half. */
  const [sheet,          setSheet]          = useState<Sheet | null>(null)
  const phone = usePhone()
  const short = useShort()
  const frameRef = useRef<HTMLDivElement>(null)
  const keyboard = useVisibleFrame(frameRef)
  const theme = useAppTheme()
  /** The one background this artwork shows up on, when only one would do. */
  const [needed,         setNeeded]         = useState<AppTheme | null>(null)

  // 3D Bridge states
  const [export3dFn,       setExport3dFn]       = useState<(() => void) | null>(null)
  const [exportWebM3dFn,   setExportWebM3dFn]   = useState<(() => void) | null>(null)
  const [copyEmbed3dFn,    setCopyEmbed3dFn]    = useState<(() => void) | null>(null)
  const [changeFile3dFn,   setChangeFile3dFn]   = useState<(() => void) | null>(null)
  const [canExport3d,      setCanExport3d]      = useState(false)
  const [asset3dFileName,  setAsset3dFileName]  = useState<string | undefined>()
  const [asset3dKind,      setAsset3dKind]      = useState<'svg' | 'image' | undefined>()

  const svgReady         = useEditorStore(selectSvgReady)
  const updateParam      = useEditorStore(s => s.updateParam)
  const params           = useEditorStore(s => s.params)
  const restartAnimation = useEditorStore(s => s.restartAnimation)
  const resetView        = useEditorStore(s => s.resetView)
  const setSvgSource     = useEditorStore(s => s.setSvgSource)
  const setActivePreset  = useEditorStore(s => s.setActivePreset)
  const { toast }        = useToast()

  useEffect(() => {
    if (svgReady) setIsLibraryOpen(false)
  }, [svgReady])

  // Signing in with Google and paying on Polar both leave the page. Keep the
  // artwork for the way back. pagehide covers every way out, including those.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('project')
    // Coming back from the home screen, the editor still holds its artwork.
    const current = useEditorStore.getState().svgSource ? useProjectSession.getState().projectId : null
    if (!wanted || wanted !== current) {
      if (wanted) closeProject()
      const draft = restoreDraft(wanted)
      if (draft) adoptDraftProject(draft.project, draft.owner)
      else if (wanted) void openProject(wanted)
    }
    const stopAutosave = startAutosave()
    window.addEventListener('pagehide', saveDraft)
    return () => {
      stopAutosave()
      window.removeEventListener('pagehide', saveDraft)
      // Signing in from the projects page leaves the site without coming back here first.
      saveDraft()
    }
  }, [])
  const opening = useProjectSession(s => s.opening)
  /** A file picked on another screen is on its way, so there is no need to ask for one. */
  const [arriving, setArriving] = useState(hasIncomingFile)

  // On a narrow window, opening one panel folds the other.
  useEffect(() => {
    const wide = window.matchMedia(BOTH_PANELS)
    const fit = () => { if (!wide.matches) setMotionOpen(false) }
    fit()
    wide.addEventListener('change', fit)
    return () => wide.removeEventListener('change', fit)
  }, [])
  const togglePresets = () => {
    if (!presetsOpen && !window.matchMedia(BOTH_PANELS).matches) setMotionOpen(false)
    setPresetsOpen(!presetsOpen)
  }
  const toggleMotion = () => {
    if (!motionOpen && !window.matchMedia(BOTH_PANELS).matches) setPresetsOpen(false)
    setMotionOpen(!motionOpen)
  }

  // A chosen part is for the prompt, which an open sheet would hide.
  const choosing = useAiStore(s => s.parts.length > 0)
  useEffect(() => { if (choosing) setSheet(null) }, [choosing])

  // White artwork sits on a dark board and black artwork on a light one, whichever
  // theme the panels are in. Anything else follows the theme.
  const artworkId = useEditorStore(s => s.artworkId)
  const artworkColors = useEditorStore(s => s.artwork.colors)
  useEffect(() => {
    const source = useEditorStore.getState().svgSource
    if (!source) { setNeeded(null); return }
    let current = true
    // Wait for the colour picker to rest.
    const timer = setTimeout(() => {
      void artworkTone(recolorSource(source, artworkColors)).then(tone => {
        if (current) setNeeded(tone === 'mixed' ? null : tone === 'dark' ? 'light' : 'dark')
      })
    }, Object.keys(artworkColors).length ? 200 : 0)
    return () => { current = false; clearTimeout(timer) }
  }, [artworkId, artworkColors])

  // ── Try an example — loads Logo White.svg from /public ─────────
  const handleTryExample = useCallback(async () => {
    const isLatest = beginFile()
    try {
      const raw = await fetch('/example-logo.svg').then(r => r.text())
      const sanitized = await sanitizeSvgClient(raw)

      // Try server validation first (same path as PreviewStage)
      try {
        const res = await fetch('/api/validate-svg', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ svg: sanitized }),
        })
        if (res.ok) {
          const data = await res.json()
          if (!isLatest()) return
          setSvgSource(data.sanitized, EXAMPLE_FILE_NAME, data.layers)
          setActivePreset(null)
          return
        }
      } catch { /* fall through to client-side path */ }
      if (!isLatest()) return

      // Client-side fallback
      const doc = new DOMParser().parseFromString(sanitized, 'image/svg+xml')
      const svgEl = doc.querySelector('svg') as SVGSVGElement | null
      if (svgEl) {
        normalizeSvgElement(svgEl)
        setSvgSource(sanitized, EXAMPLE_FILE_NAME, extractLayerInfo(svgEl))
        setActivePreset(null)
      }
    } catch (err) {
      console.error('[handleTryExample]', err)
      toast('Could not load example', 'error')
    }
  }, [setSvgSource, setActivePreset, toast])

  // ── Global keyboard shortcuts ──────────────────────────────────
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const inInput = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement
      if (inInput) return

      if (e.key === '?') { e.preventDefault(); setShowShortcuts(s => !s); return }
      if (e.key === 'Escape') { setShowShortcuts(false); setShowInfo(false); useAiStore.getState().choose(null); return }

      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undoEditor(); return }
      if ((e.metaKey || e.ctrlKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); redoEditor(); return }

      // Everything below is a bare-key shortcut. Without this guard Cmd+2
      // (switching browser tabs) also flipped the editor into 3D mode.
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (SCULPT_3D && e.key === '1') { setAppMode('animate'); return }
      if (SCULPT_3D && e.key === '2') { setAppMode('3d');      return }

      if (appMode !== 'animate') return

      // Space and H used to live in BottomBar, which is no longer rendered, so
      // both stopped working while the shortcuts overlay still listed them.
      if (e.code === 'Space') {
        // A focused button already activates on Space; toggling playback too
        // would fire two actions from one key press.
        if (e.repeat || (e.target instanceof Element && e.target.closest('button, [role="button"], a, select'))) return
        const editor = useEditorStore.getState()
        if (!selectCanPlay(editor)) return   // inert until there is something to play
        e.preventDefault()                    // no page scroll
        editor.setPlaying(!editor.isPlaying)
        return
      }
      if (e.key === 'h' || e.key === 'H') {
        const editor = useEditorStore.getState()
        editor.setPanMode(!editor.isPanMode)
        return
      }

      if (e.key === 'r' || e.key === 'R') { restartAnimation(); return }
      if (e.key === '0') { resetView(); return }

      // The next step from wherever the speed is: the slider can leave it in between.
      if (e.key === '[' || e.key === ']') {
        e.preventDefault()
        const next = e.key === ']' ? SPEEDS.find(s => s > params.speed) : SPEEDS.findLast(s => s < params.speed)
        if (next) updateParam('speed', next)
        return
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [appMode, params.speed, updateParam, restartAnimation, resetView])

  const handleExportReady      = useCallback((fn: () => void) => setExport3dFn(() => fn),      [])
  const handleExportWebMReady  = useCallback((fn: () => void) => setExportWebM3dFn(() => fn),  [])
  const handleCopyEmbedReady   = useCallback((fn: () => void) => setCopyEmbed3dFn(() => fn),   [])
  const handleAssetChange      = useCallback((hasAsset: boolean, name?: string, kind?: 'svg' | 'image') => {
    setCanExport3d(hasAsset); setAsset3dFileName(name); setAsset3dKind(kind)
  }, [])
  const handleRequestFileInput = useCallback((fn: () => void) => setChangeFile3dFn(() => fn),  [])

  const showMotion = appMode === 'animate' && !!svgReady

  return (
    // translate="no" guards against browser extensions (esp. Google Translate)
    // mutating React-managed text nodes, which triggers "insertBefore … not a
    // child of this node" reconciliation crashes. Scoped to the editor only so
    // the SEO landing pages stay translatable.
    <div
      ref={frameRef}
      className={`canvas-bg ${styles.layout}`}
      data-phone={phone || undefined}
      data-sheet={(phone && sheet) || undefined}
      data-keyboard={keyboard || undefined}
      data-presets={presetsOpen && !phone ? 'open' : 'closed'}
      data-motion={!showMotion || phone ? 'none' : motionOpen ? 'open' : 'closed'}
      data-artboard={needed ?? theme}
      translate="no"
    >

      {/* Full-canvas preview (Animate mode) */}
      {/* Default (sync) AnimatePresence, NOT mode="popLayout": this is a single
          absolute-positioned element that just cross-fades. popLayout relocates
          the exiting node in the DOM, which races with PreviewStage's manual DOM
          mutations and can throw insertBefore reconciliation errors. */}
      <AnimatePresence>
        {appMode === 'animate' && (
          <motion.div
            key="animate-stage"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-0"
          >
            <PreviewStage onArrival={() => setArriving(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3D viewer */}
      <AnimatePresence>
        {appMode === '3d' && (
          <ThreeDMode
            onExportReady={handleExportReady}
            onExportWebMReady={handleExportWebMReady}
            onCopyEmbedReady={handleCopyEmbedReady}
            onAssetChange={handleAssetChange}
            onRequestFileInput={handleRequestFileInput}
          />
        )}
      </AnimatePresence>

      {/* TopBar */}
      <TopBar
        appMode={appMode}
        onExport3D={export3dFn ?? undefined}
        onExportWebM3D={exportWebM3dFn ?? undefined}
        onCopyEmbed3D={copyEmbed3dFn ?? undefined}
        canExport3D={canExport3d}
        asset3dFileName={asset3dFileName}
        asset3dKind={asset3dKind}
        onChangeFile3D={changeFile3dFn ?? undefined}
        onBrowseLibrary={() => setIsLibraryOpen(true)}
        isLibraryOpen={isLibraryOpen}
      />

      {phone ? appMode === 'animate' && (
        <>
          <AnimatePresence mode="wait" initial={false}>
            {sheet === 'presets' && <PresetsPanel key="presets" sheet open onToggle={() => setSheet(null)} />}
            {showMotion && (sheet === 'motion' || sheet === 'artwork') && (
              <MotionPanel key="settings" sheet={sheet} open onToggle={() => setSheet(null)} />
            )}
          </AnimatePresence>
          <PhoneTabs value={sheet} disabled={!svgReady} onChange={setSheet} />
        </>
      ) : (
        <>
          {appMode === 'animate' && <PresetsPanel open={presetsOpen} onToggle={togglePresets} />}
          <AnimatePresence>
            {showMotion && <MotionPanel key="motion" open={motionOpen} onToggle={toggleMotion} />}
          </AnimatePresence>
        </>
      )}

      {/* Library overlay */}
      <AnimatePresence>
        {isLibraryOpen && (
          <LibraryBrowser
            key="library"
            isModal={!!svgReady}
            onClose={svgReady ? () => setIsLibraryOpen(false) : undefined}
            onUpload={() => {
              document.querySelector<HTMLInputElement>('input[type="file"][accept*="svg"]')?.click()
            }}
          />
        )}
      </AnimatePresence>

      {/* AI prompt bar */}
      <div className={styles.prompt}>
        <AnimatePresence>
          {appMode === 'animate' && !opening && (
            <AIPromptBar />
          )}
        </AnimatePresence>
      </div>

      {/* Empty-state modal overlay */}
      <AnimatePresence>
        {appMode === 'animate' && !svgReady && !arriving && !isLibraryOpen && !opening && (
          <EmptyStateModal
            key="empty-modal"
            compact={phone || short}
            onBrowseLibrary={() => setIsLibraryOpen(true)}
            onTryExample={handleTryExample}
            onUpload={() => {
              document.querySelector<HTMLInputElement>('input[type="file"][accept*="svg"]')?.click()
            }}
          />
        )}
      </AnimatePresence>

      {opening && (
        <OpeningProject
          error={opening.error}
          onRetry={() => void openProject(opening.id)}
          onStartNew={() => { clearDraft(); closeProject() }}
        />
      )}
      <ProjectSync />

      <InfoButton onClick={() => setShowInfo(true)} />

      <AnimatePresence>
        {showInfo && <InfoModal key="info-modal" onClose={() => setShowInfo(false)} />}
      </AnimatePresence>

      <KeyboardShortcutsOverlay open={showShortcuts} onClose={() => setShowShortcuts(false)} />

      {/* Headless analytics observer — no UI, fires PostHog events on store changes */}
      <EditorAnalytics />
    </div>
  )
}

function InfoButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="raised" size="fab" aria-label="About Reframe" onClick={onClick} className={styles.help} style={{ zIndex: 20 }}>
      <QuestionIcon size={18} aria-hidden="true" />
    </Button>
  )
}

function InfoModal({ onClose }: { onClose: () => void }) {
  return (
    <motion.div
      className={`absolute inset-0 select-none ${modalBackdropStyles.backdrop}`}
      style={{
        zIndex: 80,
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      <motion.article
        className={modalSurfaceStyles.surface}
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        style={{
          position: 'absolute',
          right: 'var(--gap)',
          bottom: 'calc(var(--bar-h) + var(--gap) * 3 + 36px)',
          width: 400,
          maxHeight: 'calc(100dvh - var(--bar-h) - var(--gap) * 4 - 36px)',
          maxWidth: 'calc(100vw - 16px)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Scrollable body */}
        <div
          className="scrollbar-thin"
          style={{
            overflowY: 'auto',
            padding: 16,
            fontFamily: 'var(--font-geist-sans), sans-serif',
            color: 'var(--ui-text-soft)',
            fontSize: 12,
            lineHeight: '18px',
            fontWeight: 400,
          }}
        >
          {/* About */}
          <p style={{ margin: 0 }}>
            Reframe is a free browser tool for animating SVGs — built by{' '}
            <a
              href="https://www.prefolio.work/"
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--accent)', textDecoration: 'underline', textUnderlineOffset: 2 }}
            >
              Precious Ogar
            </a>
            . Upload any SVG, describe the motion in plain English or pick a preset,
            then export to animated SVG, GIF, WebM, or Lottie JSON — no code, no installs, no learning curve.
          </p>

          {/* Divider */}
          <div style={{ margin: '18px 0', borderTop: '0.5px solid var(--ui-line)' }} />

          {/* How it works */}
          <p style={{ margin: '0 0 10px', fontSize: 11, fontWeight: 600, letterSpacing: 0.08, textTransform: 'uppercase', color: 'var(--ui-text-soft)' }}>
            How it works
          </p>
          <ol style={{ margin: 0, padding: '0 0 0 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              ['Upload your SVG', 'Drag and drop any SVG — or start with an example.'],
              ['Animate with AI or a preset', 'Type how you want it to move, or pick a one-click preset.'],
              ['Fine-tune speed and easing', 'Adjust timing until it feels right.'],
              ['Export or share', 'Download as GIF, WebM, CSS, or Lottie — or copy a share link.'],
            ].map(([title, desc]) => (
              <li key={title} style={{ paddingLeft: 4 }}>
                <span style={{ color: 'var(--ui-text)', fontWeight: 500 }}>{title}</span>
                <span style={{ color: 'var(--ui-text-soft)' }}> — {desc}</span>
              </li>
            ))}
          </ol>

          {/* Divider */}
          <div style={{ margin: '18px 0', borderTop: '0.5px solid var(--ui-line)' }} />

          {/* FAQ */}
          <p style={{ margin: '0 0 10px', fontSize: 11, fontWeight: 600, letterSpacing: 0.08, textTransform: 'uppercase', color: 'var(--ui-text-soft)' }}>
            Common questions
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[
              ['Can I animate SVGs with AI?', 'Yes. Type how you want it to move and Reframe\'s AI picks and applies the right animation — no timeline needed.'],
              ['Is it free?', IS_IT_FREE],
              ['What formats can I export?', 'Animated SVG, GIF (with transparent background option), WebM, and Lottie JSON — with adjustable quality and frame rate.'],
              ['Do I need After Effects or code?', 'No. Everything runs in the browser. Upload, animate, export — done.'],
            ].map(([q, a]) => (
              <div key={q}>
                <p style={{ margin: '0 0 2px', color: 'var(--ui-text)', fontWeight: 500 }}>{q}</p>
                <p style={{ margin: 0 }}>{a}</p>
              </div>
            ))}
          </div>
        </div>
      </motion.article>

      {/* Takes the help button's place, so the same spot opens and closes it. */}
      <Button variant="raised" size="fab" aria-label="Close about Reframe" onClick={onClose} className={styles.help}>
        <XIcon size={18} aria-hidden="true" />
      </Button>
    </motion.div>
  )
}

// The start card is laid out at its Figma size. On short or narrow windows it
// is scaled down as a whole, so the whole card, including the upload button in
// its bottom corner, is visible without scrolling.
const START_CARD_W = 554
const START_CARD_H = 602
const START_CARD_SCALE = 0.86 // in step with the app's compact controls
const START_CARD_MARGIN = 16 // minimum space kept around the card

function fitStartCard(w: number, h: number) {
  const scale = Math.min(
    START_CARD_SCALE,
    (w - START_CARD_MARGIN * 2) / START_CARD_W,
    (h - START_CARD_MARGIN * 2) / START_CARD_H,
  )
  const cardH = START_CARD_H * scale
  const top = Math.max(START_CARD_MARGIN, (h - cardH) / 2)
  return { scale: Math.max(scale, 0.3), top }
}

function EmptyStateModal({ compact, onBrowseLibrary, onTryExample, onUpload }: { compact: boolean; onBrowseLibrary: () => void; onTryExample: () => void; onUpload: () => void }) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ scale: START_CARD_SCALE, top: START_CARD_MARGIN })

  // Measured before paint, so a short window never shows the full-size card first.
  useLayoutEffect(() => {
    const el = backdropRef.current
    if (!el) return
    const update = () => {
      const next = fitStartCard(el.clientWidth, el.clientHeight)
      setFit(prev => (prev.scale === next.scale && prev.top === next.top ? prev : next))
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Scaled down to a phone, the card's text would be too small to read.
  if (compact) {
    return (
      <motion.div
        className={`${styles.start} ${modalBackdropStyles.backdrop}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
      >
        <div className={`${modalSurfaceStyles.surface} ${styles.startCard}`}>
          <StartImage />
          <h2>Turn static SVGs into motion in seconds</h2>
          <p>Upload any SVG, choose a preset, and export a polished animation, without learning animation software.</p>
          <Button size="lg" variant="primary" onClick={onUpload}>Upload an SVG</Button>
          <Button size="lg" onClick={onTryExample}>Try an example</Button>
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div
      ref={backdropRef}
      className={`absolute inset-0 flex items-start justify-center select-none overflow-hidden ${modalBackdropStyles.backdrop}`}
      style={{
        zIndex: 35,
        paddingTop: fit.top,
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      {/* Takes the card's scaled size in layout; the card inside is scaled to match. */}
      <div style={{ width: START_CARD_W * fit.scale, height: START_CARD_H * fit.scale, flexShrink: 0 }}>
      <div style={{ width: START_CARD_W, height: START_CARD_H, transform: `scale(${fit.scale})`, transformOrigin: 'top left' }}>
      <motion.div
        className={modalSurfaceStyles.surface}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8, scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        style={{
          position: 'relative',
          width: START_CARD_W,
          height: START_CARD_H,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 7.5,
            top: 7.5,
            width: 538,
            height: 344,
            borderRadius: 12,
            overflow: 'hidden',
          }}
        >
          <StartImage />
        </div>

        <div style={{ position: 'absolute', left: 16, top: 368, width: 435 }}>
          <h2 style={{
            margin: 0,
            fontFamily: 'var(--font-geist-sans), sans-serif',
            fontSize: 22,
            lineHeight: '29px',
            fontWeight: 600,
            letterSpacing: 0.2,
            color: 'var(--ui-text)',
          }}>
            Turn static SVGs into motion in seconds
          </h2>
          <p style={{
            margin: '4px 0 0',
            fontFamily: 'var(--font-geist-sans), sans-serif',
            fontSize: 14,
            lineHeight: '18px',
            fontWeight: 400,
            letterSpacing: 0.028,
            color: 'var(--ui-text-soft)',
          }}>
            Upload any SVG, choose a preset, and export a polished animation, without learning animation software.
          </p>
        </div>

        <div style={{ position: 'absolute', left: 16, top: 453, display: 'grid', gap: 8 }}>
          <FeatureLine strong="Instant motion:" text="Turn static design into something worth looking at" icon="keyframes" />
          <FeatureLine strong="Thoughtfully crafted:" text="Great motion without tweaking a hundred settings" icon="align" />
          <FeatureLine strong="Ready to share:" text="From upload to export in minutes" icon="spark" />
        </div>

        <div style={{ position: 'absolute', right: 16, bottom: 16, left: 16, display: 'flex', justifyContent: 'space-between' }}>
          <Button size="lg" onClick={onTryExample}>Try an example</Button>
          <Button size="lg" variant="primary" onClick={onUpload}>Upload an SVG</Button>
        </div>
      </motion.div>
      </div>
      </div>
    </motion.div>
  )
}

/** The largest paint on a first visit: a 2x AVIF (87 KB), with a WebP for browsers without it. */
function StartImage() {
  return (
    <picture>
      <source srcSet="/figma-icons/start-modal-preview.avif" type="image/avif" />
      <img
        src="/figma-icons/start-modal-preview.webp"
        alt=""
        width={538}
        height={344}
        fetchPriority="high"
        decoding="async"
        style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover' }}
      />
    </picture>
  )
}

function FeatureLine({ strong, text, icon }: { strong: string; text: string; icon: 'keyframes' | 'align' | 'spark' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 18 }}>
      <FeatureIcon type={icon} />
      <p style={{ margin: 0, fontFamily: 'var(--font-geist-sans), sans-serif', fontSize: 14, lineHeight: '18px', letterSpacing: 0.028, color: 'var(--ui-text-soft)', whiteSpace: 'nowrap' }}>
        <span style={{ color: 'var(--ui-text)', fontWeight: 500 }}>{strong}</span>{' '}
        {text}
      </p>
    </div>
  )
}

function FeatureIcon({ type }: { type: 'keyframes' | 'align' | 'spark' }) {
  const Glyph = { keyframes: FilmStripIcon, align: SlidersHorizontalIcon, spark: ExportIcon }[type]
  return <Glyph size={18} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--ui-text-soft)' }} />
}
