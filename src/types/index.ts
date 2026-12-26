// ── Easing ────────────────────────────────────────────────────
export type EasingType =
  | 'linear'
  | 'ease'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'spring'
  | 'back'
  | 'snappy'

/** Maps EasingType to CSS timing-function values */
export const EASING_CSS: Record<EasingType, string> = {
  'linear':      'linear',
  'ease':        'ease',
  'ease-in':     'ease-in',
  'ease-out':    'ease-out',
  'ease-in-out': 'ease-in-out',
  'spring':      'cubic-bezier(0.34, 1.56, 0.64, 1)',
  'back':        'cubic-bezier(0.36, 0, 0.66, -0.56)',
  'snappy':      'cubic-bezier(0.2, 0, 0, 1)',
}

// ── Animation parameters ──────────────────────────────────────
export interface AnimParams {
  /** Playback speed multiplier (0.25 – 4) */
  speed: number
  /** Pre-animation delay in seconds (0 – 2) */
  delay: number
  /** Iteration behaviour */
  loop: 'once' | 'loop' | 'bounce'
  /** Animation direction */
  direction: 'in' | 'out' | 'in-out'
  /** Which SVG elements to animate */
  scope: 'all' | 'groups' | 'paths'
  /** CSS timing function for the animation */
  easing: EasingType
}

export const DEFAULT_PARAMS: AnimParams = {
  speed: 1,
  delay: 0,
  loop: 'once',
  direction: 'in',
  scope: 'all',
  easing: 'ease-in-out',
}

// ── Artwork settings ──────────────────────────────────────────
/** Laid over the uploaded file, which itself never changes. */
export interface ArtworkSettings {
  /** #rrggbb, or null for transparent */
  background: string | null
  /** Space around the artwork, as a percentage of its longer side (0 – 50) */
  padding: number
  /** From a colour in the file to the one shown instead, both #rrggbb */
  colors: Record<string, string>
}

export const DEFAULT_ARTWORK: ArtworkSettings = { background: null, padding: 0, colors: {} }

// ── Preset ────────────────────────────────────────────────────
export type PresetCategory = 'Logo' | 'Icon' | 'Illustration' | 'UI' | 'Premium'
export type ExportFormat = 'gif' | 'webm' | 'lottie' | 'svg' | 'css' | 'embed'

export interface Preset {
  id: string
  name: string
  category: PresetCategory
  icon: string
  /** Pro-only preset */
  pro: boolean
  /** Base animation duration in seconds at 1× speed */
  baseDuration: number
  description: string
  apply: (svgEl: SVGSVGElement, params: AnimParams) => void
}

// ── SVG layer metadata ────────────────────────────────────────
export interface SvgLayerInfo {
  groups: number
  paths: number
  shapes: number
  total: number
  hasText: boolean
  viewBox: { width: number; height: number }
}

// ── Editor state ──────────────────────────────────────────────
export interface EditorState {
  /** Raw sanitized SVG string */
  svgSource: string | null
  /** Original file name */
  svgFileName: string
  /** Parsed layer metadata */
  svgLayers: SvgLayerInfo | null
  /** Which project this is, for Project Passes. Set on upload; edits keep it. */
  artworkId: string | null
  /** Active preset id */
  activePresetId: string | null
  /** Schema-validated AI motion plan; mutually exclusive with activePresetId */
  customAnimationPlan: import('@/lib/custom-animation/schema').AnimationPlan | null
  /** Tweak params */
  params: AnimParams
  /** Background, padding and colours */
  artwork: ArtworkSettings
  /** The colours in the uploaded file, most used first. Read from the drawing on screen. */
  artworkColors: string[]
  /** Selected export format */
  format: ExportFormat
  /** Whether the preview animation is playing */
  isPlaying: boolean
  /** Whether the current SVG has been fragmented into individually animatable elements */
  isFragmented: boolean
  /** Canvas zoom level (1 = 100%) */
  zoom: number
  /** Increments each time resetView is called — PreviewStage watches this to reset pan */
  viewResetTick: number
  /** Increments each time restartAnimation is called — PreviewStage watches this for hard restarts */
  restartTick: number
  /** Whether the hand / pan tool is locked on */
  isPanMode: boolean
  /**
   * Whether the currently loaded SVG has at least one meaningful <g> group
   * (opacity > 0.5, not a decorative overlay). Computed after each SVG inject.
   * Drives the Groups chip state in RightControlsPanel.
   */
  svgHasGroups: boolean
  /** Export state */
  export: {
    isRunning: boolean
    progress: number
    error: string | null
  }
}

// ── API responses ─────────────────────────────────────────────
export interface ValidateSvgResponse {
  valid: boolean
  sanitized: string
  layers: SvgLayerInfo
  warnings: string[]
}

export interface ApiError {
  error: string
  code?: string
}
