/**
 * GIF Exporter — parallel three-phase pipeline
 *
 * Phase 1 – Serialise (sync, ~0 ms/frame):
 *   Step the SVG through time and serialise each frozen state as an SVG
 *   string. stepToTime() writes inline styles synchronously; XMLSerializer
 *   reads inline styles directly — no repaint / rAF wait needed.
 *
 * Phase 2 – Render (parallel, ~max_single_load instead of sum_all_loads):
 *   Launch all SVG-string → canvas conversions with Promise.all so every
 *   image loads concurrently. Each frame is supersampled at 3× (rendered to
 *   a 3W×3H canvas with high-quality smoothing, then downscaled to W×H) so
 *   the browser's bicubic filter produces crisp, anti-aliased edges. The hi-res
 *   canvas backing store is released immediately after downscaling to cap RAM.
 *
 * Phase 3 – Encode (global palette from 16 sample frames, quality 1 = maximum):
 *   Build a composite palette from up to 16 evenly-spaced frames at NeuQuant
 *   quality 1 (absolute maximum — samples every pixel), then encode every frame
 *   using that global palette. setTransparent marks chroma-key pixels transparent.
 *
 * Transparency:
 *   GIF supports only 1-bit transparency. We use a chroma-key approach:
 *   - Transparent SVG areas → magenta (#FF00FF) in the canvas pixel walk.
 *   - setTransparent(CHROMA_KEY_NUM) marks that palette entry as transparent.
 *   - Drawing on a CLEAR canvas (not pre-filled with magenta) ensures
 *     anti-aliased edges composite against nothing, not against magenta,
 *     so there is no pink fringe on SVG artwork edges.
 */

import { stepToTime, restorePlayback, computeCycleDuration } from '@/lib/svg/animate'

// GIFEncoder is the low-level encoder from the gif.js npm package.
// Required directly from src/ to bypass the package's "browser" field,
// which maps require('gif.js') → dist/gif.js (the worker-based GIF class).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const getEncoder = (): (new (w: number, h: number) => GifEncoderInstance) | null =>
  typeof window !== 'undefined' ? require('gif.js/src/GIFEncoder.js') : null

interface GifEncoderInstance {
  writeHeader(): void
  setRepeat(n: number): void
  setDelay(ms: number): void
  setQuality(q: number): void
  setTransparent(color: number | null): void
  /** Pass a pre-built 768-byte RGB palette; all frames skip per-frame NeuQuant. */
  setGlobalPalette(palette: Uint8Array): void
  addFrame(data: Uint8ClampedArray): void
  finish(): void
  stream(): { pages: Uint8Array[]; cursor: number }
  /** The 768-byte RGB palette built by NeuQuant after the first addFrame call. */
  colorTab: Uint8Array | null
  // Internals used by installPaletteCache.
  pixels: Uint8Array | null
  indexedPixels: Uint8Array
  usedEntry: boolean[]
  indexPixels: () => void
  findClosestRGB: (r: number, g: number, b: number, used?: boolean) => number
}

/**
 * Memoises colour -> palette index for an encoder with a fixed palette.
 *
 * With a global palette gif.js maps every pixel by scanning all 256 entries:
 * a 900x900 frame is ~200M distance checks, and a 6 s export repeats that for
 * ~145 frames on the main thread -- the bulk of GIF export time. SVG frames
 * hold a few thousand distinct colours at most (flat fills plus anti-aliased
 * edges), so each colour only needs to be resolved once per export. The
 * result is identical; only the repeated searches are skipped.
 */
function installPaletteCache(encoder: GifEncoderInstance): void {
  const cache = new Map<number, number>()
  encoder.indexPixels = function (this: GifEncoderInstance) {
    const px = this.pixels!
    const count = px.length / 3
    const out = new Uint8Array(count)
    for (let j = 0, k = 0; j < count; j++, k += 3) {
      const key = (px[k] << 16) | (px[k + 1] << 8) | px[k + 2]
      let index = cache.get(key)
      if (index === undefined) {
        index = this.findClosestRGB(px[k], px[k + 1], px[k + 2])
        cache.set(key, index)
      }
      this.usedEntry[index] = true
      out[j] = index
    }
    this.indexedPixels = out
  }
}

// ── Config ────────────────────────────────────────────────────

const FPS           = 24          // Film-standard cadence — motion is smooth rather than stuttery
import { watermarkFrames } from './watermark'

