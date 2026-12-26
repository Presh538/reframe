// Content for reframe-vs-lottie-creator, shared by the page and its social image.
//
// Every Lottie Creator claim below comes from the pages in
// `comparison.sources`, read on 23 Nov 2026. The free export cap is quoted as
// LottieFiles' FAQ states it ("five animations"); the same page's structured
// data says 50, so re-check before changing that line.
import type { LandingConfig } from '@/components/seo/Landing'
import { PRICE } from '@/lib/billing/offer'
import { FREE_CELL, IS_IT_FREE } from '@/lib/seo/offer-copy'

export const config: LandingConfig = {
  path: '/reframe-vs-lottie-creator',
  eyebrow: 'Reframe vs Lottie Creator',
  title: 'Reframe vs Lottie Creator: SVG to Lottie Compared | Reframe',
  description:
    'Reframe vs LottieFiles’ Lottie Creator compared. Creator is a Lottie timeline editor; Reframe turns an SVG you already have into Lottie JSON or animated SVG.',
  h1: 'Reframe vs Lottie Creator',
  heroSubhead:
    'Lottie Creator from LottieFiles is a browser timeline editor built for Lottie, with AI help and the wider LottieFiles platform behind it. Reframe does one job: turn an SVG you already have into an animation, and export it as Lottie, animated SVG, GIF or WebM.',
  primaryCta: 'Make a Lottie file free',
  comparison: {
    heading: 'At a glance',
    competitor: 'Lottie Creator',
    rows: [
      ['Free Lottie export', FREE_CELL, 'Capped on the free plan (its FAQ says five animations); paid plans unlock unlimited exports'],
      ['Paid plan', `Project Pass, ${PRICE.projectPass} once for one artwork, or Pro, ${PRICE.pro} a month`, 'Individual plan, $19.99 per user per month, billed annually'],
      ['Other export formats', 'Animated SVG, GIF and WebM, all on the free plan', 'dotLottie, GIF, MP4, MOV and WebM; formats beyond Lottie are on paid plans'],
      ['Animated SVG export', 'Yes', 'Not listed'],
      ['How you animate', 'Plain-English AI prompt or one-click presets, then speed, easing and delay controls', 'Keyframe timeline, plus Motion Copilot, which builds motion from a description'],
      ['Imports', 'SVG', 'Lottie JSON, dotLottie and SVG'],
    ],
    checkedOn: '23 November 2026',
    sources: [
      ['Lottie Creator', 'https://lottiefiles.com/lottie-creator'],
      ['LottieFiles pricing', 'https://lottiefiles.com/pricing'],
    ],
  },
  art: { sample: 'sunrise', caption: 'Try “Raise the sun while the dunes drift.”' },
  howHeading: 'How making a Lottie file works in Reframe',
  howSubhead: 'From an SVG to Lottie JSON without a timeline.',
  steps: [
    ['Upload your SVG', 'Drag in any SVG up to 50 MB. It’s checked and cleaned for safety, and we don’t keep a copy unless you’re signed in.'],
    ['Describe the motion or pick a preset', 'Type something like “make the logo bounce in slowly” and the AI animates the parts you mean, or pick one of 35 ready-made styles.'],
    ['Fine-tune', 'Adjust speed, easing, delay and direction, and choose which elements move.'],
    ['Export Lottie JSON', 'Download a Lottie 5.7.4 file of shape layers, ready for lottie-web, lottie-react or any Lottie player.'],
  ],
  whyHeading: 'Which one should you use?',
  whyParagraphs: [
    'Choose Lottie Creator if Lottie is your main output and you want a timeline made for it: editing existing Lottie and dotLottie files, keyframing every property yourself, AI tools for themes and state machines, and LottieFiles’ hosting and players. If your team already works in the LottieFiles platform, it fits naturally, and a paid plan unlocks unlimited exports.',
    'Choose Reframe if you have an SVG and need it as a Lottie file without building it on a timeline. A free account includes 3 clean exports a month, renewed each month, and the same animation also exports as animated SVG, GIF or WebM. When you need more, you can pay once for a single project instead of subscribing.',
    'Be clear on what Reframe’s Lottie export carries: opacity, position, scale and rotation, sampled at 30 fps, on shape layers with their fill and stroke colours. Stroke drawing, clip wipes, blur and glow filters, and colour changes don’t convert yet, and Reframe warns you in the export dialog before you download. For those effects, export animated SVG instead.',
  ],
  faqs: [
    ['Is Lottie Creator free?', 'Lottie Creator is free to use, but free users can only export a limited number of animations; its FAQ says five. Paid LottieFiles plans unlock unlimited exports.'],
    ['Is Reframe a free alternative to Lottie Creator?', `Yes, if you’re starting from an SVG rather than a blank timeline. ${IS_IT_FREE}`],
    ['Can I edit an existing Lottie file in Reframe?', 'No. Reframe imports SVG only. To edit an existing Lottie or dotLottie file, use Lottie Creator or another Lottie editor.'],
    ['Does Lottie Creator export animated SVG?', 'Animated SVG isn’t among the export formats LottieFiles lists for Lottie Creator (Lottie JSON, dotLottie, GIF, MP4, MOV and WebM). Reframe exports animated SVG as well as Lottie.'],
    ['Do both use AI?', 'Yes. Lottie Creator has Motion Copilot, which builds motion from a description. Reframe’s AI prompt builds motion for the parts of your SVG.'],
  ],
  finalHeading: 'Turn your SVG into Lottie',
  finalSubhead: 'Upload it, describe the motion, and export Lottie JSON.',
  breadcrumbName: 'Reframe vs Lottie Creator',
  howToName: 'How to make a Lottie file from an SVG in Reframe',
  howToDescription: 'Upload an SVG, describe the motion or pick a preset, fine-tune, and export Lottie JSON.',
}
