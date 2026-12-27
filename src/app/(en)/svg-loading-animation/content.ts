// Content for svg-loading-animation, shared by the page and its social image.
import type { LandingConfig } from '@/components/seo/Landing'
import { IS_IT_FREE } from '@/lib/seo/offer-copy'

export const config: LandingConfig = {
  title: 'SVG Loading Animation Maker — Free Spinners | Reframe',
  description:
    'Make an SVG loading animation or spinner in your browser. Animate with AI or a preset, then export animated SVG, Lottie JSON or a transparent GIF.',
  h1: 'Make an SVG loading animation',
  heroSubhead:
    'Turn an icon or mark into a loader. Animate it with a prompt or a preset, loop it continuously, and export an animated SVG that needs no player, Lottie JSON for your app, or a transparent GIF.',
  primaryCta: 'Build a loader free',
  art: { sample: 'loader', caption: 'Try “Spin each ring at its own pace, forever.”' },
  howHeading: 'How to make a loading animation',
  howSubhead: 'A looping loader from any SVG, in the browser.',
  steps: [
    ['Start from an SVG', 'Upload an icon, logo mark or simple shape. It’s checked and cleaned for safety, and we don’t keep a copy unless you’re signed in.'],
    ['Add the motion', 'Describe it in plain English, or pick a preset. Set the loop to run continuously so it never stops while your page waits.'],
    ['Get the timing right', 'Tune speed, easing and delay, and target whole groups or individual paths so only the parts you want move.'],
    ['Export SVG, Lottie or GIF', 'An animated SVG you can place in an img tag, Lottie JSON for lottie-web, lottie-react or any Lottie player, or a GIF with a transparent background.'],
  ],
  whyHeading: 'Animated SVG or Lottie for a loader?',
  whyParagraphs: [
    'For a simple spinner, animated SVG is the lightest route: one file, no player and no JavaScript. The animation is inside the SVG, so an img tag or a CSS background is enough. It also keeps effects Lottie export can’t carry, such as stroke drawing and glow. Choose Lottie when your code needs to pause, play or control the loader.',
    'A loader is on screen while someone waits, so it needs to be small and sharp. Lottie renders as vectors from a JSON file, which keeps it crisp on any screen density and typically far lighter than an equivalent GIF — and it loops cleanly without the colour banding raster formats introduce.',
    'It also drops straight into a codebase. A Lottie file plays with lottie-web, lottie-react or any standard player, so a loader goes from artwork to shipped component without a designer round-trip or an After Effects licence.',
  ],
  faqs: [
    ['How do I make an SVG loading spinner?', 'Upload an SVG to Reframe, animate it with an AI prompt or a preset, set the loop to continuous, then export an animated SVG, Lottie JSON or a GIF.'],
    ['Can I loop the animation forever?', 'Yes. Set the loop to continuous and the animation repeats until it is removed from the page.'],
    ['What format should a web loader be?', 'Animated SVG for most loaders: it is sharp at any size and needs no player. Lottie JSON is better when your code has to control playback. A transparent GIF works where neither is supported.'],
    ['Can I get the CSS for the animation?', 'Yes. Choose CSS when you export and you get a stylesheet with the @keyframes, plus an HTML page with the SVG that uses it. There are no scripts, and people who prefer less motion see the drawing standing still.'],
    ['Is it free?', IS_IT_FREE],
  ],
  finalHeading: 'Build your loader',
  finalSubhead: 'Animate an SVG, loop it, and export animated SVG, Lottie or GIF.',
  breadcrumbName: 'SVG loading animation',
  howToName: 'How to make an SVG loading animation',
  howToDescription: 'Animate an SVG into a looping loader and export it as animated SVG, Lottie JSON or a GIF.',
}
