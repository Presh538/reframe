import { AnimationPlanSchema } from '@/lib/custom-animation/schema'
import { SAMPLES, sampleFileName, sampleMarkup } from '@/lib/start/samples'

describe.each(SAMPLES.map(sample => [sample.name, sample] as const))('%s sample', (_, sample) => {
  test('has a motion plan the editor accepts, that loops without a jump', () => {
    const plan = AnimationPlanSchema.parse(sample.plan)
    for (const { keyframes } of plan.tracks) {
      const { offset: _first, easing: _pace, rotate: from = 0, ...start } = keyframes[0]
      const { offset: _last, rotate: to = 0, ...end } = keyframes.at(-1)!
      expect(end).toEqual(start)
      expect(Math.abs((to - from) % 360)).toBe(0)
    }
  })

  test('is written out with every track, and only ids of its own', () => {
    const html = sampleMarkup(sample)
    sample.plan.tracks.forEach((_track, index) => {
      expect(html).toContain(`@keyframes s-${sample.id}-${index}{`)
      expect(html).toContain(`animation:s-${sample.id}-${index} `)
    })
    const ids = [...html.matchAll(/\sid="([^"]*)"/g)].map(match => match[1])
    expect(ids.every(id => id.startsWith(`s-${sample.id}-`))).toBe(true)
    expect(new Set(ids).size).toBe(ids.length)
    for (const [, used] of html.matchAll(/url\(#([^)]+)\)/g)) expect(ids).toContain(used)
  })

  test('names no gradient after something the sanitiser protects, which would unname it', () => {
    const gradients = [...sample.source.matchAll(/Gradient id="([^"]+)"/g)].map(match => match[1])
    expect(gradients.filter(id => /^(body|head|title|images|links|forms|scripts|style|name|method|action|target|dir|lang|hidden)$/.test(id))).toEqual([])
  })

  test('has groups, or the editor would sort it into its own and drop the motion', () => {
    expect(sample.source).toMatch(/<g\b/)
  })

  test('uses nothing a Lottie file would lose', () => {
    expect(sample.source).not.toMatch(/<(text|image|use|clipPath|mask|filter|pattern)\b/)
    expect(sample.plan.tracks.flatMap(track => track.keyframes).some(frame => frame.blur || frame.draw !== undefined)).toBe(false)
  })

  test('is named so that it is not saved as a project', () => {
    expect(sampleFileName(sample)).toMatch(/ sample\.svg$/)
  })
})
