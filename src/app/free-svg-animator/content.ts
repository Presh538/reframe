// Content for free-svg-animator, shared by the page and its social image.
import type { LandingConfig } from '@/components/seo/Landing'
import { IS_IT_FREE, PAID_OPTIONS } from '@/lib/seo/offer-copy'

export const config: LandingConfig = {
  path: '/free-svg-animator',
  eyebrow: 'Free SVG Animator',
  title: 'Free SVG Animator — Online, in Your Browser | Reframe',
  description:
    'A free online SVG animator with 35 presets and AI prompts. See what is free, what needs an account, and export animated SVG, GIF, WebM or Lottie.',
  h1: 'A free SVG animator that runs in your browser',
  heroSubhead:
    'Upload an SVG, animate it with a preset or an AI prompt, and preview it as often as you like without an account. A free account includes 3 clean exports a month, animated SVG included. Here is exactly what is free and what isn’t.',
  primaryCta: 'Start animating free',
  art: { sample: 'jelly', caption: 'Try “Float up and down while the tentacles sway.”' },
  howHeading: 'What you can do for free',
  howSubhead: 'No install and no trial period.',
  steps: [
    ['Animate without an account', 'Open the editor, upload an SVG up to 50 MB or pick a built-in example, and try any of the 35 presets. Editing and preview have no limit.'],
    ['Try the AI', 'Describe the motion in plain English. Visitors get a small daily allowance, and a new account includes 10 AI generations.'],
    ['Download a draft', 'Without an account you can export GIF and WebM with a small Reframe watermark, enough to show someone the idea.'],
    ['Export 3 finished files a month', 'Sign in free for 3 clean exports each calendar month as animated SVG, Lottie JSON, GIF or WebM.'],
  ],
  whyHeading: 'Where the free version stops',
  whyParagraphs: [
    'The limit is on finished files, not on features. Every preset, every timing control and every format is open to free accounts. After 3 clean exports in a month, GIF and WebM still work with a watermark, while animated SVG and Lottie wait until the next month or a paid option. Animated SVG and Lottie files never carry a watermark.',
    `If you have one job to finish, you don’t need a subscription. ${PAID_OPTIONS}`,
    'Reframe animates artwork you already have. It isn’t a drawing tool, and it has no keyframe timeline: you choose a motion, then adjust its speed, easing, delay, direction and which parts move. If you need to place every keyframe by hand, a timeline editor will suit you better.',
  ],
  faqs: [
    ['Is Reframe really free?', IS_IT_FREE],
    ['Can I export an animated SVG for free?', 'Yes. Animated SVG counts towards the 3 clean exports a month in a free account. The file has no watermark, and it plays in a browser or an img tag without a player or JavaScript.'],
    ['Do I need a credit card?', 'No. You can animate without an account, and a free account doesn’t ask for a card.'],
    ['What happens after 3 exports?', 'You can keep animating and previewing. GIF and WebM still export with a small watermark. For more clean files you can wait for the next calendar month, buy a Project Pass or go Pro.'],
    ['Is there a file size limit?', 'Yes, 50 MB per SVG, and it’s the same for free and paid accounts.'],
    ['Can I use my animations commercially?', 'Yes. You keep all rights to the SVGs you upload and the animations you create, so you can use them in commercial work, client projects and products you sell, as long as you have the rights to the original SVG. Reframe doesn’t claim ownership or ask for credit. That includes files made with a free account.'],
  ],
  finalHeading: 'Animate your SVG for free',
  finalSubhead: 'Open the editor, upload an SVG and see it move.',
  breadcrumbName: 'Free SVG animator',
  howToName: 'How to animate an SVG for free',
  howToDescription: 'Animate an SVG in the browser without an account, then export 3 clean files a month with a free one.',
}
