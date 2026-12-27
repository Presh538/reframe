'use client'

import { useRef, useEffect, useCallback, useState, type ChangeEvent } from 'react'
import { motion } from 'motion/react'
import { useEditorStore, selectSvgReady, liveSvgRef } from '@/lib/store/editor'
import { getPreset } from '@/lib/presets'
import { animatedElements, clearAnimations, computeCycleDuration, hasMeaningfulGroups, sharpenAtRest } from '@/lib/svg/animate'
import { listColors, padFrame, paintArtwork, readFrame, readPaints, setFrame, type Frame, type Paint } from '@/lib/svg/artwork'
import { playbackClock, seekTo } from '@/lib/svg/playback'
import DOMPurify from 'dompurify'
import { parsesAsSvg, readSvgText, wellFormedSvg } from '@/lib/svg/well-formed'
import { validateSvgFile, sanitizeSvgClient, normalizeSvgElement, extractLayerInfo } from '@/lib/svg/sanitize'
import { autoGroupSvg } from '@/lib/svg/autoGroup'
import layoutStyles from './EditorLayout.module.css'
import { useToast } from '@/components/ui/Toast'
import { artworkIdFor } from '@/lib/billing/export-rules'
import { startAfresh } from '@/lib/projects/session'
import { beginFile } from '@/lib/store/latest-file'
import type { SvgLayerInfo } from '@/types'
import { takeIncomingFile } from '@/lib/store/incoming-file'
import { applyAnimationPlan } from '@/lib/custom-animation/apply'
import { markNodes } from '@/lib/custom-animation/scene'
import { partAt, type Part } from '@/lib/custom-animation/parts'
import { useAiStore } from '@/lib/store/ai'
import { keepPlacement } from '@/lib/svg/placement'
import { PartOutlines } from './ai/PartOutlines'

const ZOOM_MIN = 0.1
const ZOOM_MAX = 1        // Cap at 100% — preview fits the SVG at native size
const TOUCH_ZOOM_MAX = 4  // A phone's preview is small, so fingers can go closer
const ZOOM_FACTOR = 1.08  // per scroll tick

const DRAWS = /<(path|rect|circle|ellipse|line|polyline|polygon|text)[\s>/]/i
const NOTHING_IN_IT = 'There are no shapes in this file. It may be cut off, so export it as SVG again and try that one.'
const UNREADABLE = 'This file can’t be read as an SVG. Export it as SVG again and try that one.'

