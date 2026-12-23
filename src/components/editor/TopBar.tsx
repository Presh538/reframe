'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { SliderDotGrid } from '@/components/ui/SliderDotGrid'
import { useEditorStore, selectCanExport, selectSvgReady, liveSvgRef } from '@/lib/store/editor'
import { runExport } from '@/lib/export/runExport'
import {
  trackExportLimitShown,
  trackExportModalOpened,
  trackExportStarted,
  trackShareLinkCreated,
} from '@/lib/analytics'
import { SPRING } from '@/lib/motion'
import { CanvasThemeToggle, type CanvasTheme } from './CanvasThemeToggle'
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
import { animatedElements, computeCycleDuration } from '@/lib/svg/animate'
import { describeLottieLosses, findLottieLosses } from '@/lib/export/lottie'
import type { ExportFormat } from '@/types'
import topbarStyles from './TopBar.module.css'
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
  canvasTheme?: CanvasTheme
  onCanvasThemeChange?: (theme: CanvasTheme) => void
}

export function TopBar({
  appMode = 'animate',
  onExport3D, onExportWebM3D, onCopyEmbed3D, canExport3D, asset3dFileName, asset3dKind,
  onChangeFile3D, onBrowseLibrary, isLibraryOpen,
  canvasTheme, onCanvasThemeChange,
}: TopBarProps) {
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

    const res = await fetch('/api/share', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ svg: svgEl.outerHTML }),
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

  const displayFileName  = appMode === 'animate' ? svgFileName  : asset3dFileName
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
        {/* ── Left: brand + upload ── */}
        <div className={topbarStyles.leftGroup}>
          <div className={topbarStyles.brand}>
            <ReframeLogo />
            <span className={topbarStyles.beta}>Beta</span>
          </div>
          <span className={topbarStyles.divider} aria-hidden="true" />
          <button type="button" className={topbarStyles.uploadButton} onClick={handleChangeBtn} aria-label="Upload file">
            <img src="/figma-icons/folder.svg" alt="" width={14} height={14} />
            <span>Upload file</span>
          </button>
        </div>

        {/* The filename stays optically centered even when either side changes. */}
        <div className={topbarStyles.fileName} title={displayFileName ?? undefined}>
          {displayFileName ?? 'Untitled showcase'}
        </div>

        {/* ── Right: Theme + Upgrade + Export + account ── */}
        <div className={topbarStyles.rightGroup}>
          {canvasTheme && onCanvasThemeChange && (
            <CanvasThemeToggle theme={canvasTheme} onChange={onCanvasThemeChange} />
          )}
          <PlanControl onUpgrade={() => setUpgradeSource('header')} onBilling={() => setBillingOpen(true)} />
          <motion.button
            type="button"
            onClick={displayCanExport && !isRunning ? () => { setExportModalOpen(true); trackExportModalOpened() } : undefined}
            disabled={!displayCanExport || isRunning}
            whileTap={displayCanExport && !isRunning ? { scale: 0.96 } : undefined}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            className={topbarStyles.exportButton}
            style={{
              background: displayCanExport ? '#D06523' : 'rgba(255,255,255,0.06)',
              cursor: displayCanExport && !isRunning ? 'pointer' : 'not-allowed',
              opacity: displayCanExport ? 1 : 0.42,
            }}
            onMouseEnter={e => { if (displayCanExport && !isRunning) e.currentTarget.style.background = '#E07028' }}
            onMouseLeave={e => { e.currentTarget.style.background = displayCanExport ? '#D06523' : 'rgba(255,255,255,0.06)' }}
          >
            <span style={{ color: displayCanExport ? '#FFFFFF' : '#D06523' }}>
              {isRunning ? `${exportState.progress}%` : 'Export'}
            </span>
          </motion.button>
          <AuthControl onOpenExport={reopenExport} />
        </div>
      </motion.header>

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

