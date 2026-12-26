// Content for animate-svg-icon, shared by the page and its social image.
import type { LandingConfig } from '@/components/seo/Landing'
import { IS_IT_FREE } from '@/lib/seo/offer-copy'

export const config: LandingConfig = {
  path: '/animate-svg-icon',
  eyebrow: 'Icon animation',
  title: 'Animate SVG Icons Free in Your Browser | Reframe',
  description:
    'Animate SVG icons for buttons, alerts and empty states. Match the motion to the message, then export animated SVG, Lottie JSON or a transparent GIF.',
  h1: 'Animate an SVG icon',
  heroSubhead:
    'Make a checkmark draw itself, a bell shake or a status dot pulse. Upload the icon, choose a motion made for small artwork, and export animated SVG, Lottie JSON for your interface, or a transparent GIF.',
  primaryCta: 'Animate an icon free',
  art: { sample: 'toggle', caption: 'Try “Slide the moon across and turn night into day.”' },
  howHeading: 'How to animate an icon',
  howSubhead: 'One icon, one motion, one file.',
  steps: [
    ['Upload the icon', 'Use any SVG icon, from your own set or an open-source library. It’s checked and cleaned for safety, and we don’t keep a copy unless you’re signed in.'],
    ['Match the motion to the message', 'Checkmark Draw for success, Wiggle for a notification, Shake for an error, Ping for live status, Loading Spin for a wait.'],
    ['Pick the part that moves', 'Animate the whole icon, its groups or its individual paths. With an AI prompt you can name the part: “shake the clapper, keep the bell still.”'],
    ['Export for your interface', 'Animated SVG when the icon plays by itself, Lottie JSON when your code decides when it plays, GIF for docs and email.'],
  ],
  whyHeading: 'Getting icon motion right',
  whyParagraphs: [
    'Keep it short. An icon that confirms an action should be over before the person looks for the next thing, so start at well under a second and slow down only if the motion can’t be read. Use loops for states that are still going on, such as loading or recording, and play everything else once.',
    'How the icon was drawn decides what works. Outline icons are made of strokes, so Path In and Checkmark Draw can trace them. Filled icons have no line to trace, and suit Pop + Settle, Flip or Pulse. If an icon was exported as a single merged path, its parts can’t move separately.',
    'Exported animations play when they load. Reframe doesn’t add hover or click triggers to the file. For those, export Lottie JSON and start it from your code with lottie-web or lottie-react. Stroke drawing doesn’t carry over to Lottie, so choose a scale, slide or rotation for icons that need a trigger.',
  ],
  faqs: [
    ['How do I animate an SVG icon?', 'Upload the icon to Reframe, pick a motion such as Checkmark Draw or Wiggle, choose whether the whole icon, its groups or its paths move, then export animated SVG, Lottie JSON or a GIF.'],
    ['Can I animate just one path in the icon?', 'Yes, by asking the AI for it in your prompt, as long as that part is a separate path in the file. Presets apply to the whole icon, its groups or all of its paths.'],
    ['Can the icon play on hover or click?', 'Not from the exported file alone. Export Lottie JSON and call play from your hover or click handler with lottie-web or lottie-react.'],
    ['What format is best for an animated icon in a UI?', 'Animated SVG if the icon plays by itself when it appears: there’s no player to load. Lottie JSON if your code needs to start, stop or reverse it. A transparent GIF only where neither works.'],
    ['Can I animate icons from an icon library?', 'Yes, if you can download them as SVG. Check the library’s licence, because it still applies to the animated version.'],
    ['Is animating icons free?', IS_IT_FREE],
  ],
  finalHeading: 'Animate your icon',
  finalSubhead: 'Upload an SVG icon and match it with a motion.',
  breadcrumbName: 'Animate SVG icon',
  howToName: 'How to animate an SVG icon',
  howToDescription: 'Choose a motion for an SVG icon and export it as animated SVG, Lottie JSON or a GIF.',
}
