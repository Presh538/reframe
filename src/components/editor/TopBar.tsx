'use client'

import { useModalDismiss } from './useModalDismiss'
import { Button, buttonClass, CloseButton } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Segmented'
import { Slider } from '@/components/ui/Slider'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { useEditorStore, selectCanExport, selectSvgReady, liveSvgRef, redoEditor, undoEditor } from '@/lib/store/editor'
import { addBackground } from '@/lib/svg/artwork'
import { runExport } from '@/lib/export/runExport'
import {
  trackExportLimitShown,
  trackExportModalOpened,
  trackExportStarted,
  trackShareLinkCreated,
} from '@/lib/analytics'
import { SPRING } from '@/lib/motion'
import { ThemeToggle } from './ThemeToggle'
import { Timeline } from './Timeline'
import { setAppTheme, useThemeChoice } from '@/lib/theme'
import { UpgradeModal } from './UpgradeModal'
import { BillingModal } from './BillingModal'
import { ExportTerms, SignInToExport, useExportOutlook, useLowestPrice } from './ExportTerms'
import { beginMeteredExport, exportFeedback, finishMeteredExport } from '@/lib/billing/export-credit-client'
import { canWatermark } from '@/lib/billing/export-rules'
import { refreshEntitlements, useEntitlements } from '@/lib/billing/useEntitlements'
import { requestUpgrade, useUpgradeRequests, type UpgradeRequestSource } from '@/lib/billing/upgrade-prompt'
import { useToast } from '@/components/ui/Toast'
import { CodeSheet } from '@/components/ui/CodeSheet'
import { AuthControl } from '@/components/editor/AuthControl'
import { ProjectTitle } from '@/components/projects/ProjectTitle'
import { SaveStatus } from '@/components/projects/SaveStatus'
import { useStore } from 'zustand'
import { ArrowUUpLeftIcon, ArrowUUpRightIcon, CheckIcon, DownloadSimpleIcon, HandIcon, HouseIcon, UploadSimpleIcon, XIcon } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import { animatedElements, computeCycleDuration } from '@/lib/svg/animate'
import { describeLottieLosses, findLottieLosses } from '@/lib/export/lottie'
import type { ExportFormat } from '@/types'
import topbarStyles from './TopBar.module.css'
import exportStyles from './ExportModal.module.css'
import modalBackdropStyles from './ModalBackdrop.module.css'
import modalSurfaceStyles from './ModalSurface.module.css'

const FORMATS_3D = [
  { value: 'gif'   as const, label: 'Export GIF'  },
  { value: 'webm'  as const, label: 'Export WebM' },
  { value: 'embed' as const, label: 'Copy Code'    },
]
type Format3D = 'gif' | 'webm' | 'embed'

interface TopBarProps {
  appMode?: 'animate' | '3d'
  onExport3D?: () => void
  onExportWebM3D?: () => void
  onCopyEmbed3D?: () => void
  canExport3D?: boolean
  asset3dFileName?: string
  asset3dKind?: 'svg' | 'image'
  onChangeFile3D?: () => void
  onBrowseLibrary?: () => void
  isLibraryOpen?: boolean
}

