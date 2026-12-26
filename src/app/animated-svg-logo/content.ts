// Content for animated-svg-logo, shared by the page and its social image.
import type { LandingConfig } from '@/components/seo/Landing'
import { IS_IT_FREE } from '@/lib/seo/offer-copy'

export const config: LandingConfig = {
  path: '/animated-svg-logo',
  eyebrow: 'Animated logo',
  title: 'Animated SVG Logo Maker — Free, in Your Browser | Reframe',
  description:
    'Turn your SVG logo into an animation. Which motion suits a wordmark, symbol or badge, and which file to use on a site, in slides or in email.',
  h1: 'Make an animated SVG logo',
  heroSubhead:
    'Upload your logo as an SVG and give it an entrance: drawn on, wiped in letter by letter, or settled into place. Export an animated SVG for your website, a transparent GIF for slides and email, or Lottie for an app.',
  primaryCta: 'Animate your logo free',
  art: { sample: 'bloom', caption: 'Try “Turn slowly while the petals breathe.”' },
  howHeading: 'How to animate a logo',
  howSubhead: 'From a static SVG to a moving logo, without After Effects.',
  steps: [
    ['Prepare the file', 'Use the SVG your designer supplied and convert any text to outlines, so the lettering looks the same everywhere. A PNG or JPG logo needs to be redrawn as vector first.'],
    ['Choose an entrance', 'Try Draw On, Fill Reveal, Fade Up + Scale or Bounce In, or describe it to the AI: “draw the symbol, then fade in the name.”'],
    ['Set how it arrives', 'Adjust speed, easing and delay, and choose whether the whole logo, its groups or its individual paths move. Letters drawn as separate paths can arrive one after another.'],
    ['Export for each place', 'Animated SVG for the site header, a transparent GIF for slides and email, WebM for video, Lottie JSON for apps.'],
  ],
  whyHeading: 'Which motion suits which logo?',
  whyParagraphs: [
    'Wordmarks work well with Fill Reveal or Slide In, because the eye already reads them left to right. Line-based symbols and signatures suit Draw On, which traces each outline before the fill appears. Solid, compact marks and badges have no outline worth tracing, so a short scale or bounce reads better.',
    'Play a logo once and let it rest. On a website header, an entrance that loops pulls attention away from the page. Save loops for places where the logo is the only thing on screen, such as a splash screen or the end of a video. In Reframe you choose between playing once and looping before you export.',
    'Use animated SVG on the web: it stays sharp at any size, needs no player, and keeps effects such as Draw On that Lottie export can’t carry. Many email apps and most slide tools don’t play animated SVG, so use the GIF there. Some versions of Outlook show only a GIF’s first frame, so check that the logo doesn’t start out blank.',
  ],
  faqs: [
    ['How do I make an animated logo from an SVG?', 'Upload the SVG to Reframe, choose an entrance such as Draw On or Fill Reveal, or describe the motion in plain English. Adjust the timing, then export animated SVG, GIF, WebM or Lottie JSON.'],
    ['Can I animate a PNG or JPG logo?', 'Not directly. The animation moves the shapes inside an SVG, and a PNG has none. Ask your designer for the SVG, or trace the logo in a vector editor first.'],
    ['How do I add the animated logo to my website?', 'Export it as animated SVG and use it like any image, in an img tag. The animation is inside the file, so there’s no script or player to add.'],
    ['Can I export a logo animation with a transparent background?', 'Yes. GIF export supports a transparent background, and animated SVG and Lottie are transparent unless your artwork includes a background.'],
    ['Can I use the animated logo commercially?', 'Yes. You keep all rights to the SVGs you upload and the animations you create, so you can use them in commercial work, client projects and products you sell, as long as you have the rights to the original SVG. Reframe doesn’t claim ownership or ask for credit. That covers client logos, brand sites and ads.'],
    ['Is it free to animate my logo?', IS_IT_FREE],
  ],
  finalHeading: 'Animate your logo',
  finalSubhead: 'Upload the SVG and try an entrance. You can preview it without an account.',
  breadcrumbName: 'Animated SVG logo',
  howToName: 'How to make an animated SVG logo',
  howToDescription: 'Prepare an SVG logo, choose an entrance, and export it as animated SVG, GIF, WebM or Lottie JSON.',
}