/** `onArrival` is called once a file from another screen has opened, or turned out not to. */
export function PreviewStage({ onArrival }: { onArrival?: () => void }) {
  const containerRef  = useRef<HTMLDivElement>(null)
  const canvasRef     = useRef<HTMLDivElement>(null)   // receives the CSS transform
  const sectionRef    = useRef<HTMLElement>(null)
  const svgRef        = useRef<SVGSVGElement | null>(null)
  const fileInputRef  = useRef<HTMLInputElement>(null)
  const { toast }     = useToast()

  // ── View transform (managed via DOM refs — no React re-render per frame) ──
  const view  = useRef({ zoom: 1, panX: 0, panY: 0 })
  const isPanning   = useRef(false)
  const panStart    = useRef({ x: 0, y: 0 })
  const isSpaceDown = useRef(false)

  // ── Store subscriptions ───────────────────────────────────────
  const svgSource      = useEditorStore(s => s.svgSource)
  const activePresetId = useEditorStore(s => s.activePresetId)
  const customAnimationPlan = useEditorStore(s => s.customAnimationPlan)
  const params         = useEditorStore(s => s.params)
  const artwork        = useEditorStore(s => s.artwork)
  const isPlaying      = useEditorStore(s => s.isPlaying)
  const restartTick    = useEditorStore(s => s.restartTick)
  const svgReady       = useEditorStore(selectSvgReady)
  const viewResetTick  = useEditorStore(s => s.viewResetTick)

  const isPanMode      = useEditorStore(s => s.isPanMode)

  const setSvgSource    = useEditorStore(s => s.setSvgSource)
  const setGroupedSource = useEditorStore(s => s.setGroupedSource)
  const setActivePreset = useEditorStore(s => s.setActivePreset)
  const setArtworkColors  = useEditorStore(s => s.setArtworkColors)
  const setPlaying        = useEditorStore(s => s.setPlaying)
  const setZoom           = useEditorStore(s => s.setZoom)
  const setSvgHasGroups   = useEditorStore(s => s.setSvgHasGroups)
  const svgHasGroups      = useEditorStore(s => s.svgHasGroups)

  const [isDragOver,     setIsDragOver]     = useState(false)
  /** The artwork's width over its height, for the board behind it. */
  const [ratio, setRatio] = useState(1)

  // Always-current refs so effects and timers avoid stale closures
  const paramsRef          = useRef(params)
  const activePresetIdRef  = useRef(activePresetId)
  const customAnimationPlanRef = useRef(customAnimationPlan)
  const isPlayingRef       = useRef(isPlaying)
  const artworkRef         = useRef(artwork)
  paramsRef.current        = params
  activePresetIdRef.current = activePresetId
  customAnimationPlanRef.current = customAnimationPlan
  isPlayingRef.current     = isPlaying
  artworkRef.current       = artwork

  /** Where the file uses which colour, and the frame it came with. */
  const paintsRef = useRef<Paint[]>([])
  const frameRef  = useRef<Frame | null>(null)
  /** The settings the drawing on screen has now. */
  const shownArtworkRef = useRef<typeof artwork | null>(null)

  // Tracks which svgSource string has already been auto-grouped so we never
  // loop: if autoGroupSvg runs and calls setGroupedSource, the effect re-fires with
  // the new source. On that second run this ref matches the original source (not
  // the new one), so we skip auto-grouping and apply the preset normally.
  const autoGroupedSourceRef = useRef<string | null>(null)

  // JS-managed loop restart — fires after the full staggered sequence ends
  const loopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // True once a 'once' sequence has played to its end and auto-stopped.
  // This is the single source of truth the Play handler uses to decide between
  // "replay from frame 0" (finished) and "resume" (manually paused mid-play) —
  // deterministic, instead of inferring intent from animation playState.
  const finishedRef = useRef(false)

  const clearLoopTimer = useCallback(() => {
    if (loopTimerRef.current !== null) {
      clearTimeout(loopTimerRef.current)
      loopTimerRef.current = null
    }
  }, [])

  /**
   * Schedules a clean restart of the current preset once the full staggered
   * sequence has played out.  All elements restart together — no phase drift.
   * Only arms itself when loop mode is 'loop' or 'bounce'.
   */
  const scheduleLoop = useCallback(() => {
    clearLoopTimer()
    if (!svgRef.current) return
    const loop = paramsRef.current.loop
    if (loop === 'once') return

    // Includes the return pass of 'bounce' and 'in-out'. After a pause or a drag
    // along the timeline, only the rest of the play is left to wait for.
    const played = playbackClock(svgRef.current)?.read() ?? 0
    const waitMs = Math.max(0, computeCycleDuration(svgRef.current) - played)

    loopTimerRef.current = setTimeout(() => {
      if (!svgRef.current || !isPlayingRef.current) return
      // CSS animation restart trick — avoids the clear→unanimated-state flash.
      // Briefly set animation to 'none' on each element to reset the iteration
      // counter, force a style recalculation (not a visual repaint), then restore.
      // Since all DOM writes happen in one synchronous JS task the browser never
      // paints the intermediate 'none' state.
      const svgEl = svgRef.current
      const animEls = animatedElements(svgEl)
      const savedAnimations = animEls.map(el => el.style.animation)
      const savedDelays     = animEls.map(el => parseFloat(el.getAttribute('data-rf-delay') ?? '0'))

      animEls.forEach(el => { el.style.animation = 'none' })
      void svgEl.getBoundingClientRect() // force layout flush to reset the animation iteration counter
      animEls.forEach((el, i) => {
        el.style.animation          = savedAnimations[i]
        el.style.animationDelay     = `${savedDelays[i]}s`
        el.style.animationPlayState = 'running'
      })

      // Arm the next loop
      scheduleLoop()
    }, waitMs)
  }, [clearLoopTimer])

  /** Gives the drawing its padding. */
  const showFrame = useCallback((svgEl: SVGSVGElement) => {
    if (!frameRef.current) return
    const frame = padFrame(frameRef.current, artworkRef.current.padding)
    setFrame(svgEl, frame)
    setRatio(frame.width > 0 && frame.height > 0 ? frame.width / frame.height : 1)
  }, [])

  const applyCurrentAnimation = useCallback((svgEl: SVGSVGElement): boolean => {
    // Presets measure the artwork, so padding must not change what they see.
    if (frameRef.current) setFrame(svgEl, frameRef.current)
    try {
      return startAnimation(svgEl)
    } finally {
      showFrame(svgEl)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showFrame])

  const startAnimation = (svgEl: SVGSVGElement): boolean => {
    const customPlan = customAnimationPlanRef.current
    if (customPlan) {
      // Re-injection replaces the DOM, so recreate the deterministic node IDs
      // before applying a plan generated from the same source ordering.
      markNodes(svgEl)
      applyAnimationPlan(svgEl, customPlan, paramsRef.current)
      keepPlacement(svgEl)
      sharpenAtRest(svgEl)
      return true
    }

    const presetId = activePresetIdRef.current
    const preset = presetId ? getPreset(presetId) : null
    if (!preset) return false
    preset.apply(svgEl, paramsRef.current)
    keepPlacement(svgEl)
    sharpenAtRest(svgEl)
    return true
  }

  // ── Apply CSS transform directly to the canvas div ───────────
  const applyTransform = useCallback(() => {
    const el = canvasRef.current
    if (!el) return
    const { zoom, panX, panY } = view.current
    el.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`
  }, [])

  // ── Reset view when store signals it ─────────────────────────
  useEffect(() => {
    view.current = { zoom: 1, panX: 0, panY: 0 }
    applyTransform()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewResetTick])

  // ── Wheel → zoom to cursor ────────────────────────────────────
  useEffect(() => {
    const section = sectionRef.current
    if (!section) return

    const handler = (e: WheelEvent) => {
      // Only zoom when an SVG is loaded
      if (!svgReady) return
      e.preventDefault()

      const rect = section.getBoundingClientRect()
      // Mouse position relative to viewport centre (which is our transform origin)
      const mouseX = e.clientX - rect.left - rect.width  / 2
      const mouseY = e.clientY - rect.top  - rect.height / 2

      const { zoom, panX, panY } = view.current
      const delta    = e.deltaY < 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR
      const newZoom  = Math.min(Math.max(zoom * delta, ZOOM_MIN), ZOOM_MAX)
      const ratio    = newZoom / zoom

      view.current = {
        zoom: newZoom,
        panX: mouseX + (panX - mouseX) * ratio,
        panY: mouseY + (panY - mouseY) * ratio,
      }

      applyTransform()
      setZoom(newZoom)
    }

    section.addEventListener('wheel', handler, { passive: false })
    return () => section.removeEventListener('wheel', handler)
  }, [applyTransform, setZoom, svgReady])

  // ── Fingers → pinch to zoom, drag to look around ──────────────
  // Zoomed out fully the artwork always fits, so it returns to the middle and
  // cannot be lost. There is nothing to drag until it is larger than that.
  const lastTouch = useRef(0)
  useEffect(() => {
    const section = sectionRef.current
    if (!section || !svgReady) return
    const fingers = new Map<number, { x: number; y: number }>()

    /** The middle of the fingers, from the centre of the stage, and how far apart they are. */
    const grip = () => {
      const [a, b = a] = [...fingers.values()]
      const rect = section.getBoundingClientRect()
      return {
        x: (a.x + b.x) / 2 - rect.left - rect.width / 2,
        y: (a.y + b.y) / 2 - rect.top - rect.height / 2,
        apart: Math.hypot(a.x - b.x, a.y - b.y),
      }
    }

    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return
      lastTouch.current = Date.now()
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }
    const move = (e: PointerEvent) => {
      if (!fingers.has(e.pointerId) || fingers.size > 2) return
      const before = grip()
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const after = grip()
      const { zoom, panX, panY } = view.current
      if (fingers.size === 1 && zoom <= 1) return
      const next = before.apart ? Math.min(Math.max(zoom * (after.apart / before.apart), 1), TOUCH_ZOOM_MAX) : zoom
      const limit = (size: number) => (size * (next - 1)) / 2
      const within = (value: number, most: number) => Math.min(Math.max(value, -most), most)
      view.current = {
        zoom: next,
        panX: within(after.x + (panX - before.x) * (next / zoom), limit(section.clientWidth)),
        panY: within(after.y + (panY - before.y) * (next / zoom), limit(section.clientHeight)),
      }
      // Drawn again at the new size when the fingers lift, or it would stay blurred.
      if (canvasRef.current) canvasRef.current.style.willChange = 'transform'
      applyTransform()
      if (next !== zoom) setZoom(next)
    }
    const up = (e: PointerEvent) => {
      if (!fingers.delete(e.pointerId)) return
      lastTouch.current = Date.now()
      if (!fingers.size && view.current.zoom > 1 && canvasRef.current) canvasRef.current.style.willChange = 'auto'
    }
    section.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      section.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [applyTransform, setZoom, svgReady])

  // ── isPanMode → persistent cursor ─────────────────────────────
  useEffect(() => {
    if (!sectionRef.current) return
    if (isPanMode) {
      sectionRef.current.style.cursor = 'grab'
    } else if (!isSpaceDown.current && !isPanning.current) {
      sectionRef.current.style.cursor = ''
    }
  }, [isPanMode])

  // ── Space key → pan cursor ────────────────────────────────────
  // NOTE: we do NOT call e.preventDefault() here so the BottomBar's
  // Space → play/pause handler still fires. The editor is overflow:hidden
  // so no page scroll happens. isSpaceDown still enables Space+drag panning.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' && !e.repeat &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        isSpaceDown.current = true
        if (sectionRef.current) sectionRef.current.style.cursor = 'grab'
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        isSpaceDown.current = false
        if (sectionRef.current && !isPanning.current) {
          // Keep grab cursor if pan mode is still on
          sectionRef.current.style.cursor = isPanMode ? 'grab' : ''
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup',   onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup',   onKeyUp)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPanMode])

  // ── Mouse pan ─────────────────────────────────────────────────
  const onMouseDown = useCallback((e: React.MouseEvent) => {
    if (!svgReady) return
    const isMiddle  = e.button === 1
    const isSpace   = isSpaceDown.current && e.button === 0
    const isPanBtn  = isPanMode && e.button === 0
    if (!isMiddle && !isSpace && !isPanBtn) return
    e.preventDefault()
    isPanning.current = true
    panStart.current  = { x: e.clientX - view.current.panX, y: e.clientY - view.current.panY }
    if (sectionRef.current) sectionRef.current.style.cursor = 'grabbing'
  }, [isPanMode, svgReady])

  // ── Choosing parts ────────────────────────────────────────────
  const [hovered, setHovered] = useState<Part | null>(null)
  const partUnder = (e: React.MouseEvent, inside?: string) =>
    svgRef.current && e.target instanceof Element && svgRef.current.contains(e.target) ? partAt(svgRef.current, e.target, inside) : null
  const canChoose = svgReady && !isPanMode

  /** Browsers repeat a tap as mouse events a moment later. */
  const fromTouch = () => Date.now() - lastTouch.current < 700
  const lastTap = useRef({ at: 0, x: 0, y: 0 })

  const onPartClick = (e: React.MouseEvent) => {
    if (!canChoose || isSpaceDown.current) return
    if (fromTouch()) {
      // Not every phone reports a double tap, so it is recognised here.
      const { at, x, y } = lastTap.current
      const twice = Date.now() - at < 350 && Math.hypot(e.clientX - x, e.clientY - y) < 30
      lastTap.current = { at: twice ? 0 : Date.now(), x: e.clientX, y: e.clientY }
      if (twice) { goInside(e); return }
    } else if (e.detail > 1) return // The second click of a double click goes one level in, below.
    useAiStore.getState().choose(partUnder(e), e.shiftKey || e.metaKey || e.ctrlKey)
  }
  const onPartDoubleClick = (e: React.MouseEvent) => {
    if (canChoose && !isSpaceDown.current && !fromTouch()) goInside(e)
  }
  const goInside = (e: React.MouseEvent) => {
    const part = partUnder(e, useAiStore.getState().parts.at(-1)?.id)
    if (part) useAiStore.getState().choose(part)
  }
  const onPartHover = (e: React.MouseEvent) => {
    const part = canChoose && !fromTouch() && !isPanning.current && !isSpaceDown.current ? partUnder(e) : null
    setHovered(now => (now?.id === part?.id ? now : part))
  }

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isPanning.current) return
    view.current.panX = e.clientX - panStart.current.x
    view.current.panY = e.clientY - panStart.current.y
    applyTransform()
  }, [applyTransform])

  const onMouseUp = useCallback(() => {
    if (!isPanning.current) return
    isPanning.current = false
    if (sectionRef.current) {
      sectionRef.current.style.cursor = (isSpaceDown.current || isPanMode) ? 'grab' : ''
    }
  }, [isPanMode, svgReady])


  // ── SVG injection ─────────────────────────────────────────────
  const injectSvg = useCallback((stored: string) => {
    if (!containerRef.current) return

    // Artwork kept from before uploads were repaired can still need it.
    const source = wellFormedSvg(stored)
    if (!source) { toast(UNREADABLE, 'error'); return }

    // innerHTML injection is far more reliable than DOMParser + appendChild:
    //   • <style> blocks apply correctly (same document context)
    //   • url(#id) references inside <defs> resolve without issues
    //   • No namespace adoption step that can silently drop attributes
    // DOMPurify runs here as a write-site guarantee — callers sanitize upstream
    // too, but keeping it here means future call paths can't accidentally bypass it.
    containerRef.current.innerHTML = DOMPurify.sanitize(source, {
      USE_PROFILES: { svg: true, svgFilters: true },
      ADD_TAGS:     ['style'],
      FORBID_TAGS:  ['script', 'foreignObject', 'iframe', 'embed', 'object'],
    })
    const svgEl = containerRef.current.querySelector('svg') as SVGSVGElement | null
    if (!svgEl) { toast('Could not render SVG', 'error'); return }

    normalizeSvgElement(svgEl)
    svgRef.current = svgEl
    frameRef.current = readFrame(svgEl)
    paintsRef.current = readPaints(svgEl)
  }, [toast])

  // ── Apply preset ──────────────────────────────────────────────
  useEffect(() => {
    if (!svgSource || !containerRef.current) return
    injectSvg(svgSource)
    // Expose the live SVG element via liveSvgRef so export utilities can reach it
    // without a fragile document.querySelector('.rf-preview-container svg') query.
    liveSvgRef.current = svgRef.current

    // Analyse the freshly-injected SVG and update the store so the Groups chip
    // can reflect whether this file actually has animatable <g> elements.
    if (svgRef.current) {
      const hasGroups = hasMeaningfulGroups(svgRef.current)
      setSvgHasGroups(hasGroups)

      // ── Smart auto-grouping ───────────────────────────────────
      // When the SVG has no groups, cluster its direct children
      // into spatial bands so scope:'groups' and stagger presets
      // produce meaningful per-layer animations automatically.
      // Guard with autoGroupedSourceRef so we run exactly once per
      // loaded file and never loop if the auto-grouped SVG itself
      // re-triggers this effect.
      if (!hasGroups && svgSource !== autoGroupedSourceRef.current) {
        autoGroupedSourceRef.current = svgSource   // mark before async to avoid races
        const result = autoGroupSvg(svgRef.current)
        if (result) {
          const layers = extractLayerInfo(svgRef.current)
          setGroupedSource(result.svg, layers)
          toast(`${result.groupCount} animation layers detected`, 'info')
          return   // wait for the next render — preset applied then
        }
      }
    }

    if (svgRef.current) {
      setArtworkColors(listColors(paintsRef.current))
      paintArtwork(paintsRef.current, artworkRef.current.colors)
      showFrame(svgRef.current)
      shownArtworkRef.current = artworkRef.current
    }

    clearLoopTimer()
    if ((!activePresetId && !customAnimationPlan) || !svgRef.current) return
    clearAnimations(svgRef.current)
    try {
      if (!applyCurrentAnimation(svgRef.current)) return
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not apply custom animation', 'error')
      setPlaying(false)
      return
    }
    finishedRef.current = false   // fresh animation — not in the finished state
    setPlaying(true)
    // Arm JS-managed loop restart for 'loop' and 'bounce' modes
    scheduleLoop()
    return () => {
      clearLoopTimer()
      // Clear the shared ref so stale SVG elements are never exported after unmount
      liveSvgRef.current = null
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svgSource, activePresetId, customAnimationPlan, params, injectSvg, setPlaying, setSvgHasGroups, applyCurrentAnimation])

  // ── Background, padding and colours ───────────────────────────
  // Changes the drawing in place and carries on from the same moment. Starting
  // over would show an empty canvas while someone is picking a colour.
  useEffect(() => {
    const svgEl = svgRef.current
    const before = shownArtworkRef.current
    if (!svgEl || !before || before === artwork) return
    shownArtworkRef.current = artwork
    if (before.padding !== artwork.padding) showFrame(svgEl)
    if (before.colors === artwork.colors) return

    const clock = playbackClock(svgEl)
    const at = clock?.read() ?? null
    // Some presets copy a shape's colour when they start.
    clearAnimations(svgEl)
    paintArtwork(paintsRef.current, artwork.colors)
    if (!clock) return
    void svgEl.getBoundingClientRect()
    try {
      if (!applyCurrentAnimation(svgEl)) return
    } catch { return /* it was already refused when it was chosen */ }
    if (!isPlayingRef.current) animatedElements(svgEl).forEach(el => { el.style.animationPlayState = 'paused' })
    // An exit ends on an empty canvas, which hides the new colour.
    const ended = at === null || at >= clock.total
    seekTo(svgEl, !ended ? at : paramsRef.current.direction === 'out' ? 0 : clock.total)
    if (isPlayingRef.current) scheduleLoop()
  }, [artwork, applyCurrentAnimation, scheduleLoop, showFrame])

  // ── Detect animation completion (once mode only) ───────────────
  // For loop/bounce the JS timer handles restart; for 'once' we stop playback.
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const check = () => {
      if (!svgRef.current) return
      if (paramsRef.current.loop !== 'once') return  // loop/bounce handled by JS timer
      const els = animatedElements(svgRef.current)
      if (!els.length) return
      const allDone = els.every(el => el.getAnimations().every(a => a.playState === 'finished' || a.playState === 'idle'))
      if (allDone) {
        finishedRef.current = true   // next Play should replay from frame 0
        setPlaying(false)
      }
    }
    container.addEventListener('animationend', check)
    return () => container.removeEventListener('animationend', check)
  }, [setPlaying])

  // ── Play / pause ──────────────────────────────────────────────
  useEffect(() => {
    if (!svgRef.current) return
    const els = animatedElements(svgRef.current)
    if (isPlaying) {
      // Dragging the timeline back from the end makes it unfinished again, and
      // dragging it to the end finishes it.
      const clock = playbackClock(svgRef.current)
      const now = clock?.read()
      if (clock && now !== null && now !== undefined ? now >= clock.total - 1 : finishedRef.current) {
        // The sequence had played to its end — Play means "replay from frame 0".
        finishedRef.current = false
        if ((activePresetIdRef.current || customAnimationPlanRef.current) && svgRef.current) {
          clearAnimations(svgRef.current)
          // Force a style flush so the cleared (animation removed) state is
          // committed before re-applying. Without this, clearing and re-setting
          // the SAME animation string in one synchronous tick coalesces to "no
          // change", so the browser never restarts the animation and it stays
          // frozen at its finished frame. (scheduleLoop's restart uses the same
          // reflow trick.)
          void svgRef.current.getBoundingClientRect()
          try {
            if (applyCurrentAnimation(svgRef.current)) scheduleLoop()
          } catch (error) {
            toast(error instanceof Error ? error.message : 'Could not replay animation', 'error')
            setPlaying(false)
          }
        }
      } else {
        // Resume from a manual pause (animation still mid-flight).
        els.forEach(el => { el.style.animationPlayState = 'running' })
        // Re-arm loop timer if it was cleared by a pause
        if (paramsRef.current.loop !== 'once' && loopTimerRef.current === null) {
          scheduleLoop()
        }
      }
    } else {
      // Pause: freeze animations and disarm the loop timer so it doesn't fire
      // and restart while the user has explicitly paused.
      clearLoopTimer()
      els.forEach(el => { el.style.animationPlayState = 'paused' })
    }
  }, [isPlaying, scheduleLoop, clearLoopTimer, applyCurrentAnimation, setPlaying, toast])

  // ── Restart button (restartTick increments) ───────────────────
  // Fires when the user presses the Restart button in Timeline.
  // Does a full clear + re-apply so the animation always starts from frame 0,
  // even when params haven't changed (unlike the loop restart trick above).
  useEffect(() => {
    if (!restartTick || !svgRef.current || (!activePresetId && !customAnimationPlan)) return
    clearLoopTimer()
    clearAnimations(svgRef.current)
    // Force a style flush before re-applying — otherwise clearing and re-setting
    // the same animation string in one tick coalesces to "no change" and the
    // browser doesn't restart it (same reason as the Play replay path above).
    void svgRef.current.getBoundingClientRect()
    try {
      if (!applyCurrentAnimation(svgRef.current)) return
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not restart animation', 'error')
      setPlaying(false)
      return
    }
    finishedRef.current = false   // fresh animation — not in the finished state
    setPlaying(true)
    scheduleLoop()
  // restartTick intentionally omitted from dep array — effect is only needed on increment
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartTick])

  // ── File upload ───────────────────────────────────────────────

  // ── Groups scope: warn when the SVG has no <g> elements ───────
  // Dep array = [scope, svgHasGroups, svgSource] so it re-runs:
  //   • when the user switches to 'groups' scope
  //   • when a new SVG is loaded (svgSource changes → svgHasGroups resets to
  //     true via setSvgSource, then the apply effect sets it to the real value)
  // The effect is a no-op for all other param changes (speed, delay, etc.).
  useEffect(() => {
    if (params.scope === 'groups' && !svgHasGroups && svgSource) {
      toast("No groupable layers found — try 'All' or 'Paths' scope", 'info')
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.scope, svgHasGroups, svgSource])

  /** Shows an info toast if the SVG contains <image> elements (raster embeds). */
  const warnIfHasImages = useCallback((svgStr: string) => {
    if (/<image[\s>]/i.test(svgStr)) {
      toast("Contains images — those layers won't animate", 'info')
    }
  }, [toast])

  const handleFile = useCallback(async (file: File) => {
    const validation = validateSvgFile(file)
    if (!validation.ok) {
      toast(validation.error!, 'error')
      return
    }
    const isLatest = beginFile()
    const raw = await readSvgText(file)
    const sanitized = await sanitizeSvgClient(raw)
    const load = (source: string, layers: SvgLayerInfo) => {
      // Checked before anything is replaced, so a bad file never costs the artwork already open.
      if (!parsesAsSvg(source)) { toast(UNREADABLE, 'error'); return }
      if (!DRAWS.test(source)) { toast(NOTHING_IN_IT, 'error'); return }
      startAfresh(artworkIdFor(source, file.name))
      setSvgSource(source, file.name, layers)
      setActivePreset(null)
      toast(`${file.name} loaded`, 'success')
      warnIfHasImages(source)
    }

    // ── Client-side fallback path ─────────────────────────────
    // Used when server validation is unavailable (network error, 413 payload
    // too large from Vercel's 4.5 MB serverless limit, or any 5xx).
    // DOMPurify has already sanitized the SVG above, so this is safe.
    const applyClientSide = () => {
      if (!isLatest()) return
      const doc = new DOMParser().parseFromString(sanitized, 'image/svg+xml')
      const svgEl = doc.querySelector('svg') as SVGSVGElement | null
      if (svgEl) {
        normalizeSvgElement(svgEl)
        load(sanitized, extractLayerInfo(svgEl))
      } else {
        toast(UNREADABLE, 'error')
      }
    }

    try {
      const res = await fetch('/api/validate-svg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ svg: sanitized }),
      })

      if (res.ok) {
        const data = await res.json()
        if (isLatest()) load(data.sanitized, data.layers)
        return
      }

      // 413 = body too large for server validation (Vercel's 4.5 MB limit) →
      // fall back to client-side DOMPurify path so large SVGs still load.
      // 5xx = transient server error → same fallback.
      if (res.status === 413 || res.status >= 500) {
        applyClientSide()
        return
      }

      // Other 4xx = security rejection (forbidden elements, malformed SVG, etc.)
      // Show the server's error message and stop — do NOT bypass validation.
      const data = await res.json().catch(() => ({}))
      toast((data as { error?: string }).error ?? 'Validation failed', 'error')

    } catch {
      // Network error or JSON parse failure → fall back to client-side
      applyClientSide()
    }
  }, [toast, setSvgSource, setActivePreset, warnIfHasImages])

  // A file picked on the home screen arrives here.
  useEffect(() => {
    const file = takeIncomingFile()
    if (file) void handleFile(file).finally(onArrival)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
    e.target.value = ''
  }

  // The whole window takes a dropped file. The start card and the panels lie over
  // the stage, and a file dropped on them would otherwise replace the editor.
  useEffect(() => {
    let depth = 0
    const drag = (by: number) => (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      depth = Math.max(0, depth + by)
      setIsDragOver(depth > 0)
    }
    const onEnter = drag(1), onLeave = drag(-1), onOver = drag(0)
    const onDrop = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      depth = 0
      setIsDragOver(false)
      const file = e.dataTransfer.files[0]
      if (file) void handleFile(file)
    }
    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('dragover', onOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [handleFile])

  return (
    <section
      ref={sectionRef}
      className="absolute inset-0 overflow-hidden"
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
      style={{
        // Both background and outlineColor transition at the same speed — previously
        // the border snapped on/off while the background faded, creating two-speed feedback.
        transition: 'background 0.15s, outline-color 0.15s',
        background: isDragOver ? 'rgba(249,115,22,0.06)' : 'transparent',
        outline: '2px dashed',
        outlineColor: isDragOver ? 'rgba(249,115,22,0.35)' : 'transparent',
        outlineOffset: -8,
        touchAction: 'none',
      }}
    >
      {/* ── Zoomable / pannable canvas ────────────────────────── */}
      <div
        ref={canvasRef}
        className={layoutStyles.canvas}
        style={{
          width: '100%',
          height: '100%',
          transformOrigin: 'center center',
          willChange: 'transform',
        }}
      >
        {svgReady && (
          <div className={layoutStyles.boardArea} aria-hidden="true">
            <div className={layoutStyles.artboard} data-filled={artwork.background !== null || undefined} style={{ '--ratio': ratio, background: artwork.background ?? undefined } as React.CSSProperties} />
          </div>
        )}
        {/* Preview container — always mounted so containerRef is never null
            when the inject useEffect fires after svgSource changes.
            With AnimatePresence mode="wait" the ref would be null during the
            empty-state exit animation, causing silent injection failures.     */}
        <div
          ref={containerRef}
          className={`rf-preview-container flex items-center justify-center ${layoutStyles.stage}`}
          onClick={onPartClick}
          onDoubleClick={onPartDoubleClick}
          onMouseMove={onPartHover}
          onMouseLeave={() => setHovered(null)}
          data-filled={artwork.background !== null || undefined}
          style={{
            '--ratio': ratio,
            overflow: 'hidden',
            // pointer-events: auto only when an SVG is loaded and we're not panning
            cursor: canChoose ? (hovered ? 'pointer' : 'default') : undefined,
          } as React.CSSProperties}
        />

      </div>

      {canChoose && <PartOutlines hovered={hovered} />}

      <input
        ref={fileInputRef}
        type="file"
        accept=".svg,image/svg+xml"
        className="hidden"
        onChange={onInputChange}
      />
    </section>
  )
}