function ReframeLogo() {
  // Mark plus wordmark, per Figma 102:797. The wordmark carries the product
  // name, so the group is labelled once here and both images stay decorative.
  return (
    <span
      role="img"
      aria-label="Reframe"
      style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}
    >
      <img src="/figma-icons/reframe-mark.svg" alt="" width={26} height={26} style={{ flexShrink: 0, display: 'block' }} />
      <img src="/figma-icons/reframe-wordmark.svg" alt="" width={50} height={10} style={{ flexShrink: 0, display: 'block' }} />
    </span>
  )
}

/**
 * Upgrade entry point (Figma 102:1244): a dark pill whose label carries the
 * plan gradient. `color` is set before the gradient so engines without
 * background-clip: text still render readable text rather than nothing.
 */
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
function PlanControl({ onUpgrade, onBilling }: { onUpgrade: () => void; onBilling: () => void }) {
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
      <motion.button
        type="button"
        onClick={onBilling}
        aria-label={`Pro plan, ${creditLabel} remaining. View billing`}
        whileTap={{ scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        className={topbarStyles.planBadge}
        onMouseEnter={e => (e.currentTarget.style.background = '#161618')}
        onMouseLeave={e => (e.currentTarget.style.background = '#0E0E0F')}
      >
        <span className={topbarStyles.upgradeLabel}>Pro</span>
        <span className={topbarStyles.planBadgeCredits}>{count}</span>
      </motion.button>
    )
  }

  return (
    <>
    {hasCredits && (
      <button
        type="button"
        onClick={onBilling}
        aria-label={`${creditLabel} remaining. View billing`}
        className={topbarStyles.creditCount}
      >
        {creditLabel}
      </button>
    )}
    <motion.button
      type="button"
      onClick={onUpgrade}
      // The label is spelled out because the gradient paints the text with a
      // transparent fill, which some assistive tech skips when naming.
      aria-label="Upgrade"
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      className={topbarStyles.upgradeButton}
      onMouseEnter={e => (e.currentTarget.style.background = '#161618')}
      onMouseLeave={e => (e.currentTarget.style.background = '#0E0E0F')}
    >
      <span className={topbarStyles.upgradeLabel}>Upgrade</span>
    </motion.button>
    </>
  )
}

// ── Export Modal ─────────────────────────────────────────────────

const f: React.CSSProperties = { fontFamily: 'var(--font-geist-sans), sans-serif' }

const QUALITY_STEPS = [10, 25, 50, 75, 90, 100]
const FPS_STEPS = [5, 10, 16, 20, 25, 33, 50]

