// Content for animate-figma-svg, shared by the page and its social image.
//
// Every claim about Figma comes from the pages in `sources`, read on 26 Dec
// 2026. Figma Motion was in open beta then, so read them again before editing.
import type { LandingConfig } from '@/components/seo/Landing'
import { IS_IT_FREE } from '@/lib/seo/offer-copy'

export const config: LandingConfig = {
  path: '/animate-figma-svg',
  eyebrow: 'From Figma',
  title: 'How to Animate a Figma Design as SVG or Lottie | Reframe',
  description:
    'Export a logo, icon or illustration from Figma as SVG, describe the motion, and get an animated SVG, Lottie or GIF. The export settings that matter, step by step.',
  h1: 'How to animate a Figma design',
  heroSubhead:
    'Export the frame from Figma as SVG with “Include id attribute” turned on, open it in Reframe, and say how it should move. Your layer names come along, so the AI can tell the arm from the hat. Then export animated SVG, Lottie, GIF or WebM.',
  primaryCta: 'Animate your Figma SVG free',
  art: { sample: 'layers', caption: 'Try “Lift the layers apart, then stack them again.”' },
  howHeading: 'From Figma to a moving file',
  howSubhead: 'Two settings in Figma save most of the trouble later.',
  steps: [
    ['Name the parts you want to move', 'Give layers plain names such as “arm left” or “badge”, and keep moving parts in separate layers or groups. Shapes merged into one can only move as one.'],
    ['Export as SVG, with ids', 'Select the frame, choose SVG in the Export section, open its settings and turn on “Include id attribute”. Figma then writes each layer’s name into the file.'],
    ['Leave “Outline text” on', 'It turns text into shapes, so your lettering looks the same everywhere and can be exported to Lottie.'],
    ['Open the SVG in Reframe and describe the motion', 'Use the names: “wave the arm left, keep the rest still”. Or click a part on the artwork, or pick one of 35 ready-made styles.'],
    ['Export the file you need', 'Animated SVG for a web page, Lottie for an app, GIF for email and slides, WebM for video.'],
  ],
  whyHeading: 'Should you use Figma Motion instead?',
  whyParagraphs: [
    'Figma has its own animation tool, Figma Motion, in open beta when we checked. It exports MP4, WebM, GIF, SVG, Lottie and dotLottie. If you want to set each keyframe by hand and keep everything in your Figma file, use it.',
    'Reframe suits the other case: the drawing is finished, and you’d rather say what should happen than build it on a timeline. It’s also handy when you’ve been sent an SVG and don’t have the Figma file.',
    'A few things to know about SVGs from Figma. Strokes can arrive as filled shapes, so line-drawing styles have no line to draw. Photos inside the frame stay as pictures and are left out of Lottie files. Linear and radial gradients carry over to Lottie. Reframe tells you what a Lottie file would lose before you download it.',
  ],
  sources: {
    about: 'Figma',
    checkedOn: '26 December 2026',
    links: [
      ['Export animations from Figma', 'https://help.figma.com/hc/en-us/articles/41307983648407-Export-animations-from-Figma'],
      ['Export formats and settings', 'https://help.figma.com/hc/en-us/articles/13402894554519-Export-formats-and-settings-for-static-designs'],
    ],
  },
  faqs: [
    ['Can I animate a Figma design without code?', 'Yes. Export it from Figma as SVG, open it in Reframe and describe the motion in plain English, or pick a ready-made style. You can also animate inside Figma with Figma Motion.'],
    ['How do I turn a Figma design into a Lottie file?', 'Export the design as SVG, animate it in Reframe and choose Lottie when you export. If you animated it with Figma Motion, Figma can export Lottie itself.'],
    ['Does Reframe have a Figma plugin?', 'No. You export an SVG from Figma and open that file in Reframe.'],
    ['Why does my whole drawing move as one piece?', 'Its parts were probably merged into a single shape before export. Keep the parts you want to move in separate layers or groups in Figma, then export again.'],
    ['Do my Figma layer names carry over?', 'Yes, if you turn on “Include id attribute” when you export the SVG. Reframe’s AI reads those names, so you can use them in your prompt.'],
    ['Is it free?', IS_IT_FREE],
  ],
  finalHeading: 'Bring your Figma drawing to life',
  finalSubhead: 'Export it as SVG, then say how it should move.',
  breadcrumbName: 'Animate a Figma design',
  howToName: 'How to animate a Figma design as SVG or Lottie',
  howToDescription: 'Export a design from Figma as SVG with its layer names, animate it in Reframe, and export animated SVG, Lottie, GIF or WebM.',
}