const MAX_EXPORT_PX = 900         // Scale the longest edge to this — crisp for GIF without OOM risk
const MAX_FRAMES    = 144         // 24 fps × 6 s hard cap
const SUPERSAMPLE   = 3           // Render at up to 3× then downscale — bicubic filter eliminates aliasing
const MAX_SS_PX     = 1800        // Hard cap on hi-res canvas edge — prevents OOM on tiny SVGs scaled up
const BATCH_SIZE    = 8           // Frames rendered in parallel per batch — limits peak canvas RAM
const PROBE_MAX_PX  = 2_000_000   // Pixel budget for the palette-learning composite

// Chroma key — fully-saturated magenta is vanishingly unlikely in real SVGs.
const CHROMA_KEY_NUM = 0xFF00FF

// ── Public API ────────────────────────────────────────────────

export interface GifExportOptions {
  svgEl: SVGSVGElement
  onProgress?: (pct: number) => void
  /** Background colour, or 'transparent' (default) for a transparent GIF. */
  background?: string | 'transparent'
  /**
   * Frames per second (default 24). Clamped 1–60.
   * Higher fps = smoother motion, larger file size.
   */
  fps?: number
  /**
   * Export quality 1–100 (default 95). Maps to GIF NeuQuant quality:
   * 100 % → encoder quality 1 (max, every pixel sampled).
   * Lower values reduce palette accuracy and file size.
   */
  quality?: number
  /** Burn the free-tier mark into every frame. */
  watermark?: boolean
}

export async function exportGif(opts: GifExportOptions): Promise<Blob> {
  const { svgEl, onProgress, background = 'transparent', fps: fpsProp, quality: qualityProp, watermark } = opts

  // Dynamic fps with hard clamp
  const fpsToUse   = Math.max(1, Math.min(60, fpsProp ?? FPS))
  // Quality 10–100 → resolution scale fraction (1.0 = full MAX_EXPORT_PX).
  const qFraction  = Math.max(0.1, Math.min(1, (qualityProp ?? 100) / 100))
  // Map user quality (10-100) → GIF NeuQuant quality (1-10), inverted (1 = best).
  // 100 % → 1 (every pixel sampled), 10 % → 10 (coarsest palette).
  const gifQuality = Math.max(1, Math.min(10, Math.round(11 - qFraction * 10)))

  const vb   = svgEl.viewBox?.baseVal
  const srcW = vb?.width  ?? svgEl.clientWidth  ?? 400
  const srcH = vb?.height ?? svgEl.clientHeight ?? 400
  // Target longest edge scales with quality: 100 % → MAX_EXPORT_PX, 10 % → 10 %.
  // Small-viewBox icons still scale UP to the target so they aren't pixelated
  // at full quality, while low quality yields a genuinely smaller file.
  const targetEdge = Math.max(16, Math.round(MAX_EXPORT_PX * qFraction))
  const scale = targetEdge / Math.max(srcW, srcH)
  const W = Math.max(1, Math.round(srcW * scale))
  const H = Math.max(1, Math.round(srcH * scale))

  const duration   = computeCycleDuration(svgEl) / 1000
  // Cap at 8 s regardless of fps to prevent runaway file sizes
  const maxFrames  = Math.min(Math.ceil(fpsToUse * 8), 600)
  const frameCount = Math.min(Math.ceil(duration * fpsToUse), maxFrames)
  const frameDelay = Math.round(1000 / fpsToUse)

  // ── Phase 1: Serialise all frames (synchronous, no waits) ───

  const svgStrings: string[] = []

  for (let i = 0; i <= frameCount; i++) {
    const t = (i / frameCount) * duration
    stepToTime(svgEl, t)
    svgEl.setAttribute('width',  String(W))
    svgEl.setAttribute('height', String(H))
    svgStrings.push(new XMLSerializer().serializeToString(svgEl))
    svgEl.removeAttribute('width')
    svgEl.removeAttribute('height')
    onProgress?.(Math.round((i / frameCount) * 30))
  }

  restorePlayback(svgEl)

  // ── Phase 2: Render SVG strings → canvases in batches ──────

  const transparent = background === 'transparent'
  // Render in batches — launching all frames simultaneously via Promise.all
  // is catastrophic for small SVGs scaled up (e.g. 24px icon → 900px export
  // → 2700×2700 hi-res canvas × 144 frames ≈ 7 GB in memory at once → tab crash).
  const canvases: Array<HTMLCanvasElement | null> = []
  for (let b = 0; b < svgStrings.length; b += BATCH_SIZE) {
    const batch = svgStrings.slice(b, b + BATCH_SIZE)
    const results = await Promise.all(
      batch.map(svg => svgStringToCanvas(svg, W, H, transparent, background))
    )
    canvases.push(...results)
    // Update progress through the render phase (32–70 %)
    onProgress?.(32 + Math.round((canvases.length / svgStrings.length) * 38))
    await yieldToMain()
  }

  const frames = canvases.filter((c): c is HTMLCanvasElement => c !== null)

  if (frames.length === 0) {
    throw new Error('No frames captured — the SVG may not render as a standalone image')
  }

  // Stamped before encoding so the mark is part of the pixels, not an overlay.
  if (watermark) await watermarkFrames(frames)

  // Chroma-keyed only after the watermark: the mark is translucent, and
  // stamping it onto frames already filled with opaque magenta turned it pink.
  if (transparent) for (const frame of frames) applyChromaKey(frame)

  // ── Phase 3: Encode ──────────────────────────────────────────

  onProgress?.(70)

  const blob = await encodeGif(frames, frameDelay, W, H, transparent ? null : background, gifQuality, (p) => {
    onProgress?.(70 + Math.round(p * 30))
  })

  return blob
}

