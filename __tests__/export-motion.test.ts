import { buildCssPage, formatKeyframes } from '@/lib/export/css'
import { cycleKeyframes, parseKeyframes, reverseEasing } from '@/lib/export/loop'
import { appendShape, decompose, describeLottieLosses, gradientValues, placeGradient, svgDToLottieBeziers, toLottieOrder, tokenizePath, type ShapeRun } from '@/lib/export/lottie'
import { animationDirection, iterationCount } from '@/lib/svg/animate'
import { DEFAULT_PARAMS } from '@/types'

const FADE = [{ offset: 0, body: 'opacity: 0' }, { offset: 1, body: 'opacity: 1' }]
const offsets = (css: string) => [...css.matchAll(/([\d.]+)% \{/g)].map(m => Number(m[1]))
const opacities = (css: string) => [...css.matchAll(/opacity: ([\d.]+)/g)].map(m => Number(m[1]))

describe('Looping SVG export', () => {
  test('reads grouped selectors, from/to and nested parentheses', () => {
    const frames = parseKeyframes(`
      @keyframes rf-a { 0%,100% { transform: scale(1) } 50% { transform: translate(calc(1px * 2), 0); } }
      @keyframes rf-b { from { opacity: 0 } to { opacity: 1 } }`)
    expect(frames.get('rf-a')!.map(f => f.offset)).toEqual([0, 0.5, 1])
    expect(frames.get('rf-a')![1].body).toBe('transform: translate(calc(1px * 2), 0)')
    expect(frames.get('rf-b')!.map(f => f.offset)).toEqual([0, 1])
  })

  test('a staggered element holds before and after its own pass', () => {
    const css = cycleKeyframes('x', FADE, { duration: 1, delay: 0.5, iterations: 1, direction: 'normal', easing: 'ease' }, 2)
    expect(offsets(css)).toEqual([0, 25, 75, 100])
    expect(opacities(css)).toEqual([0, 0, 1, 1])
  })

  test('bounce goes out and comes back inside one cycle', () => {
    const css = cycleKeyframes('x', FADE, { duration: 1, delay: 0, iterations: 2, direction: 'alternate', easing: 'ease-in' }, 2)
    expect(offsets(css)).toEqual([0, 50, 100])
    expect(opacities(css)).toEqual([0, 1, 0])
    // The way back uses the curve in reverse.
    expect(css).toContain('50% { opacity: 1; animation-timing-function: cubic-bezier(0, 0, 0.58, 1) }')
  })

  test('fills in the resting opacity where the last frame leaves it out', () => {
    const css = cycleKeyframes('x', [FADE[0], { offset: 1, body: 'transform: none' }],
      { duration: 1, delay: 0, iterations: 1, direction: 'normal', easing: 'linear' }, 2, 0.4)
    expect(opacities(css)).toEqual([0, 0.4, 0.4])
  })

  test('reversing a curve twice gives it back', () => {
    expect(reverseEasing(reverseEasing('cubic-bezier(0.2, 0, 0, 1)'))).toBe('cubic-bezier(0.2, 0, 0, 1)')
    expect(reverseEasing('linear')).toBe('linear')
  })

  test('in-out makes the return pass when looped as well', () => {
    const params = { ...DEFAULT_PARAMS, loop: 'loop' as const, direction: 'in-out' as const }
    expect(iterationCount(params)).toBe('2')
    expect(animationDirection(params)).toBe('alternate')
  })
})

describe('Out direction', () => {
  const out = { ...DEFAULT_PARAMS, direction: 'out' as const }
  test('reverses entrance keyframes, but not keyframes that are already an exit', () => {
    expect(animationDirection(out)).toBe('reverse')
    expect(animationDirection(out, true)).toBe('normal')
  })
  test('bounce starts from the visible end either way', () => {
    const bounce = { ...out, loop: 'bounce' as const }
    expect(animationDirection(bounce)).toBe('alternate-reverse')
    expect(animationDirection(bounce, true)).toBe('alternate')
  })
  test('In is unaffected', () => {
    expect(animationDirection(DEFAULT_PARAMS, true)).toBe('normal')
    expect(animationDirection({ ...DEFAULT_PARAMS, direction: 'in-out' }, true)).toBe('alternate')
  })
})

describe('Lottie export', () => {
  test('writes layers and shapes top first, and keeps still ones', () => {
    const mover = {} as SVGElement
    const runs: ShapeRun[] = []
    appendShape(runs, null, 'background')
    appendShape(runs, null, 'shadow')
    appendShape(runs, mover, 'body')
    appendShape(runs, mover, 'badge')
    appendShape(runs, null, 'frame')
    expect(toLottieOrder(runs)).toEqual([
      { owner: null, shapes: ['frame'] },
      { owner: mover, shapes: ['badge', 'body'] },
      { owner: null, shapes: ['shadow', 'background'] },
    ])
  })

  test('reads minified paths', () => {
    expect(tokenizePath('M1 2 3 4c1-2.5.5 0 1 1 2 2 3 3 4 4')).toEqual([
      'M', '1', '2', 'L', '3', '4',
      'c', '1', '-2.5', '.5', '0', '1', '1', 'c', '2', '2', '3', '3', '4', '4',
    ])
    expect(tokenizePath('a4 4 0 018 0')).toEqual(['a', '4', '4', '0', '0', '1', '8', '0'])
    const [curve] = svgDToLottieBeziers('M10 10c5 0 10 5 10 10 5 0 10 5 10 10z')
    expect(curve.v).toEqual([[10, 10], [20, 20], [30, 30]])
    expect(curve.c).toBe(true)
  })

  test('starts a new subpath when drawing continues after a close', () => {
    const paths = svgDToLottieBeziers('M10 10H20V20Zl5 5')
    expect(paths.map(p => p.v)).toEqual([[[10, 10], [20, 10], [20, 20]], [[10, 10], [15, 15]]])
  })

  test('a full spin keeps turning the same way', () => {
    let previous = 0
    for (let degrees = 10; degrees <= 360; degrees += 10) {
      const t = (degrees * Math.PI) / 180
      previous = decompose([Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0], previous).r
      expect(previous).toBeCloseTo(degrees)
    }
  })

  test('a flip passes through negative scale instead of turning', () => {
    const { sx, sy, r } = decompose([-0.5, 0, 0, 1, 0, 0], 0)
    expect([sx, sy, r].map(n => Math.round(n * 100) / 100 + 0)).toEqual([-0.5, 1, 0])
  })
})

describe('Lottie export warning', () => {
  it('says nothing when the file loses nothing', () => {
    expect(describeLottieLosses({ missing: [], flatGradients: false }, 'bounce-in')).toBeNull()
  })

  it('lists lost artwork and the preset effect together', () => {
    expect(describeLottieLosses({ missing: ['text', 'images'], flatGradients: true }, 'skew-reveal')).toBe(
      'Lottie will leave out text, images and this preset’s main effect. '
      + 'Some gradients become one flat colour in Lottie. Export animated SVG to keep everything.')
  })

  it('warns about flat gradients on their own', () => {
    expect(describeLottieLosses({ missing: [], flatGradients: true }, null)).toBe(
      'Some gradients become one flat colour in Lottie. Export animated SVG to keep everything.')
  })
})

describe('Gradients in Lottie', () => {
  const stops = (last = 1): Parameters<typeof gradientValues>[0] => [{ offset: 0, color: [1, 0, 0, 1] }, { offset: 1, color: [0, 0, 1, last] }]
  const close = (point: number[], expected: number[]) => point.forEach((value, index) => expect(value).toBeCloseTo(expected[index], 6))

  it('lists the colours, and how solid they are only when it matters', () => {
    expect(gradientValues(stops())).toEqual({ p: 2, k: { a: 0, k: [0, 1, 0, 0, 1, 0, 0, 1] } })
    expect(gradientValues(stops(0.5)).k.k).toEqual([0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 1, 0.5])
  })

  it('moves and scales a linear gradient with its shape', () => {
    const { start, end } = placeGradient(false, [0, 0, 1, 0], 0, [200, 0, 0, 50, 10, 20], stops())!
    close(start, [10, 20]); close(end, [210, 20])
  })

  it('keeps the bands of a diagonal gradient in place on a wide shape', () => {
    // Corner to corner on a square, stretched to 200 by 50. The middle band runs between the other two corners.
    const { start, end } = placeGradient(false, [0, 0, 1, 1], 0, [200, 0, 0, 50, 0, 0], stops())!
    const at = ([x, y]: number[]) => ((x - start[0]) * (end[0] - start[0]) + (y - start[1]) * (end[1] - start[1])) / ((end[0] - start[0]) ** 2 + (end[1] - start[1]) ** 2)
    expect(at([200, 0])).toBeCloseTo(0.5, 6)
    expect(at([0, 50])).toBeCloseTo(0.5, 6)
    expect(at([200, 50])).toBeCloseTo(1, 6)
  })

  it('writes a round radial gradient in place, and a stretched one in its own units', () => {
    const round = placeGradient(true, [0.5, 0.5, 0.5, 0.5], 0.5, [100, 0, 0, 100, 0, 0], stops())!
    expect(round.space).toBeNull()
    close(round.start, [50, 50]); close(round.end, [100, 50])
    expect(placeGradient(true, [0.5, 0.5, 0.5, 0.5], 0.5, [200, 0, 0, 50, 0, 0], stops())!.space).toEqual([200, 0, 0, 50, 0, 0])
  })

  it('points the highlight at the focus', () => {
    const { highlight } = placeGradient(true, [0.5, 0.5, 0.5, 0.25], 0.5, [100, 0, 0, 100, 0, 0], stops())!
    expect(highlight.length).toBeCloseTo(50, 6)
    expect(highlight.angle).toBeCloseTo(-90, 6)
  })
})

describe('CSS export', () => {
  it('writes readable keyframes, one frame per line', () => {
    const frames = parseKeyframes('@keyframes rf-a { from { opacity: 0;\n transform: scale(.5) } 33.33333% { opacity: 1 } to { opacity: 1 } }').get('rf-a')!
    expect(formatKeyframes('logo', frames)).toBe(
      '@keyframes logo {\n  0% { opacity: 0; transform: scale(.5); }\n  33.3333% { opacity: 1; }\n  100% { opacity: 1; }\n}')
  })

  it('makes a page that links the stylesheet, with a safe title and no scripts', () => {
    const page = buildCssPage('<svg></svg>', '<script>x</script> & co', 'reframe-custom.css')
    expect(page).toContain('<link rel="stylesheet" href="reframe-custom.css">')
    expect(page).toContain('<title>&lt;script&gt;x&lt;/script&gt; &amp; co</title>')
    expect(page).not.toContain('<script')
  })
})
