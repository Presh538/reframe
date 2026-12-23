'use client'

import { useState, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import dynamic from 'next/dynamic'
import { SCULPT_3D } from '@/lib/features'
import { AnimatePresence } from 'motion/react'
import { motion } from 'motion/react'
import { useEditorStore, selectSvgReady, selectCanPlay, undoEditor, redoEditor } from '@/lib/store/editor'
import { LibraryBrowser } from './LibraryBrowser'
import { KeyboardShortcutsOverlay } from '@/components/ui/KeyboardShortcutsOverlay'
import { ControlsSidebar } from './ControlsSidebar'
import { AIPromptBar } from './AIPromptBar'
import { useToast } from '@/components/ui/Toast'
import { IS_IT_FREE } from '@/lib/seo/offer-copy'
import { restoreDraft, saveDraft } from '@/lib/store/draft'
import { sanitizeSvgClient, normalizeSvgElement, extractLayerInfo } from '@/lib/svg/sanitize'
import { EditorAnalytics } from '@/components/EditorAnalytics'
import type { CanvasTheme } from './CanvasThemeToggle'
import modalBackdropStyles from './ModalBackdrop.module.css'
import modalSurfaceStyles from './ModalSurface.module.css'

export type AppMode = 'animate' | '3d'

const PreviewStage = dynamic(() => import('./PreviewStage').then(m => ({ default: m.PreviewStage })), { ssr: false })
const TopBar       = dynamic(() => import('./TopBar').then(m => ({ default: m.TopBar })),             { ssr: false })
const ThreeDMode        = dynamic(() => import('../threed/ThreeDMode').then(m => ({ default: m.ThreeDMode })),               { ssr: false })
const ThreeDPresetPanel = dynamic(() => import('../threed/ThreeDPresetPanel').then(m => ({ default: m.ThreeDPresetPanel })), { ssr: false })
const ThreeDEasingPanel = dynamic(() => import('../threed/ThreeDEasingPanel').then(m => ({ default: m.ThreeDEasingPanel })), { ssr: false })

type ActivePanel = 'presets' | 'smoothing' | null

export function EditorLayout() {
  const [activePanel,    setActivePanel]    = useState<ActivePanel>(null)
  const [appMode,        setAppMode]        = useState<AppMode>('animate')
  const [isLibraryOpen,  setIsLibraryOpen]  = useState(false)
  const [showShortcuts,  setShowShortcuts]  = useState(false)
  const [showInfo,       setShowInfo]       = useState(false)
  const [canvasTheme,    setCanvasTheme]    = useState<CanvasTheme>('dark')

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
    restoreDraft()
    window.addEventListener('pagehide', saveDraft)
    return () => window.removeEventListener('pagehide', saveDraft)
  }, [])

  // ── Canvas background theme — session-only. Always starts dark on reload. ──
  const handleCanvasThemeChange = useCallback((theme: CanvasTheme) => {
    setCanvasTheme(theme)
  }, [])

  // ── Try an example — loads Logo White.svg from /public ─────────
  const handleTryExample = useCallback(async () => {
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
          setSvgSource(data.sanitized, 'Logo White.svg', data.layers)
          setActivePreset(null)
          return
        }
      } catch { /* fall through to client-side path */ }

      // Client-side fallback
      const doc = new DOMParser().parseFromString(sanitized, 'image/svg+xml')
      const svgEl = doc.querySelector('svg') as SVGSVGElement | null
      if (svgEl) {
        normalizeSvgElement(svgEl)
        setSvgSource(sanitized, 'Logo White.svg', extractLayerInfo(svgEl))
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
      if (e.key === 'Escape') { setShowShortcuts(false); setShowInfo(false); setActivePanel(null); return }

      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undoEditor(); return }
      if ((e.metaKey || e.ctrlKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); redoEditor(); return }

      // Everything below is a bare-key shortcut. Without this guard Cmd+2
      // (switching browser tabs) also flipped the editor into 3D mode.
      if (e.metaKey || e.ctrlKey || e.altKey) return

      if (SCULPT_3D && e.key === '1') { setAppMode('animate'); setActivePanel(null); return }
      if (SCULPT_3D && e.key === '2') { setAppMode('3d');      setActivePanel(null); return }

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

      if (e.key === '[') {
        e.preventDefault()
        const speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4]
        const idx = speeds.indexOf(params.speed)
        if (idx > 0) updateParam('speed', speeds[idx - 1])
        return
      }
      if (e.key === ']') {
        e.preventDefault()
        const speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4]
        const idx = speeds.indexOf(params.speed)
        if (idx < speeds.length - 1) updateParam('speed', speeds[idx + 1])
        return
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [appMode, params.speed, updateParam, restartAnimation, resetView])

  const togglePanel = (panel: ActivePanel) => setActivePanel(prev => prev === panel ? null : panel)
  const closePanel  = () => setActivePanel(null)

  const handleExportReady      = useCallback((fn: () => void) => setExport3dFn(() => fn),      [])
  const handleExportWebMReady  = useCallback((fn: () => void) => setExportWebM3dFn(() => fn),  [])
  const handleCopyEmbedReady   = useCallback((fn: () => void) => setCopyEmbed3dFn(() => fn),   [])
  const handleAssetChange      = useCallback((hasAsset: boolean, name?: string, kind?: 'svg' | 'image') => {
    setCanExport3d(hasAsset); setAsset3dFileName(name); setAsset3dKind(kind)
  }, [])
  const handleRequestFileInput = useCallback((fn: () => void) => setChangeFile3dFn(() => fn),  [])

  return (
    // translate="no" guards against browser extensions (esp. Google Translate)
    // mutating React-managed text nodes, which triggers "insertBefore … not a
    // child of this node" reconciliation crashes. Scoped to the editor only so
    // the SEO landing pages stay translatable.
    <div className="relative h-screen w-screen overflow-hidden canvas-bg" data-canvas-theme={canvasTheme} translate="no">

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
            <PreviewStage />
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
        canvasTheme={canvasTheme}
        onCanvasThemeChange={handleCanvasThemeChange}
      />

      {/* Controls sidebar — animate mode */}
      {appMode === 'animate' && (
        <ControlsSidebar
          onOpenPresets={() => togglePanel('presets')}
          onOpenEasing={()  => togglePanel('smoothing')}
          presetsOpen={activePanel === 'presets'}
          easingOpen={activePanel === 'smoothing'}
        />
      )}

      {/* Overlay panels (Preset/Easing pickers) */}
      <AnimatePresence>
        {appMode === '3d'      && canExport3d && activePanel === 'presets'   && <ThreeDPresetPanel key="3d-presets" onClose={closePanel} />}
        {appMode === '3d'      && canExport3d && activePanel === 'smoothing' && <ThreeDEasingPanel key="3d-easing"  onClose={closePanel} />}
      </AnimatePresence>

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

      {/* AI Prompt Bar */}
      <AnimatePresence>
        {appMode === 'animate' && (
          <AIPromptBar key="ai-bar" isLight={canvasTheme === 'light'} />
        )}
      </AnimatePresence>

      {/* Empty-state modal overlay */}
      <AnimatePresence>
        {appMode === 'animate' && !svgReady && !isLibraryOpen && (
          <EmptyStateModal
            key="empty-modal"
            onBrowseLibrary={() => setIsLibraryOpen(true)}
            onTryExample={handleTryExample}
            onUpload={() => {
              document.querySelector<HTMLInputElement>('input[type="file"][accept*="svg"]')?.click()
            }}
          />
        )}
      </AnimatePresence>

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
    <motion.button
      onClick={onClick}
      aria-label="About Reframe"
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.94 }}
      style={{
        position: 'absolute',
        right: 40,
        bottom: 40,
        zIndex: 45,
        width: 52,
        height: 52,
        borderRadius: 40,
        border: 'var(--infobtn-border)',
        background: 'var(--infobtn-bg)',
        boxShadow: 'var(--infobtn-shadow)',
        backdropFilter: 'var(--infobtn-blur)',
        WebkitBackdropFilter: 'var(--infobtn-blur)',
        cursor: 'pointer',
        display: 'grid',
        placeItems: 'center',
        transition: 'background 0.15s, border-color 0.15s, transform 0.15s',
      }}
      onMouseEnter={e => { e.currentTarget.style.background = 'var(--infobtn-hover-bg)' }}
      onMouseLeave={e => { e.currentTarget.style.background = 'var(--infobtn-bg)' }}
    >
      <img
        src="/figma-icons/question.svg"
        alt=""
        width={24}
        height={24}
        style={{ display: 'block', width: 24, height: 24, maxWidth: 'none', flexShrink: 0, filter: 'var(--pill-icon-filter)' }}
      />
    </motion.button>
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
          right: 92,
          bottom: 88,
          width: 554,
          maxHeight: 'calc(100vh - 140px)',
          maxWidth: 'calc(100vw - 124px)',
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
            padding: '20px 20px 24px',
            fontFamily: 'var(--font-geist-sans), sans-serif',
            color: '#979797',
            fontSize: 13,
            lineHeight: '19px',
            fontWeight: 400,
            letterSpacing: 0.02,
          }}
        >
          {/* About */}
          <p style={{ margin: 0, fontSize: 13, lineHeight: '19px' }}>
            Reframe is a free browser tool for animating SVGs — built by{' '}
            <a
              href="https://www.prefolio.work/"
              target="_blank"
              rel="noreferrer"
              style={{ color: '#D06523', textDecoration: 'underline', textUnderlineOffset: 2 }}
            >
              Precious Ogar
            </a>
            . Upload any SVG, describe the motion in plain English or pick a preset,
            then export to animated SVG, GIF, WebM, or Lottie JSON — no code, no installs, no learning curve.
          </p>

          {/* Divider */}
          <div style={{ margin: '18px 0', borderTop: '0.5px solid rgba(255,255,255,0.07)' }} />

          {/* How it works */}
          <p style={{ margin: '0 0 10px', fontSize: 11, fontWeight: 600, letterSpacing: 0.08, textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)' }}>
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
                <span style={{ color: 'rgba(255,255,255,0.75)', fontWeight: 500 }}>{title}</span>
                <span style={{ color: '#979797' }}> — {desc}</span>
              </li>
            ))}
          </ol>

          {/* Divider */}
          <div style={{ margin: '18px 0', borderTop: '0.5px solid rgba(255,255,255,0.07)' }} />

          {/* FAQ */}
          <p style={{ margin: '0 0 10px', fontSize: 11, fontWeight: 600, letterSpacing: 0.08, textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)' }}>
            Common questions
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[
              ['Can I animate SVGs with AI?', 'Yes. Type how you want it to move and Reframe\'s AI picks and applies the right animation — no timeline needed.'],
              ['Is it free?', IS_IT_FREE],
              ['What formats can I export?', 'Animated SVG, GIF (with transparent background option), WebM, and Lottie JSON — with adjustable quality and frame rate. CSS export is coming soon.'],
              ['Do I need After Effects or code?', 'No. Everything runs in the browser. Upload, animate, export — done.'],
            ].map(([q, a]) => (
              <div key={q}>
                <p style={{ margin: '0 0 2px', color: 'rgba(255,255,255,0.65)', fontWeight: 500, fontSize: 13 }}>{q}</p>
                <p style={{ margin: 0, fontSize: 13, lineHeight: '18px' }}>{a}</p>
              </div>
            ))}
          </div>
        </div>
      </motion.article>

      <motion.button
        onClick={onClose}
        aria-label="Close about Reframe"
        whileHover={{
          scale: 1.05,
          backgroundColor: 'rgba(255,255,255,0.09)',
          borderColor: 'rgba(255,255,255,0.12)',
        }}
        whileTap={{ scale: 0.94 }}
        style={{
          position: 'absolute',
          right: 40,
          bottom: 40,
          width: 52,
          height: 52,
          borderRadius: 40,
          border: '0.8px solid rgba(255,255,255,0.06)',
          background: 'rgba(255,255,255,0.06)',
          boxShadow: '0 2px 4px 1px rgba(0,0,0,0.65), inset 0 2px 4px rgba(57,57,57,0.45)',
          backdropFilter: 'blur(17px)',
          WebkitBackdropFilter: 'blur(17px)',
          cursor: 'pointer',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <img
          src="/figma-icons/xmark.svg"
          alt=""
          width={24}
          height={24}
          style={{ display: 'block', width: 24, height: 24, maxWidth: 'none', flexShrink: 0 }}
        />
      </motion.button>
    </motion.div>
  )
}