// ── Internal helpers ──────────────────────────────────────────

/**
 * Hands the main thread back so the browser can paint.
 *
 * scheduler.yield() resumes with priority over other pending work, so a long
 * loop broken up with it keeps its place in the queue instead of going to the
 * back on every iteration. setTimeout is the fallback, and is clamped to ~4ms,
 * which is why the encode loop yields on an interval rather than every frame.
 */
type Scheduler = { yield?: () => Promise<void> }

function yieldToMain(): Promise<void> {
  const scheduler = (globalThis as { scheduler?: Scheduler }).scheduler
  if (typeof scheduler?.yield === 'function') return scheduler.yield()
  return new Promise(r => setTimeout(r, 0))
}

/**
 * Converts a serialised SVG string to a canvas at the target dimensions.
 *
 * Supersampling (SUPERSAMPLE ×):
 *   The SVG is drawn onto a (SS×W) × (SS×H) canvas with high-quality smoothing
 *   enabled, then downscaled onto the W × H output canvas. The browser's
 *   bicubic/lanczos filter smooths diagonal edges and curves — effectively
 *   multiplying perceived sharpness before the GIF encoder sees any pixels.
 *   The hi-res canvas backing store is freed immediately after the downscale
 *   (canvas.width = 0) to avoid accumulating multi-GB of off-screen pixel data.
 *
 * Transparent mode (transparent=true):
 *   Draws on a CLEAR hi-res canvas so SVG edges composite against nothing
 *   (not against magenta), preventing pink fringing. The frame keeps its
 *   alpha here; applyChromaKey flattens it after the watermark is stamped.
 *
 * Solid mode (transparent=false):
 *   Fills hi-res canvas with the background colour then draws the SVG on top
 *   before downscaling.
 */
function svgStringToCanvas(
  svgString: string,
  W: number,
  H: number,
  transparent: boolean,
  background: string | 'transparent',
): Promise<HTMLCanvasElement | null> {
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(null), 8000)

    try {
      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
      const url  = URL.createObjectURL(blob)
      const img  = new Image()

      img.onload = () => {
        clearTimeout(timer)

        // ── Step 1: render at SUPERSAMPLE× resolution ───────────
        // Adaptive SS: never let the hi-res canvas exceed MAX_SS_PX on any edge.
        // A 900px output with SS=3 → 2700px hi-res, which is fine.
        // But if the output were 300px (tall narrow SVG), SS=3 → 900px — also fine.
        // The cap matters when MAX_EXPORT_PX is large; clamp SS to keep RAM safe.
        const SS    = Math.max(1, Math.min(SUPERSAMPLE, Math.floor(MAX_SS_PX / Math.max(W, H))))
        const hiRes = document.createElement('canvas')
        hiRes.width  = W * SS
        hiRes.height = H * SS
        const hiCtx = hiRes.getContext('2d')!
        hiCtx.imageSmoothingEnabled  = true
        hiCtx.imageSmoothingQuality  = 'high'

        if (!transparent) {
          hiCtx.fillStyle = background as string
          hiCtx.fillRect(0, 0, W * SS, H * SS)
        }
        // Browsers scale SVG images smoothly at any drawImage size regardless
        // of the width/height attributes baked into the serialised SVG string.
        hiCtx.drawImage(img, 0, 0, W * SS, H * SS)

        // ── Step 2: downscale to output canvas ──────────────────
        // High-quality bicubic filter applied during the downscale smooths all
        // edges and curves — aliasing is eliminated before encoding.
        const canvas = document.createElement('canvas')
        canvas.width  = W
        canvas.height = H
        const ctx = canvas.getContext('2d', { willReadFrequently: transparent })!
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(hiRes, 0, 0, W, H)

        // Release the hi-res backing store immediately — don't let SS²×frames
        // worth of pixel data accumulate while the rest of the batch finishes.
        hiRes.width  = 0
        hiRes.height = 0

        URL.revokeObjectURL(url)
        resolve(canvas)
      }

      img.onerror = () => {
        clearTimeout(timer)
        URL.revokeObjectURL(url)
        resolve(null)
      }

      img.src = url
    } catch {
      clearTimeout(timer)
      resolve(null)
    }
  })
}

