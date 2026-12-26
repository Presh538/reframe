/**
 * The homepage's words that its structured data repeats: the film, the steps
 * and the questions. Search engines expect the two to match, so both read
 * from here.
 */
import { IS_IT_FREE } from '@/lib/seo/offer-copy'

/** The answer to "What is Reframe?", in one passage an answer engine can quote. */
export const WHAT_IS_REFRAME =
  'Reframe is an online SVG animator. You add a logo, icon or illustration, say how it should move, and export it as a GIF, WebM, Lottie or animated SVG. It runs in your browser, with no code and nothing to install.'

export const FILM = {
  video: '/film/reframe-editor.mp4',
  /** For phones. */
  small: '/film/reframe-editor-small.mp4',
  poster: '/film/reframe-editor.jpg',
  seconds: 35,
  name: 'How to animate an SVG with AI in Reframe',
  description: 'A character is animated in the Reframe editor: add the SVG, describe a jump and a blink, click the arm and ask for a wave, set a background colour, then choose an export format.',
  uploaded: '2026-12-26',
}

/** `at` is the second each chapter starts. These are also the steps of the how-to. */
export const FILM_CHAPTERS: { id: string; at: number; title: string; text: string }[] = [
  { id: 'add',      at: 0,    title: 'Add your SVG',      text: 'Drop in a logo, icon or illustration.' },
  { id: 'describe', at: 3,    title: 'Say how it moves',  text: '“Jump for joy and blink, on a loop.” The AI animates the right parts.' },
  { id: 'part',     at: 12.4, title: 'Change one part',   text: 'Click the arm and ask for a wave. The rest stays as it was.' },
  { id: 'look',     at: 22.5, title: 'Set the look',      text: 'Pick a background, change colours, adjust speed and easing.' },
  { id: 'export',   at: 28,   title: 'Export it',         text: 'Choose GIF, WebM, Lottie or animated SVG, or share a link.' },
]

export const HOME_FAQS: [question: string, answer: string][] = [
  ['Can I animate an SVG using AI?', 'Yes. Describe the motion in plain English, for example “make the logo bounce in slowly”, and the AI animates the parts of your drawing. You can then ask for changes, click one part to change only that, or adjust the settings yourself.'],
  ['Is Reframe free to use?', IS_IT_FREE],
  ['Do I need After Effects or coding to animate an SVG?', 'No. Everything happens in your browser, with a plain-English prompt or a one-click style. There is nothing to install and no code to write.'],
  ['What formats can I export my animation to?', 'Animated SVG, GIF (including transparent background), WebM video and Lottie JSON. GIF and WebM have adjustable quality and frame rate.'],
  ['How do I turn an SVG into a Lottie file?', 'Open the SVG in Reframe, animate it with a prompt or a style, and choose Lottie when you export. You get a standard Lottie JSON file. A few effects, such as blur and line drawing, don’t carry over to Lottie, and Reframe lists them before you download.'],
  ['Can I animate only one part of an SVG?', 'Yes. Click the part on the artwork, then say what it should do. It works best when the SVG keeps its shapes separate, because a drawing merged into a single path moves as one piece.'],
  ['Which SVG files work?', 'Any vector SVG up to 50 MB, including files from Figma, Illustrator, Inkscape and Canva. Export photos and embedded images as vector shapes first, because Lottie leaves them out.'],
  ['Can I use animations made with Reframe commercially?', 'Yes. You keep all rights to the SVGs you upload and the animations you create, so you can use them in commercial work, client projects and products you sell, as long as you have the rights to the original SVG. Reframe doesn’t claim ownership or ask for credit.'],
  ['Does Reframe keep my files?', 'Not unless you ask it to. Without an account no copy is kept after your file is checked. If you sign in, your projects are saved to your account, and a share link keeps its animation for 7 days.'],
  ['Does it work on a phone?', 'The editor needs a computer. Share links and everything you export play on any device.'],
]