export function TopBar({
  appMode = 'animate',
  onExport3D, onExportWebM3D, onCopyEmbed3D, canExport3D, asset3dFileName, asset3dKind,
  onChangeFile3D, onBrowseLibrary, isLibraryOpen,
}: TopBarProps) {
  const theme = useThemeChoice()
  const [exportModalOpen, setExportModalOpen] = useState(false)
  const [upgradeSource,   setUpgradeSource]   = useState<UpgradeRequestSource | null>(null)
  const [billingOpen,     setBillingOpen]     = useState(false)
  const [format3d,        setFormat3d]        = useState<Format3D>('gif')
  const [embedCode,       setEmbedCode]       = useState<string | null>(null)

  // Other surfaces (the AI bar on a 402) ask for the upgrade modal here.
  useUpgradeRequests(setUpgradeSource)

  // After signing in or paying: put the visitor back at the step they left.
  // Read from the store because the artwork may have been restored just now.
  const reopenExport = useCallback(() => {
    if (!selectCanExport(useEditorStore.getState())) return
    setExportModalOpen(true)
    trackExportModalOpened()
  }, [])

  const format         = useEditorStore(s => s.format)
  const exportState    = useEditorStore(s => s.export)
  const activePresetId = useEditorStore(s => s.activePresetId)
  const customAnimationPlan = useEditorStore(s => s.customAnimationPlan)
  const params         = useEditorStore(s => s.params)
  const canExport      = useEditorStore(selectCanExport)
  const svgFileName    = useEditorStore(s => s.svgFileName)
  const setFormat      = useEditorStore(s => s.setFormat)
  const setExportState = useEditorStore(s => s.setExportState)

  const { toast } = useToast()

  // ── Share handler ─────────────────────────────────────────────
  // Captures the live animated SVG, sends it to POST /api/share,
  // and returns the shareable URL. All sanitization is done server-side;
  // the button in ExportModal copies the URL to clipboard.
  const handleShare = async (): Promise<string> => {
    const svgEl = liveSvgRef.current
    if (!svgEl) throw new Error('No SVG loaded — apply a preset first')
    const shared = svgEl.cloneNode(true) as SVGSVGElement
    addBackground(shared, useEditorStore.getState().artwork.background)

    const res = await fetch('/api/share', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ svg: shared.outerHTML }),
    })

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(
        (data as { error?: string }).error ?? 'Could not create share link',
      )
    }

    const { url } = await res.json() as { url: string }
    return url
  }

  /** Resolves to whether the dialog can close. */
  const handleExport = async (quality?: number, fps?: number): Promise<boolean> => {
    if (appMode === 'animate') {
      if (!canExport) return false
      trackExportStarted({ format, quality, fps })
      setExportState({ isRunning: true, progress: 0, error: null })
      // The server decides the watermark and counts the export; the result is
      // settled or handed back once the file is produced.
      const permit = await beginMeteredExport(format, useEditorStore.getState().artworkId)
      if (!permit.allowed) {
        // The dialog's own view was out of date (another tab used the last
        // one), or the server could not answer. Stay open and correct it.
        setExportState({ isRunning: false, progress: 0 })
        refreshEntitlements()
        if (permit.reason === 'limit') requestUpgrade('export')
        else toast(permit.reason === 'sign_in'
          ? 'Sign in to export this format'
          : 'We couldn’t check your exports. Please try again.', 'error')
        return false
      }
      let succeeded = true
      await runExport({
        format, activePresetId, customAnimationPlan, params, quality, fps,
        watermark: permit.watermark,
        onProgress:  p    => setExportState({ progress: p }),
        onError:     msg  => { succeeded = false; setExportState({ error: msg }); toast(msg, 'error') },
        onSuccess:   msg  => toast(msg, 'success'),
        onEmbedCode: html => setEmbedCode(html),
      })
      await finishMeteredExport(permit, succeeded ? 'succeeded' : 'failed')
      // Only once a file actually exists -- a failed export has nothing to
      // explain, and the error toast already said what went wrong.
      if (succeeded) {
        const note = exportFeedback(permit)
        if (note) toast(note.message, note.type)
      }
      setExportState({ isRunning: false, progress: 0 })
    } else {
      if (!canExport3D) return false
      if      (format3d === 'embed') onCopyEmbed3D?.()
      else if (format3d === 'webm')  onExportWebM3D?.()
      else                           onExport3D?.()
    }
    return true
  }

  const displayCanExport = appMode === 'animate' ? canExport    : canExport3D
  const isRunning        = exportState.isRunning

  const handleChangeBtn = () => {
    if (appMode === 'animate') {
      document.querySelector<HTMLInputElement>('input[type="file"][accept*="svg"]')?.click()
    } else {
      onChangeFile3D?.()
    }
  }

  return (
    <>
      <motion.header
        className={topbarStyles.header}
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...SPRING.entrance, delay: 0.03 }}
      >
        {/* ── Left: where you are, and what is open ── */}
        <div className={topbarStyles.card}>
          <Link href="/projects" className={buttonClass({ variant: 'ghost', size: 'sm', iconOnly: true })} aria-label="Projects" title="Projects">
            <HouseIcon size={16} aria-hidden="true" />
          </Link>
          <Button variant="ghost" size="sm" iconOnly onClick={handleChangeBtn} aria-label="Upload file" title="Upload another SVG">
            <UploadSimpleIcon size={16} aria-hidden="true" />
          </Button>
          {(appMode === 'animate' ? svgFileName : asset3dFileName) && (
            <>
              <span className={topbarStyles.divider} aria-hidden="true" />
              {appMode === 'animate' ? <><ProjectTitle /><SaveStatus /></> : asset3dFileName}
            </>
          )}
        </div>

        {/* ── Right: view, theme, plan, account ── */}
        <div className={`${topbarStyles.card} ${topbarStyles.actions}`}>
          <ViewControls />
          <History />
          <ThemeToggle theme={theme} onChange={setAppTheme} />
          <PlanControl onBilling={() => setBillingOpen(true)} />
          <span className={topbarStyles.account}><AuthControl onOpenExport={reopenExport} /></span>
        </div>
      </motion.header>

      <UpgradeButton onClick={() => setUpgradeSource('header')} />

      <Timeline>
        <Button
          variant="primary"
          className={topbarStyles.export}
          onClick={() => { setExportModalOpen(true); trackExportModalOpened() }}
          disabled={!displayCanExport}
          busy={isRunning}
        >
          {!isRunning && <DownloadSimpleIcon size={16} aria-hidden="true" />}
          {isRunning ? `${exportState.progress}%` : 'Export'}
        </Button>
      </Timeline>

      <AnimatePresence>
        {upgradeSource && <UpgradeModal key="upgrade-modal" source={upgradeSource} onClose={() => setUpgradeSource(null)} />}
      </AnimatePresence>

      <AnimatePresence>
        {billingOpen && <BillingModal key="billing-modal" onClose={() => setBillingOpen(false)} />}
      </AnimatePresence>

      <AnimatePresence>
        {embedCode !== null && (
          <CodeSheet
            key="embed-sheet"
            code={embedCode}
            title="Embed Snippet"
            onClose={() => setEmbedCode(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {exportModalOpen && (
          <ExportModal
            key="export-modal"
            appMode={appMode}
            format={format}
            setFormat={setFormat}
            format3d={format3d}
            setFormat3d={setFormat3d}
            asset3dKind={asset3dKind}
            isRunning={isRunning}
            progress={exportState.progress}
            onExport={async (quality, fps) => { if (await handleExport(quality, fps)) setExportModalOpen(false) }}
            onShare={handleShare}
            onClose={() => setExportModalOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  )
}

/** For touch, where there is no keyboard to undo with. */
function History() {
  const canUndo = useStore(useEditorStore.temporal, s => s.pastStates.length > 0)
  const canRedo = useStore(useEditorStore.temporal, s => s.futureStates.length > 0)
  return (
    <>
      <Button variant="ghost" size="sm" iconOnly className={topbarStyles.history} aria-label="Undo" disabled={!canUndo} onClick={undoEditor}>
        <ArrowUUpLeftIcon size={16} aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="sm" iconOnly className={topbarStyles.history} aria-label="Redo" disabled={!canRedo} onClick={redoEditor}>
        <ArrowUUpRightIcon size={16} aria-hidden="true" />
      </Button>
    </>
  )
}

/** Move the canvas, and back to 100%. */
function ViewControls() {
  const zoom = useEditorStore(s => s.zoom)
  const isPanMode = useEditorStore(s => s.isPanMode)
  const setPanMode = useEditorStore(s => s.setPanMode)
  const resetView = useEditorStore(s => s.resetView)
  const percent = `${Math.round(zoom * 100)}%`
  return (
    <>
      <Button
        variant="ghost" size="sm" iconOnly
        className={`${topbarStyles.view} ${isPanMode ? topbarStyles.panning : ''}`}
        aria-pressed={isPanMode} aria-label="Move the canvas" title="Move the canvas (H)"
        onClick={() => setPanMode(!isPanMode)}
      >
        <HandIcon size={16} aria-hidden="true" />
      </Button>
      <Button
        variant="ghost" size="sm" className={`${topbarStyles.view} ${topbarStyles.zoom}`}
        aria-label={`Zoom ${percent}. Reset the view`} title="Reset the view (0)"
        onClick={resetView}
      >
        {percent}
      </Button>
      <span className={`${topbarStyles.divider} ${topbarStyles.view}`} aria-hidden="true" />
      {/* Where those are hidden, fingers can still zoom in, so there is a way back. */}
      {zoom > 1 && (
        <Button size="sm" className={topbarStyles.zoomedIn} aria-label={`Zoom ${percent}. Reset the view`} onClick={resetView}>
          {percent} <XIcon size={12} aria-hidden="true" />
        </Button>
      )}
    </>
  )
}

/**
 * The plan control:
 *
 *   Pro            -> a badge that opens billing. There is nothing useful to
 *                     buy, and checkout would dead-end on "already subscribed".
 *   Everyone else  -> "Upgrade", with the credit balance beside it when there
 *                     is one. The balance used to replace "Upgrade", which hid
 *                     the plans from every signed-in free account.
 *
 * Renders nothing until the plan resolves, so a paying customer is never shown
 * "Upgrade" for a frame while the request is in flight.
 */
/** Bottom left of the canvas, for everyone who is not on Pro. */
function UpgradeButton({ onClick }: { onClick: () => void }) {
  const { loading, isPro } = useEntitlements()
  if (loading || isPro) return null
  return (
    <button type="button" className={topbarStyles.upgrade} onClick={onClick}>
      <span className={topbarStyles.upgradeText}>Go unlimited</span>
      <span className={topbarStyles.upgradePill}>Upgrade</span>
    </button>
  )
}

/** Pro, or the credits that are left. Either one opens billing. */
function PlanControl({ onBilling }: { onBilling: () => void }) {
  const { loading, isPro, credits } = useEntitlements()

  // The plan is only known after the client has hydrated and read
  // /api/me/access, so the first paint has no answer. Hold the space rather
  // than rendering nothing: the label cannot be guessed (showing "Upgrade" to
  // a subscriber would be wrong), but the header should not jump when it lands.
  if (loading) return <span className={topbarStyles.planSkeleton} aria-hidden="true" />

  const count = credits ?? 0
  const creditLabel = `${count} AI ${count === 1 ? 'credit' : 'credits'}`
  const hasCredits = count > 0

  if (isPro) {
    return (
      <Button
        size="sm"
        onClick={onBilling}
        aria-label={`Pro plan, ${creditLabel} remaining. View billing`}
        className={topbarStyles.planBadge}
      >
        Pro
        <span className={topbarStyles.planBadgeCredits}>{count}</span>
      </Button>
    )
  }

  if (!hasCredits) return null

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onBilling}
      aria-label={`${creditLabel} remaining. View billing`}
      className={topbarStyles.creditCount}
    >
      {creditLabel}
    </Button>
  )
}

// ── Export Modal ─────────────────────────────────────────────────

const QUALITY_STEPS = [10, 25, 50, 75, 90, 100]
const FPS_STEPS = [5, 10, 16, 20, 25, 33, 50]

const ANIMATE_FORMATS: { value: ExportFormat; label: string }[] = [
  { value: 'gif',    label: 'GIF'    },
  { value: 'webm',   label: 'WebM'   },
  { value: 'lottie', label: 'Lottie' },
  { value: 'svg',    label: 'SVG'    },
  { value: 'css',    label: 'CSS'    },
]

function ExportModal({
  appMode, format, setFormat, format3d, setFormat3d, asset3dKind,
  isRunning, progress, onExport, onShare, onClose,
}: {
  appMode:      'animate' | '3d'
  format:       ExportFormat
  setFormat:    (f: ExportFormat) => void
  format3d:     Format3D
  setFormat3d:  (f: Format3D) => void
  asset3dKind?: 'svg' | 'image'
  isRunning:    boolean
  progress:     number
  onExport:     (quality: number, fps: number) => Promise<void>
  onShare:      () => Promise<string>
  onClose:      () => void
}) {
  const [quality, setQuality] = useState(100)
  const [fps, setFps] = useState(25)
  const activePresetId = useEditorStore(s => s.activePresetId)
  const customAnimationPlan = useEditorStore(s => s.customAnimationPlan)
  // Lottie ignores quality and frame rate, so that row explains instead what
  // the file will lose from the artwork or the preset.
  const lottieWarning = useMemo(() => (
    appMode === 'animate' && format === 'lottie' && liveSvgRef.current
      ? describeLottieLosses(findLottieLosses(liveSvgRef.current), activePresetId, customAnimationPlan)
      : null
  ), [appMode, format, activePresetId, customAnimationPlan])

  // What this export will be, said before it happens. 3D exports aren't metered.
  const outlook = useExportOutlook()
  const lowestPrice = useLowestPrice()
  const showTerms = appMode === 'animate' && outlook?.kind !== 'unlimited'
  const limitKind = appMode === 'animate' && (outlook?.kind === 'sign_in' || outlook?.kind === 'limit') ? outlook.kind : null
  const blocked = limitKind !== null && !canWatermark(format)
  useEffect(() => {
    if (limitKind) trackExportLimitShown({ kind: limitKind, format })
  }, [limitKind, format])

  // ── Share button state ─────────────────────────────────────────
  type ShareState = 'idle' | 'loading' | 'copied'
  const [shareState, setShareState] = useState<ShareState>('idle')
  const { toast } = useToast()

  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const latestClose = useRef(onClose)
  latestClose.current = onClose
  // Stable, or every progress update would move focus back to the close button.
  const dismiss = useCallback(() => latestClose.current(), [])
  useModalDismiss(dialogRef, closeRef, dismiss)

  const handleShareClick = async () => {
    if (shareState !== 'idle') return
    setShareState('loading')
    try {
      const url = await onShare()
      // Copy to clipboard; fall back gracefully if blocked (e.g. non-HTTPS dev)
      await navigator.clipboard.writeText(url).catch(() => {})
      trackShareLinkCreated()
      setShareState('copied')
      setTimeout(() => setShareState('idle'), 3000)
    } catch (err) {
      setShareState('idle')
      toast(err instanceof Error ? err.message : 'Could not create share link', 'error')
    }
  }

  const shareLabel =
    shareState === 'loading' ? 'Generating…' :
    shareState === 'copied'  ? 'Link copied' :
    'Shareable link'

  const formats3d     = FORMATS_3D.filter(fmt => fmt.value !== 'embed' || asset3dKind === 'svg')
  const formatOptions = appMode === 'animate' ? ANIMATE_FORMATS : formats3d

  const exportLabel = isRunning
    ? (progress < 32 ? 'Capturing frames…' : progress < 90 ? 'Rendering…' : 'Encoding…')
    : blocked ? (limitKind === 'sign_in' ? 'Sign in free to export' : `See options, from ${lowestPrice}`)
    : limitKind ? 'Export with watermark'
    : 'Export to file'

  const exportButton = (
    <Button
      variant="primary"
      size="lg"
      onClick={blocked && limitKind === 'sign_in' ? undefined
        : blocked ? () => requestUpgrade('export')
        : () => onExport(quality, fps)}
      busy={isRunning}
    >
      {isRunning ? `${exportLabel} ${progress}%` : exportLabel}
    </Button>
  )

  return (
    <>
      <motion.div
        className={`fixed inset-0 z-[45] select-none ${modalBackdropStyles.backdrop}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
      />

      <div className={exportStyles.position}>
        <motion.div
          ref={dialogRef}
          className={`${modalSurfaceStyles.surface} ${exportStyles.dialog}`}
          role="dialog"
          aria-modal="true"
          aria-label="Export animation"
          initial={{ opacity: 0, scale: 0.98, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 8 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        >
          <div className={exportStyles.head}>
            <h2 className={modalSurfaceStyles.title}>Export animation</h2>
            <CloseButton ref={closeRef} onClick={onClose} className={modalSurfaceStyles.close} />
          </div>

          <ExportLivePreview />

          <div className={exportStyles.body}>
            <div className={exportStyles.row}>
              <span>Format</span>
              <div>
                <Segmented
                  label="Format"
                  options={formatOptions.map(({ value, label }) => ({ value: value as string, label }))}
                  value={appMode === 'animate' ? format : format3d}
                  onChange={value => appMode === 'animate'
                    ? setFormat(value as ExportFormat)
                    : setFormat3d(value as Format3D)}
                />
              </div>
            </div>

            {/* Only formats made of frames have a quality and a frame rate. */}
            {(appMode === '3d' || canWatermark(format)) && (
              <>
                <div className={exportStyles.row}>
                  <span>Quality</span>
                  <div>
                    <Slider
                      label="Quality" value={Math.max(0, QUALITY_STEPS.indexOf(quality))} min={0} max={QUALITY_STEPS.length - 1} step={1}
                      format={i => `${QUALITY_STEPS[i]}%`}
                      onChange={i => setQuality(QUALITY_STEPS[i])}
                    />
                  </div>
                </div>
                <div className={exportStyles.row}>
                  <span>Frame rate</span>
                  <div>
                    <Slider
                      label="Frame rate" value={Math.max(0, FPS_STEPS.indexOf(fps))} min={0} max={FPS_STEPS.length - 1} step={1}
                      format={i => `${FPS_STEPS[i]} FPS`}
                      onChange={i => setFps(FPS_STEPS[i])}
                    />
                  </div>
                </div>
              </>
            )}

            {lottieWarning && <p role="note" className={exportStyles.warning}>{lottieWarning}</p>}
            {showTerms && <ExportTerms outlook={outlook} format={format} />}
            {isRunning && (
              <div className={exportStyles.progress}>
                <motion.div animate={{ width: `${progress}%` }} transition={{ duration: 0.3, ease: 'linear' }} />
              </div>
            )}

            <div className={exportStyles.actions}>
              <Button size="lg" onClick={handleShareClick} busy={shareState === 'loading'}>
                {shareState === 'copied' && <CheckIcon size={16} aria-hidden="true" />}
                {shareLabel}
              </Button>
              {blocked && limitKind === 'sign_in' ? <SignInToExport>{exportButton}</SignInToExport> : exportButton}
            </div>
          </div>
        </motion.div>
      </div>
    </>
  )
}

// ── Shared sub-components ────────────────────────────────────────

function ExportLivePreview() {
  const containerRef = useRef<HTMLDivElement>(null)
  const params = useEditorStore(s => s.params)

  useEffect(() => {
    let loopTimer: ReturnType<typeof setTimeout> | null = null

    const clearLoop = () => {
      if (loopTimer !== null) {
        clearTimeout(loopTimer)
        loopTimer = null
      }
    }

    const scheduleLoop = (svgEl: SVGSVGElement) => {
      clearLoop()
      const animEls = animatedElements(svgEl)
      if (!animEls.length) return
      if (animEls.some(el => el.style.animation.includes('infinite'))) return

      const waitMs = computeCycleDuration(svgEl)

      loopTimer = setTimeout(() => {
        const savedAnimations = animEls.map(el => el.style.animation)
        const savedDelays = animEls.map(el => parseFloat(el.getAttribute('data-rf-delay') ?? '0'))

        animEls.forEach(el => { el.style.animation = 'none' })
        void svgEl.getBoundingClientRect()
        animEls.forEach((el, index) => {
          el.style.animation = savedAnimations[index]
          el.style.animationDelay = `${savedDelays[index]}s`
          el.style.animationPlayState = 'running'
        })

        scheduleLoop(svgEl)
      }, waitMs)
    }

    const frame = requestAnimationFrame(() => {
      const container = containerRef.current
      const svgEl = liveSvgRef.current
      if (!container || !svgEl) return

      const clone = svgEl.cloneNode(true) as SVGSVGElement
      // First: it takes over motion that belongs to the whole drawing.
      addBackground(clone, useEditorStore.getState().artwork.background)
      clone.style.cssText = ''
      clone.style.width = '100%'
      clone.style.height = '100%'
      clone.style.maxWidth = '100%'
      clone.style.maxHeight = '100%'
      clone.style.display = 'block'
      clone.style.overflow = 'visible'
      clone.removeAttribute('width')
      clone.removeAttribute('height')

      container.replaceChildren(clone)
      scheduleLoop(clone)
    })

    return () => {
      cancelAnimationFrame(frame)
      clearLoop()
    }
  }, [params.direction])

  return <div ref={containerRef} className={exportStyles.preview} aria-label="Live export preview" />
}
