// Content for free-svg-animator, shared by the page and its social image.
import type { LandingConfig } from '@/components/seo/Landing'
import { IS_IT_FREE } from '@/lib/seo/offer-copy'

export const config: LandingConfig = {
  path: '/free-svg-animator',
  eyebrow: 'Free SVG Animator',
  title: 'Free SVG Animator — Online, in Your Browser | Reframe',
  description:
    'A free online SVG animator. Animate any SVG with AI or presets, tune speed and easing, then export GIF, WebM, Lottie or animated SVG. No install.',
  h1: 'A free SVG animator that runs in your browser',
  heroSubhead:
    'Reframe is a free online SVG animator. Upload any SVG, animate it with an AI prompt or a one-click preset, fine-tune the motion, and export to GIF, WebM, Lottie or animated SVG. There’s nothing to install, and you can start without an account.',
  primaryCta: 'Start animating free →',
  howHeading: 'How to animate an SVG for free',
  howSubhead: 'Nothing to download. Open it and start animating.',
  steps: [
    ['Upload your SVG', 'Drag and drop any SVG file, or start from a built-in example. Everything runs in your browser.'],
    ['Animate with AI or a preset', 'Describe the motion in plain English for the AI, or pick a one-click preset. The AI chooses from 35 animation styles.'],
    ['Fine-tune the motion', 'Adjust speed, easing, delay, and which elements animate until it feels right.'],
    ['Export or share', 'Export to GIF, WebM, Lottie JSON or animated SVG, or copy a shareable preview link. A free account includes 3 clean exports a month.'],
  ],
  whyHeading: 'What you get for free',
  whyParagraphs: [
    'Most animation tools cost money before you can export anything, or ask you to learn software like After Effects first. In Reframe you can upload, animate and preview without an account, and a free account includes 3 clean exports a month in any format.',
    'It’s built for designers, developers, and creators who want polished motion without the overhead — logos, icons, illustrations, and UI graphics animated in seconds. Add AI prompts across 35 animation styles, one-click presets, fine-grained speed and easing control, and export to GIF, WebM, or Lottie, and you have a complete SVG animation workflow. If you need more exports, you can pay for one project or go monthly.',
  ],
  faqs: [
    ['Is Reframe really free?', IS_IT_FREE],
    ['What can I animate with it?', 'Any SVG — logos, icons, illustrations, and UI graphics. Use an AI prompt or a one-click preset, then fine-tune speed and easing.'],
    ['What formats can I export to?', 'Animated SVG, GIF (including transparent background), WebM video and Lottie JSON. GIF and WebM have adjustable quality and frame rate. CSS export is coming soon.'],
    ['Can I use my animations commercially?', 'Yes. You keep all rights to the SVGs you upload and the animations you create, so you can use them in commercial work, client projects and products you sell, as long as you have the rights to the original SVG. Reframe doesn’t claim ownership or ask for credit.'],
    ['Do I need to install anything or sign up?', 'There’s nothing to install, and you can start animating without an account. Lottie and SVG exports, and exports without a watermark, need a free account.'],
  ],
  finalHeading: 'Animate your SVG for free',
  finalSubhead: 'Nothing to install. Upload an SVG and bring it to life.',
  breadcrumbName: 'Free SVG animator',
  howToName: 'How to animate an SVG for free',
  howToDescription: 'Animate any SVG free in the browser with AI or presets, then export.',
}