/**
 * Flattens a frame for GIF's 1-bit transparency, in place: pixels under
 * alpha 128 become the opaque chroma key (#FF00FF), which the encoder marks
 * as the transparent index; everything else is forced fully opaque.
 */
function applyChromaKey(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const id = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const d  = id.data
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) {
      d[i]     = 0xFF
      d[i + 1] = 0x00
      d[i + 2] = 0xFF
    }
    d[i + 3] = 0xFF
  }
  ctx.putImageData(id, 0, 0)
}

/**
 * The pixels that are not `color`. It has its own place in the palette, and
 * mostly empty frames would otherwise spend the palette on it and leave
 * gradients in the artwork with visible steps.
 */
function withoutColor({ data, width, height }: ImageData, color: number): Pick<ImageData, 'data' | 'width' | 'height'> {
  const kept = new Uint8ClampedArray(data.length)
  let length = 0
  for (let i = 0; i < data.length; i += 4) {
    if (((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]) === color) continue
    kept.set(data.subarray(i, i + 4), length)
    length += 4
  }
  const rows = Math.floor(length / 4 / width)
  // Too little artwork to learn from.
  return rows < 4 ? { data, width, height } : { data: kept.slice(0, rows * width * 4), width, height: rows }
}

/**
 * Encodes captured canvas frames into a GIF Blob.
 *
 * A composite global palette is built from up to 16 evenly-spaced sample
 * frames tiled into one canvas. Running NeuQuant over combined pixels gives a palette that represents the full animation
 * colour space, not just a single frame. Magenta (#FF00FF) is then injected
 * at index 255 before the palette is locked, guaranteeing that
 * setTransparent(CHROMA_KEY_NUM) finds an exact-distance-0 match — no luck
 * needed.
 *
 * With a solid background, that colour takes the place of magenta, so a brand
 * colour comes out exactly as it was chosen.
 */