// The start card is laid out at its Figma size. On short or narrow windows it
// is scaled down as a whole, so the whole card, including the upload button in
// its bottom corner, is visible without scrolling.
const START_CARD_W = 554
const START_CARD_H = 602
const START_CARD_TOP = 159 // design gap above the card, when there's room
const START_CARD_MARGIN = 16 // minimum space kept around the card

function fitStartCard(w: number, h: number) {
  const scale = Math.min(
    1,
    (w - START_CARD_MARGIN * 2) / START_CARD_W,
    (h - START_CARD_MARGIN * 2) / START_CARD_H,
  )
  const cardH = START_CARD_H * scale
  // Keep the design gap when it fits; otherwise centre the card in what's left.
  const top = Math.max(START_CARD_MARGIN, Math.min(START_CARD_TOP, (h - cardH) / 2))
  return { scale: Math.max(scale, 0.3), top }
}

function EmptyStateModal({ onBrowseLibrary, onTryExample, onUpload }: { onBrowseLibrary: () => void; onTryExample: () => void; onUpload: () => void }) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ scale: 1, top: START_CARD_TOP })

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
            borderRadius: 20,
            overflow: 'hidden',
          }}
        >
          {/* The largest paint on first visit: a 2x AVIF (87 KB) with a WebP
              fallback, replacing a 3.4 MB full-resolution PNG. */}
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
        </div>

        <div style={{ position: 'absolute', left: 16, top: 368, width: 435 }}>
          <h2 style={{
            margin: 0,
            fontFamily: 'var(--font-geist-sans), sans-serif',
            fontSize: 22,
            lineHeight: '29px',
            fontWeight: 600,
            letterSpacing: 0.2,
            color: '#FFFFFF',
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
            color: '#979797',
          }}>
            Upload any SVG, choose a preset, and export a polished animation, without learning animation software.
          </p>
        </div>

        <div style={{ position: 'absolute', left: 16, top: 453, display: 'grid', gap: 8 }}>
          <FeatureLine strong="Instant motion:" text="Turn static design into something worth looking at" icon="keyframes" />
          <FeatureLine strong="Thoughtfully crafted:" text="Great motion without tweaking a hundred settings" icon="align" />
          <FeatureLine strong="Ready to share:" text="From upload to export in minutes" icon="spark" />
        </div>

        <motion.button
          onClick={onTryExample}
          whileHover={{
            scale: 1.03,
            backgroundColor: 'rgba(255,255,255,0.09)',
            borderColor: 'rgba(255,255,255,0.12)',
          }}
          whileTap={{ scale: 0.97 }}
          style={{
            position: 'absolute',
            left: 16,
            top: 548,
            height: 38,
            padding: '0 10px',
            borderRadius: 40,
            border: '0.8px solid rgba(255,255,255,0.06)',
            background: 'rgba(255,255,255,0.05)',
            color: '#FFFFFF',
            fontFamily: 'var(--font-geist-sans), sans-serif',
            fontSize: 14,
            lineHeight: '18px',
            fontWeight: 400,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.15s, border-color 0.15s, transform 0.15s',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
          }}
        >
          Try an example
        </motion.button>

        <motion.button
          onClick={onUpload}
          aria-label="Upload SVG"
          whileHover={{ scale: 1.06, backgroundColor: '#E0762D' }}
          whileTap={{ scale: 0.92 }}
          style={{
            position: 'absolute',
            right: 8,
            bottom: 8,
            width: 55,
            height: 55,
            borderRadius: 40,
            border: 'none',
            background: '#D06523',
            cursor: 'pointer',
            display: 'grid',
            placeItems: 'center',
            transition: 'background 0.15s, transform 0.15s',
          }}
        >
          <img src="/figma-icons/plus.svg" alt="" width={34} height={34} />
        </motion.button>
      </motion.div>
      </div>
      </div>
    </motion.div>
  )
}

function FeatureLine({ strong, text, icon }: { strong: string; text: string; icon: 'keyframes' | 'align' | 'spark' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 18 }}>
      <FeatureIcon type={icon} />
      <p style={{ margin: 0, fontFamily: 'var(--font-geist-sans), sans-serif', fontSize: 14, lineHeight: '18px', letterSpacing: 0.028, color: '#979797', whiteSpace: 'nowrap' }}>
        <span style={{ color: '#FFFFFF', fontWeight: 500 }}>{strong}</span>{' '}
        {text}
      </p>
    </div>
  )
}

function FeatureIcon({ type }: { type: 'keyframes' | 'align' | 'spark' }) {
  const src = {
    keyframes: '/figma-icons/keyframes.svg',
    align: '/figma-icons/keyframe-align-vertical.svg',
    spark: '/figma-icons/bright-crown.svg',
  }[type]

  return <img src={src} alt="" width={18} height={18} style={{ flexShrink: 0 }} />
}
