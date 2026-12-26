// Content for svg-to-lottie, shared by the page and its social image.
import type { LandingConfig } from '@/components/seo/Landing'
import { IS_IT_FREE } from '@/lib/seo/offer-copy'

export const config: LandingConfig = {
  path: '/svg-to-lottie',
  eyebrow: 'SVG to Lottie',
  title: 'SVG to Lottie JSON Converter — Free Online | Reframe',
  description:
    'Convert SVG to Lottie JSON free. Animate with AI or a preset in your browser, then export Lottie 5.7.4 shape layers. No After Effects or Bodymovin.',
  h1: 'SVG to Lottie — animate it, then export Lottie JSON',
  heroSubhead:
    'Reframe animates your SVG and exports it as Lottie JSON, the lightweight vector format for web and app UI. Describe the motion in plain English or pick a preset, then export. No After Effects and no Bodymovin plugin.',
  primaryCta: 'Export SVG to Lottie free',
  art: { sample: 'payment', caption: 'Try “Tap the card on the reader, then pop in the tick.”' },
  howHeading: 'How to convert an SVG to Lottie JSON',
  howSubhead: 'Animate in the browser, export standard Lottie.',
  steps: [
    ['Upload your SVG', 'Drag and drop any SVG up to 50 MB. It’s checked and cleaned for safety (on our server for most files, in your browser for very large ones), and we don’t keep a copy unless you’re signed in.'],
    ['Animate it', 'Describe the motion in plain English and the AI animates the parts you mean, or pick one of 35 ready-made styles. Then fine-tune speed, easing, delay and direction.'],
    ['Preview the motion', 'Play it live and choose which elements move: everything, groups, or individual paths.'],
    ['Export Lottie JSON', 'Download a Lottie 5.7.4 JSON file, ready for lottie-web, lottie-react or any other Lottie player.'],
  ],
  whyHeading: 'What the Lottie export includes, and what it doesn’t',
  whyParagraphs: [
    'Each animated element becomes its own Lottie shape layer. Paths, rectangles, circles, ellipses, polygons, polylines and lines are converted to Lottie vector shapes with their fill and stroke colours. Motion is sampled at 30 frames per second and written as opacity, position, scale and rotation keyframes, so entrances, bounces, slides, spins, floats and pulses come through intact.',
    'Some effects live in SVG properties Lottie export doesn’t sample yet: stroke drawing (draw-on, typewriter), clip wipes (fill reveal), blur and glow filters, colour changes and skew. For those, the file keeps the motion but loses the effect. Parts of the artwork can be lost too: live text, embedded images, masks and clipping are left out. Linear and radial gradients are kept. Reframe checks your file and tells you in the export dialog before you download. Convert text to outlines first, and note that SVGs that already contain SMIL animation aren’t supported yet. If you need an effect Lottie can’t carry, export an animated SVG instead: it keeps every keyframe.',
    'The usual way to make Lottie is to animate in After Effects and export with the Bodymovin plugin, a paid desktop workflow with a steep learning curve. Reframe goes from an SVG you already have to a Lottie file in the browser. A free account includes 3 exports a month, and Lottie files are never watermarked.',
  ],
  faqs: [
    ['How do I convert an SVG to Lottie?', 'Upload your SVG to Reframe, animate it with an AI prompt or a preset, then export Lottie JSON. No After Effects or Bodymovin required.'],
    ['Do I need After Effects to make a Lottie file?', 'No. Reframe builds the Lottie file from your animated SVG in the browser, with no After Effects, Bodymovin or other plugin.'],
    ['What carries over to Lottie?', 'Vector shapes with their fill and stroke colours, including linear and radial gradients, plus opacity, position, scale and rotation motion sampled at 30 fps. Each animated element becomes its own shape layer.'],
    ['Which effects don’t convert to Lottie?', 'Stroke drawing, clip wipes, blur and glow filters, colour changes and skew. The motion is kept but the effect is lost, and the export dialog warns you first. Export an animated SVG if you need those effects.'],
    ['Do text, images and gradients convert to Lottie?', 'Linear and radial gradients do. Live text and embedded images are left out, so convert text to outlines before you upload. Repeating gradients become one flat colour. The export dialog lists what your file would lose, and animated SVG keeps all of it.'],
    ['Which Lottie version does Reframe export?', 'Standard Lottie JSON, version 5.7.4, made of shape layers. Use it with lottie-web, lottie-react or any other Lottie player.'],
    ['Is exporting to Lottie free?', `Yes, with a free account. ${IS_IT_FREE} Lottie files are never watermarked.`],
    ['Can I use the Lottie files in commercial apps?', 'Yes. You keep all rights to the SVGs you upload and the animations you create, so you can use them in commercial work, client projects and products you sell, as long as you have the rights to the original SVG. Reframe doesn’t claim ownership or ask for credit. Ship the Lottie JSON in apps, websites and client work.'],
    ['Is my SVG stored?', 'Only if you sign in. Then your work is saved to your account as a project, and you can delete it at any time. Without an account, no copy is kept. AI prompts send your text and a summary of the file’s layers, not the file itself.'],
  ],
  finalHeading: 'Export your SVG as Lottie',
  finalSubhead: 'Animate in the browser and export Lottie JSON. No plugins, never watermarked.',
  breadcrumbName: 'SVG to Lottie',
  howToName: 'How to convert an SVG to Lottie JSON',
  howToDescription: 'Animate an SVG in the browser and export it as lightweight Lottie JSON.',
}
