import {
  ArrowClockwiseIcon,
  ArrowLineRightIcon,
  ArrowLineUpIcon,
  ArrowRightIcon,
  ArrowsOutLineVerticalIcon,
  BalloonIcon,
  BasketballIcon,
  BellRingingIcon,
  BroadcastIcon,
  CellSignalHighIcon,
  CheckCircleIcon,
  CircleDashedIcon,
  CircleNotchIcon,
  CirclesThreeIcon,
  CloudFogIcon,
  ConfettiIcon,
  CursorTextIcon,
  DropIcon,
  FlipHorizontalIcon,
  HeartbeatIcon,
  LightbulbIcon,
  MagnifyingGlassPlusIcon,
  MountainsIcon,
  PaintBucketIcon,
  PaletteIcon,
  ParallelogramIcon,
  PathIcon,
  ScribbleIcon,
  SquareHalfBottomIcon,
  StarFourIcon,
  StepsIcon,
  TextAlignLeftIcon,
  VibrateIcon,
  VolleyballIcon,
  WavesIcon,
} from '@phosphor-icons/react/ssr'
import type { Icon } from '@phosphor-icons/react'
import m from './PresetIcon.module.css'

/**
 * One icon per preset. Each acts out what its preset does while the row
 * holding it (`data-icon-row`) is pointed at or focused. Entrances play once;
 * presets that never stop keep going.
 */
const ICONS: Record<string, [Icon, string]> = {
  // ── Logo ──
  'draw-on': [ScribbleIcon, m.wipeRight],
  'fade-up-scale': [ArrowLineUpIcon, m.rise],
  'bounce-in': [BasketballIcon, m.drop],
  'blur-rise': [CloudFogIcon, m.blurRise],
  'skew-reveal': [ParallelogramIcon, m.skew],
  'fill-reveal': [SquareHalfBottomIcon, m.wipeRight],
  'slide-in': [ArrowLineRightIcon, m.fromLeft],
  'zoom-in': [MagnifyingGlassPlusIcon, m.zoom],
  'cascade': [StepsIcon, m.wipeDown],

  // ── Icon ──
  'wiggle': [VibrateIcon, m.wiggle],
  'pulse-breathe': [HeartbeatIcon, m.breathe],
  'spin-loop': [ArrowClockwiseIcon, m.spin],
  'path-in': [PathIcon, m.wipeRight],
  'pop-settle': [StarFourIcon, m.pop],
  'tada': [ConfettiIcon, m.tada],
  'bounce-loop': [VolleyballIcon, m.bounce],
  'flip': [FlipHorizontalIcon, m.flip],
  'glow-pulse': [LightbulbIcon, m.glow],
  'color-pop': [PaintBucketIcon, m.colorPop],

  // ── Illustration ──
  'float-loop': [BalloonIcon, m.float],
  'shake': [BellRingingIcon, m.shake],
  'wave-path': [WavesIcon, m.sway],
  'scale-stagger': [CirclesThreeIcon, m.pop],
  'parallax-drift': [MountainsIcon, m.drift],
  'liquid-morph': [DropIcon, m.morph],
  'hue-sweep': [PaletteIcon, m.hue],
  'stagger-reveal': [TextAlignLeftIcon, m.wipeDown],

  // ── UI ──
  'checkmark-draw': [CheckCircleIcon, m.wipeRight],
  'loading-spin': [CircleNotchIcon, m.spin],
  'arrow-slide-in': [ArrowRightIcon, m.fromLeft],
  'typewriter': [CursorTextIcon, m.caret],
  'elastic-unfold': [ArrowsOutLineVerticalIcon, m.unfold],
  'progress-fill': [CellSignalHighIcon, m.wipeRight],
  'ping': [BroadcastIcon, m.ping],
  'fade-blur': [CircleDashedIcon, m.focus],
}

export function PresetIcon({ id }: { id: string }) {
  const [Glyph, motion] = ICONS[id] ?? [ArrowRightIcon, m.fromLeft]
  return <Glyph className={`${m.icon} ${motion}`} size={16} aria-hidden="true" />
}