async function encodeGif(
  frames: HTMLCanvasElement[],
  delay: number,
  W: number,
  H: number,
  /** The solid background, or null for a transparent GIF. */
  background: string | null,
  quality: number,
  onProgress?: (pct: number) => void,
): Promise<Blob> {
  const GIFEncoder = getEncoder()
  if (!GIFEncoder) throw new Error('GIFEncoder not available in this environment')

  const encoder = new GIFEncoder(W, H)
  encoder.writeHeader()
  encoder.setRepeat(0)
  encoder.setDelay(delay)
  // Build a representative palette by tiling multiple evenly-spaced frames
  // into a single composite canvas, then running NeuQuant once over all of
  // them. Spatial layout doesn't affect quality — NeuQuant only sees colours.
  //
  // Why multiple frames instead of just the mid-frame?
  //   A single-frame palette misses colours that are vivid in other parts of
  //   the animation. Blues, greens, etc. that peak at frame 3 but are muted
  //   at frame 12 (mid) won't get palette entries → they map to the nearest
  //   neighbour → colour shift in the exported GIF.
  //
  // Why not per-frame NeuQuant + setTransparent?
  //   setTransparent calls findClosest(magenta, used=true). "used=true" means
  //   it only searches entries NeuQuant actually assigned pixels to. If the
  //   nearest palette entry to magenta isn't marked "used" (reproducible edge
  //   case), findClosest silently returns index 0 — wrong colour becomes
  //   "transparent" and magenta stays solid.
  //
  // With a composite palette + magenta guaranteed at index 255:
  //   findClosest(0xFF00FF) finds index 255 with distance=0. No luck needed.

  // Pick up to 4 evenly-spaced sample frames; always include the last frame
  // so late-appearing colours are represented.
  const sampleCount = Math.min(16, frames.length)
  const stride = Math.max(1, Math.floor((frames.length - 1) / Math.max(1, sampleCount - 1)))
  const sampleIndices: number[] = []
  for (let s = 0; s < sampleCount; s++) {
    sampleIndices.push(Math.min(s * stride, frames.length - 1))
  }
  sampleIndices[sampleIndices.length - 1] = frames.length - 1

  // Tile samples: up to 4 cols × 4 rows (covers 16 samples). Each tile is
  // shrunk so the composite stays under PROBE_MAX_PX: NeuQuant at quality 1
  // learns from every pixel, and 16 full 900px frames is 13M of them. The
  // shrink is nearest-neighbour, which drops pixels rather than blending
  // them, so every colour the palette sees is one the frames really contain.
  const cols   = Math.min(sampleCount, 4)
  const rows   = Math.ceil(sampleCount / cols)
  const shrink = Math.min(1, Math.sqrt(PROBE_MAX_PX / (W * H * cols * rows)))
  const tW     = Math.max(1, Math.round(W * shrink))
  const tH     = Math.max(1, Math.round(H * shrink))
  const tiled  = document.createElement('canvas')
  tiled.width  = tW * cols
  tiled.height = tH * rows
  const tCtx   = tiled.getContext('2d')!
  tCtx.imageSmoothingEnabled = false
  sampleIndices.forEach((idx, n) => {
    tCtx.drawImage(frames[idx], (n % cols) * tW, Math.floor(n / cols) * tH, tW, tH)
  })

  // Index 255 holds the colour that has to be exact: the background, or the
  // magenta that stands for transparent.
  const exact = background ? parseInt(background.slice(1), 16) : CHROMA_KEY_NUM
  const lesson = withoutColor(tCtx.getImageData(0, 0, tiled.width, tiled.height), exact)
  const probe = new GIFEncoder(lesson.width, lesson.height)
  probe.writeHeader()
  // Palette accuracy scales with the user's quality setting (1 = best).
  probe.setQuality(quality)
  probe.addFrame(lesson.data)

  if (probe.colorTab) {
    const palette = probe.colorTab.slice() // clone — don't mutate the probe
    palette[765] = exact >> 16
    palette[766] = (exact >> 8) & 0xFF
    palette[767] = exact & 0xFF
    encoder.setGlobalPalette(palette)
    installPaletteCache(encoder)
  } else {
    // Fallback: per-frame NeuQuant (colour may drift but at least renders)
    encoder.setQuality(quality)
  }
  if (!background) encoder.setTransparent(CHROMA_KEY_NUM)

  // One yield to flush the progress bar update to React before the encode loop.
  await yieldToMain()

  // addFrame quantises and LZW-encodes synchronously, so encoding every frame
  // in one pass blocks the main thread for the whole export -- long enough that
  // the progress bar cannot paint the numbers it is being given, which is what
  // made the UI look frozen. Yielding on an interval lets the browser paint
  // between frames; the interval keeps the cost of yielding itself small when a
  // frame encodes quickly.
  let lastYield = performance.now()
  for (let i = 0; i < frames.length; i++) {
    const ctx = frames[i].getContext('2d')!
    encoder.addFrame(ctx.getImageData(0, 0, W, H).data)
    onProgress?.((i + 1) / frames.length)

    // Release the canvas as soon as it is encoded: its backing store is
    // W x H x 4 bytes, and holding every frame until the end is what pushes
    // large exports towards the memory ceiling.
    frames[i].width = 0
    frames[i].height = 0

    // Only yield when there is something to paint. Background tabs clamp
    // setTimeout to about a second, so yielding in a hidden tab would trade a
    // freeze nobody can see for an export that takes minutes longer.
    if (document.visibilityState === 'visible' && performance.now() - lastYield > 32) {
      await yieldToMain()
      lastYield = performance.now()
    }
  }

  encoder.finish()

  const stream   = encoder.stream()
  const { pages, cursor } = stream
  const pageSize = (stream.constructor as unknown as { pageSize: number }).pageSize
  const totalLen = (pages.length - 1) * pageSize + cursor
  const out      = new Uint8Array(totalLen)
  let offset     = 0
  pages.forEach((page: Uint8Array, i: number) => {
    const len = i === pages.length - 1 ? cursor : pageSize
    out.set(page.subarray(0, len), offset)
    offset += len
  })

  return new Blob([out], { type: 'image/gif' })
}