const ANIMATE_FORMATS: { value: ExportFormat; label: string; locked?: boolean }[] = [
  { value: 'gif',    label: 'GIF'    },
  { value: 'webm',   label: 'WebM'   },
  { value: 'lottie', label: 'Lottie' },
  { value: 'svg',    label: 'SVG'    },
  { value: 'css',    label: 'CSS',    locked: true },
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
  // Lottie ignores quality and frame rate, so that row explains instead what
  // the file will lose from the artwork or the preset.
  const lottieWarning = useMemo(() => (
    appMode === 'animate' && format === 'lottie' && liveSvgRef.current
      ? describeLottieLosses(findLottieLosses(liveSvgRef.current), activePresetId)
      : null
  ), [appMode, format, activePresetId])

  // What this export will be, said before it happens. 3D exports aren't metered.
  const outlook = useExportOutlook()
  const lowestPrice = useLowestPrice()
  const showTerms = appMode === 'animate' && outlook?.kind !== 'unlimited'
  const limitKind = appMode === 'animate' && (outlook?.kind === 'sign_in' || outlook?.kind === 'limit') ? outlook.kind : null
  const blocked = limitKind !== null && !canWatermark(format)
  // The warning is as long as the list of what gets lost. Past the room the
  // sliders leave it, everything below moves down.
  const [warningHeight, setWarningHeight] = useState(0)
  const measureWarning = useCallback((el: HTMLParagraphElement | null) => setWarningHeight(el?.offsetHeight ?? 0), [])
  const warningOverflow = lottieWarning ? Math.max(0, warningHeight - 64) : 0
  /** Room for the terms line and a long warning; the buttons move down by this much. */
  const shift = (showTerms ? 52 : 0) + warningOverflow

  useEffect(() => {
    if (limitKind) trackExportLimitShown({ kind: limitKind, format })
  }, [limitKind, format])

  // ── Share button state ─────────────────────────────────────────
  type ShareState = 'idle' | 'loading' | 'copied'
  const [shareState, setShareState] = useState<ShareState>('idle')
  const { toast } = useToast()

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
    shareState === 'copied'  ? '✓ Link copied' :
    'Shareable link'

  const formats3d     = FORMATS_3D.filter(fmt => fmt.value !== 'embed' || asset3dKind === 'svg')
  const formatOptions = appMode === 'animate' ? ANIMATE_FORMATS : formats3d

  const exportLabel = isRunning
    ? (progress < 32 ? 'Capturing frames…' : progress < 90 ? 'Rendering…' : 'Encoding…')
    : blocked ? (limitKind === 'sign_in' ? 'Sign in free to export' : `See options, from ${lowestPrice}`)
    : limitKind ? 'Export with watermark'
    : 'Export to file'

  const exportButton = (
    <motion.button
      type="button"
      onClick={isRunning || (blocked && limitKind === 'sign_in') ? undefined
        : blocked ? () => requestUpgrade('export')
        : () => onExport(quality, fps)}
      disabled={isRunning}
      whileHover={!isRunning ? { backgroundColor: '#E07028' } : undefined}
      whileTap={!isRunning ? { scale: 0.97 } : undefined}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      style={{
        position: 'absolute',
        right: 15.5,
        top: 496.5 + shift,
        height: 42,
        padding: '12px 24px',
        borderRadius: 40,
        border: 'none',
        background: '#D06523',
        boxShadow: 'inset 0px 2px 4px rgba(57,57,57,0.45)',
        backdropFilter: 'blur(17px)',
        WebkitBackdropFilter: 'blur(17px)',
        ...f,
        fontSize: 14,
        fontWeight: 400,
        color: '#FFFFFF',
        cursor: isRunning ? 'not-allowed' : 'pointer',
        letterSpacing: 0.028,
        opacity: isRunning ? 0.75 : 1,
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
      }}
    >
      {isRunning && (
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ animation: 'spin 1s linear infinite', flexShrink: 0 }}>
          <path d="M7 1.5A5.5 5.5 0 1 1 1.5 7" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      )}
      {isRunning ? `${exportLabel} ${progress}%` : exportLabel}
    </motion.button>
  )

  return (
    <>
      <motion.div
        className={`fixed inset-0 z-40 select-none ${modalBackdropStyles.backdrop}`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
      />

      <motion.div
        className="fixed z-50"
        style={{ top: '50%', left: '50%', translateX: '-50%', translateY: '-50%' }}
        initial={{ opacity: 0, scale: 0.98, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 8 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      >
        <div
          className={modalSurfaceStyles.surface}
          role="dialog"
          aria-modal="true"
          aria-label="Export animation"
          onClick={e => e.stopPropagation()}
          style={{
            position: 'relative',
            width: 489,
            height: 555 + shift,
            maxHeight: 'calc(100dvh - 24px)',
            overflow: 'hidden auto',
          }}
        >
          <h2
            className={modalSurfaceStyles.title}
            style={{ position: 'absolute', left: 15.5, top: 15.5 }}
          >
            Export animation
          </h2>

          <motion.button
            onClick={onClose}
            aria-label="Close"
            whileTap={{ scale: 0.9 }}
            className={modalSurfaceStyles.close}
          >
            <img src="/figma-icons/xmark.svg" alt="" width={24} height={24} />
          </motion.button>

          <ExportLivePreview />

          <div style={{ position: 'absolute', left: 15.5, top: 326.5, width: 457 }}>
            <ControlLabel>Format option</ControlLabel>
            <div style={{ display: 'flex', gap: 5, alignItems: 'center', width: '100%' }}>
              {formatOptions.map(fmt => {
                const active  = appMode === 'animate' ? format === fmt.value : format3d === fmt.value
                const locked  = (fmt as { locked?: boolean }).locked ?? false
                return (
                  <FormatChip
                    key={fmt.value}
                    label={fmt.label}
                    active={active}
                    locked={locked}
                    onClick={() => {
                      if (locked) return
                      appMode === 'animate'
                        ? setFormat(fmt.value as ExportFormat)
                        : setFormat3d(fmt.value as Format3D)
                    }}
                  />
                )
              })}
            </div>
          </div>

          {lottieWarning ? (
            <p
              ref={measureWarning}
              role="note"
              style={{
                ...f, position: 'absolute', left: 15.5, top: 403.5, width: 457, margin: 0,
                padding: '10px 12px', borderRadius: 10, background: 'rgba(208,101,35,0.10)',
                border: '1px solid rgba(208,101,35,0.35)', color: '#E8B48F',
                fontSize: 13, lineHeight: '18px', letterSpacing: 0.026,
              }}
            >
              {lottieWarning}
            </p>
          ) : (<>
          <div style={{ position: 'absolute', left: 15.5, top: 403.5, width: 222 }}>
            <ControlLabel>Quality</ControlLabel>
            <ExportSlider value={quality} steps={QUALITY_STEPS} displayValue={`${quality}%`} onChange={setQuality} disabled={appMode === 'animate' && format === 'lottie'} />
          </div>

          <div style={{ position: 'absolute', left: 251.5, top: 403.5, width: 222 }}>
            <ControlLabel>Frame Rate</ControlLabel>
            <ExportSlider value={fps} steps={FPS_STEPS} displayValue={`${fps} FPS`} onChange={setFps} disabled={appMode === 'animate' && format === 'lottie'} />
          </div>
          </>)}

          {showTerms && (
            <div style={{ position: 'absolute', left: 15.5, top: 480 + warningOverflow, width: 457 }}>
              <ExportTerms outlook={outlook} format={format} />
            </div>
          )}

          {isRunning && (
            <div style={{
              position: 'absolute',
              left: 15.5,
              top: 480 + shift,
              width: 457,
              height: 3,
              borderRadius: 99,
              background: 'rgba(255,255,255,0.07)',
              overflow: 'hidden',
            }}>
              <motion.div
                style={{ height: '100%', background: '#D06523', borderRadius: 99, originX: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.3, ease: 'linear' }}
              />
            </div>
          )}

          <motion.button
            type="button"
            onClick={handleShareClick}
            disabled={shareState !== 'idle'}
            whileHover={shareState === 'idle' ? { backgroundColor: 'rgba(255,255,255,0.09)', borderColor: 'rgba(255,255,255,0.12)' } : undefined}
            whileTap={shareState === 'idle' ? { scale: 0.97 } : undefined}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            style={{
              position: 'absolute',
              left: 15.5,
              top: 496.5 + shift,
              height: 42,
              padding: '12px 10px',
              borderRadius: 40,
              border: '0.8px solid rgba(255,255,255,0.06)',
              background: 'rgba(255,255,255,0.05)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              ...f,
              fontSize: 14,
              lineHeight: '18px',
              fontWeight: 400,
              color: shareState === 'copied' ? '#4ADE80' : '#FFFFFF',
              letterSpacing: 0.028,
              cursor: shareState !== 'idle' ? 'default' : 'pointer',
              opacity: shareState === 'loading' ? 0.65 : 1,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              boxSizing: 'border-box',
              transition: 'color 0.2s, opacity 0.2s',
            }}
          >
            {shareState === 'loading' && (
              <svg width="13" height="13" viewBox="0 0 13 13" fill="none" style={{ animation: 'spin 1s linear infinite', flexShrink: 0 }}>
                <path d="M6.5 1.5A5 5 0 1 1 1.5 6.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            )}
            {shareLabel}
          </motion.button>

          {blocked && limitKind === 'sign_in' ? <SignInToExport>{exportButton}</SignInToExport> : exportButton}
        </div>
      </motion.div>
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

  return (
    <div
      aria-label="Live export preview"
      style={{
        position: 'absolute',
        left: 7.5,
        top: 51.5,
        width: 473,
        height: 266,
        borderRadius: 20,
        overflow: 'hidden',
        backgroundColor: '#1B1B1B',
        backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.07) 1.5px, transparent 1.5px)',
        backgroundSize: '27px 27px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 32,
          boxSizing: 'border-box',
        }}
      />
    </div>
  )
}

function ControlLabel({ children }: { children: React.ReactNode }) {
  return (
    <p style={{ ...f, margin: '0 0 8px', fontSize: 14, lineHeight: '18px', fontWeight: 400, color: '#979797', letterSpacing: 0.028 }}>
      {children}
    </p>
  )
}

function FormatChip({ label, active, locked, onClick }: { label: string; active: boolean; locked?: boolean; onClick: () => void }) {
  return (
    <motion.button
      onClick={onClick}
      whileTap={!locked ? { scale: 0.96 } : undefined}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      style={{
        flex: 1,
        minWidth: 0,
        height: 34,
        padding: 8,
        borderRadius: 8,
        border: active ? '0.6px solid #FF6043' : '0.6px solid transparent',
        background: active ? '#000000' : '#0E0E0F',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center', justifyContent: 'center',
        gap: 4,
        cursor: locked ? 'default' : 'pointer',
      }}
      onMouseEnter={e => { if (!active && !locked) e.currentTarget.style.background = '#151516' }}
      onMouseLeave={e => { if (!locked) e.currentTarget.style.background = active ? '#000000' : '#0E0E0F' }}
    >
      <span style={{ ...f, fontSize: 14, lineHeight: '18px', fontWeight: 400, color: active ? '#FFFFFF' : '#979797', letterSpacing: 0.028, whiteSpace: 'nowrap' }}>
        {label}
      </span>
      {locked && (
        <span style={{
          ...f,
          fontSize: 14,
          lineHeight: '18px',
          fontWeight: 400,
          letterSpacing: 0.028,
          whiteSpace: 'nowrap',
          color: 'transparent',
          backgroundImage: 'linear-gradient(180deg, #FF6043 13.889%, #A94EB2 62.964%, rgba(78,90,178,0.5) 108.33%)',
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
        }}>
          Soon
        </span>
      )}
    </motion.button>
  )
}

function ExportSlider({
  value, steps, displayValue, onChange, disabled = false,
}: {
  value: number
  steps: number[]
  displayValue: string
  onChange: (value: number) => void
  /** Non-interactive + dimmed — e.g. Lottie ignores quality/frame rate. */
  disabled?: boolean
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const selectedIndex = Math.max(0, steps.indexOf(value))
  const clampedRatio = steps.length > 1 ? selectedIndex / (steps.length - 1) : 0
  const thumbWidth = 11

  const updateFromPointer = (clientX: number) => {
    const track = trackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    const nextRatio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    const index = Math.round(nextRatio * (steps.length - 1))
    onChange(steps[index])
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return
    e.preventDefault()
    updateFromPointer(e.clientX)
    const move = (ev: PointerEvent) => updateFromPointer(ev.clientX)
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <div
      ref={trackRef}
      onPointerDown={handlePointerDown}
      style={{ position: 'relative', width: '100%', height: 34, borderRadius: 8, overflow: 'hidden', background: '#0E0E0F', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1 }}
    >
      <SliderDotGrid offsetX={-16.5} />
      <div style={{
        position: 'absolute',
        left: 0,
        top: -4,
        width: `calc(${clampedRatio} * (100% - ${thumbWidth}px) + ${thumbWidth / 2}px)`,
        height: 42,
        background: '#232323',
        pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute',
        left: `calc(${clampedRatio} * (100% - ${thumbWidth}px))`,
        top: 0,
        width: thumbWidth,
        height: 34,
        borderRadius: 10,
        background: '#565656',
        pointerEvents: 'none',
        zIndex: 1,
      }} />
      <span style={{
        ...f,
        position: 'absolute',
        left: 211,
        top: 8,
        transform: 'translateX(-100%)',
        fontSize: 14,
        fontWeight: 400,
        lineHeight: 'normal',
        color: '#979797',
        textAlign: 'right',
        letterSpacing: 0.028,
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
        zIndex: 2,
      }}>
        {displayValue}
      </span>
    </div>
  )
}
