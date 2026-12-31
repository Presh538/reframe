/**
 * Everything the homepage, the menus and the guide template say in English.
 *
 * This is also the shape every other language has to fill: SiteCopy is taken
 * from it, so a string added here and missing elsewhere does not compile.
 * Words in {braces} are filled in where the text is shown.
 */
import { FREE_CLEAN_EXPORTS_PER_MONTH, PRICE, PROJECT_PASS_AI_CREDITS, PROJECT_PASS_DAYS } from '@/lib/billing/offer'
import { FREE_PROJECT_LIMIT } from '@/lib/projects/format'
import { IS_IT_FREE } from '@/lib/seo/offer-copy'
import AI_DEMO from '@/lib/start/ai-demo.json'

type Pair = [first: string, second: string]
const pairs = (...items: Pair[]) => items

/** What was asked in the film, and what the AI said. */
const ASKED = { jump: AI_DEMO[0], wave: AI_DEMO[1] }

export const en = {
  /** Search results, social cards and structured data. */
  meta: {
    title: 'Reframe — Free AI SVG Animator Online',
    description: 'Free online SVG animator with AI. Describe the motion in plain English or pick a preset, then export animated SVG, GIF, WebM or Lottie. No After Effects.',
    /** One line, for AI answer engines. */
    tagline: 'Free AI-powered SVG animator: type a prompt or pick a preset, then export animated SVG, GIF, WebM or Lottie.',
    category: 'SVG Animation Tool',
    requirements: 'Requires JavaScript. Works in all modern browsers.',
    organization: 'Maker of Reframe, the online SVG animator at reframeo.com. Not affiliated with other products called Reframe.',
    offers: {
      free: { name: 'Free', description: `Animate in the browser without an account. A free account includes ${FREE_CLEAN_EXPORTS_PER_MONTH} clean exports a month in any format.` },
      credits: { name: '25 AI credits', description: 'One-off pack of 25 AI generations. Credits never expire.' },
      pass: { name: 'Project Pass', description: `One-off. Unlimited clean exports of one artwork for ${PROJECT_PASS_DAYS} days.` },
      pro: { name: 'Pro', description: 'Monthly. Unlimited clean exports and 300 AI generations a month.' },
    },
    features: [
      'AI animation prompts — describe the motion in plain English and AI applies it',
      '35 ready-made animation styles',
      'Export animated SVG as GIF',
      'Export as WebM video',
      'Export as Lottie JSON',
      'Transparent background GIF',
      'Adjustable quality and frame rate on export',
      'No code required',
      'Drag and drop SVG upload',
      'Speed and easing controls',
      'Per-element animation targeting',
      'Shareable animation preview links',
    ],
    howToName: 'How to animate an SVG online with Reframe',
    howToDescription: 'Animate any SVG with an AI prompt or a ready-made style, and export it.',
  },

  nav: {
    home: 'Reframe home', main: 'Main', sections: 'Sections', product: 'Product', guides: 'Guides',
    menu: 'Menu', closeMenu: 'Close menu', editor: 'Open editor', signIn: 'Sign in', seeHow: 'See how it works',
    how: 'How it works', styles: 'Styles', uses: 'Examples', pricing: 'Pricing',
    toLight: 'Switch to the light theme', toDark: 'Switch to the dark theme',
    cards: {
      ai: 'Say it, and it moves', styles: '35 ready-made styles', formats: 'SVG, CSS, Lottie, GIF or WebM',
      measured: 'Four formats, measured', figma: 'From Figma to a moving file',
    },
    groups: { animate: 'Animate', export: 'Export', compare: 'Compare' },
  },

  footer: {
    line: 'Reframe turns still SVGs into motion, in your browser.',
    all: 'All guides', about: 'About', contact: 'Contact', privacy: 'Privacy', terms: 'Terms', languages: 'Languages',
  },

  start: {
    title: 'Animate any SVG with a sentence',
    lead: 'For designers and developers who need motion without After Effects. Say how it should move, then export a GIF, WebM, Lottie or animated SVG.',
    promptLabel: 'Describe how your SVG should move',
    placeholder: 'Describe the motion, for example: draw the logo, then fill it with colour',
    drop: 'Or drop an SVG anywhere', next: 'Next, choose the SVG to animate',
    upload: 'Upload an SVG', choose: 'Choose SVG and animate',
    note: `Free to try, no account needed. A free account adds ${FREE_CLEAN_EXPORTS_PER_MONTH} exports a month without a watermark.`,
    dropping: 'Drop to open in the editor',
    samples: 'Sample animations', openSample: 'Open the {name} animation in the editor', open: 'Open',
    tooLarge: 'That file is too large. The limit is 50 MB.', notSvg: 'File must be an SVG (.svg)',
  },

  /** What the drawings show. */
  samples: {
    bloom: 'Bloom logo', hey: 'Hey lettering', loader: 'Ring loader', planet: 'Ringed planet', payment: 'Tap to pay', jelly: 'Jellyfish',
    buddy: 'Waving buddy', layers: 'Stacked layers', toggle: 'Night switch', sunrise: 'Desert sunrise', player: 'Music player', poster: 'Motion poster',
  },

  film: {
    title: 'How do you animate an SVG?',
    strong: 'Like this.', lead: 'One drawing, two sentences, one click on an arm.',
    note: 'Recorded in the Reframe editor with the AI’s own answers. Only the waiting is cut.',
    name: 'How to animate an SVG with AI in Reframe',
    description: 'A character is animated in the Reframe editor: add the SVG, describe a jump and a blink, click the arm and ask for a wave, set a background colour, then choose an export format.',
    play: 'Play the film', pause: 'Pause the film',
    /** In the order of FILM_CHAPTERS. These are also the steps of the how-to. */
    chapters: {
      add: { title: 'Add your SVG', text: 'Drop in a logo, icon or illustration.' },
      describe: { title: 'Say how it moves', text: '“Jump for joy and blink, on a loop.” The AI animates the right parts.' },
      part: { title: 'Change one part', text: 'Click the arm and ask for a wave. The rest stays as it was.' },
      look: { title: 'Set the look', text: 'Pick a background, change colours, adjust speed and easing.' },
      export: { title: 'Export it', text: 'Choose GIF, WebM, Lottie, CSS or animated SVG, or share a link.' },
    },
  },

  what: {
    title: 'What is Reframe?',
    /** In one passage an answer engine can quote. */
    text: 'Reframe is a free AI SVG animator that runs online. You add a logo, icon or illustration, say how it should move, and export it as a GIF, WebM, Lottie, CSS or animated SVG. There is no code to write and nothing to install.',
  },

  features: {
    title: 'Ask for it, then make it yours',
    say: {
      title: 'Say it in plain words',
      text: 'Describe the motion the way you’d tell a colleague. The AI reads the shapes in your file and moves the ones you mean.',
      points: pairs(['Keep talking', 'Ask for changes, or press Calmer or Livelier.'], ['Go back', 'Every answer is kept as a version.']),
      asked: ASKED.jump.prompt, answered: ASKED.jump.reply,
    },
    part: {
      title: 'Change one part, leave the rest',
      text: 'Click an arm, a letter or an icon and say what it should do. Whatever you already liked keeps moving as it did.',
      points: pairs(['Pick on the artwork', 'Hold Shift to choose more than one.'], ['Go deeper', 'Double-click to reach inside a group.']),
      name: 'Arm right',
      asked: ASKED.wave.prompt, answered: ASKED.wave.reply,
    },
    tune: {
      title: 'Tune it by hand',
      text: 'Every animation comes with real controls. These three work, so try them.',
      points: pairs(['Motion', 'Duration, delay, repeat, direction and easing.'], ['Artwork', 'Background, padding and every colour in the file.']),
      duration: 'Duration', easing: 'Easing', background: 'Background',
      smooth: 'Smooth', spring: 'Spring', linear: 'Linear',
      lime: 'Lime', lilac: 'Lilac', pink: 'Pink', cream: 'Cream',
    },
  },

  details: {
    title: 'Small things, done properly',
    colour: { name: 'Every colour', text: 'Change any plain or gradient colour in the file without going back to Figma.' },
    gif: { name: 'Transparent GIFs', text: 'Leave the background out and drop the animation on any page or slide.' },
    lottie: { name: 'No Lottie surprises', text: 'See which effects won’t carry over before you download the file.' },
    link: { name: 'Share a link', text: 'Send a client the moving version. The link works for 7 days.' },
    projects: { name: 'Saved projects', text: 'Sign in, and your work is where you left it.' },
    private: { name: 'Your files stay yours', text: 'Without an account, we don’t keep a copy after the safety check.' },
  },

  styles: {
    title: 'Or start from 35 ready-made styles',
    strong: 'No prompt needed.', lead: 'Pick a style and it opens in the editor.',
    label: 'Style sets', open: 'Open the {name} style in the editor',
    own: 'Or describe your own', ownText: 'The AI makes it for your drawing.',
    sets: { Logo: 'Logo', Icon: 'Icon', Illustration: 'Illustration', UI: 'UI' },
  },

  uses: {
    title: 'What can you animate?',
    bloom: { title: 'Logos', text: 'For a site header, a video or a loading screen.', prompt: 'Turn slowly while the petals breathe', link: 'Animate a logo' },
    loader: { title: 'Loaders', text: 'Spinners that stay sharp at any size.', prompt: 'Spin each ring at its own pace, forever', link: 'Make a loader' },
    toggle: { title: 'Icons', text: 'Small moves that show what changed.', prompt: 'Slide the moon across and turn night into day', link: 'Animate an icon' },
    payment: { title: 'Product moments', text: 'Success screens and onboarding, as Lottie for your app.', prompt: 'Tap the card on the reader, then pop in the tick', link: 'Export to Lottie' },
    jelly: { title: 'Characters and illustrations', text: 'Each part moves on its own, so drawings feel alive.', prompt: 'Float up and down while the tentacles sway', link: 'Animate with AI' },
    poster: { title: 'Slides and social posts', text: 'GIFs for a deck, an email or a chat.', prompt: 'Stretch the lines one after another, like a wave', link: 'Make a GIF' },
  },

  formats: {
    title: 'Which format should you export?',
    strong: 'Animated SVG for web pages, Lottie for apps.', lead: 'GIF for email and slides, WebM where video plays.',
    columns: { format: 'Format', best: 'Best for', keeps: 'What it keeps', know: 'Good to know' },
    svg: { name: 'Animated SVG', best: 'Web pages', keeps: 'Every effect, sharp at any size', know: 'Add it with a normal image tag' },
    css: { name: 'CSS and HTML', best: 'Your own website code', keeps: 'Every effect, sharp at any size', know: 'No scripts, and it stays still for people who prefer less motion' },
    lottie: { name: 'Lottie', best: 'Apps and websites with a Lottie player', keeps: 'Movement, scale, rotation and fades', know: 'You see what won’t carry over before you download' },
    gif: { name: 'GIF', best: 'Email, chat and slides', keeps: 'Every effect, as pixels', know: 'Can have a transparent background' },
    webm: { name: 'WebM', best: 'Websites and social posts', keeps: 'Every effect, as video', know: 'Often smaller than a GIF' },
    more: 'See the same animations measured in four formats',
  },

  pricing: {
    titleLines: ['Free to make.', 'Pay when you need\u00a0more.'],
    free: { name: 'Free', price: '$0', per: 'No account needed to start', action: 'Start free',
      points: ['Every style and setting', `${FREE_CLEAN_EXPORTS_PER_MONTH} clean exports a month with a free account`, `${FREE_PROJECT_LIMIT} saved projects`] },
    pass: { name: 'Project Pass', price: PRICE.projectPass as string, per: 'Once, for one artwork', action: 'Get the pass',
      points: [`Unlimited clean exports for ${PROJECT_PASS_DAYS} days`, `${PROJECT_PASS_AI_CREDITS} AI generations`, 'No renewal'] },
    pro: { name: 'Pro', price: PRICE.pro as string, per: 'A month, cancel anytime', action: 'Go Pro',
      points: ['Unlimited clean exports of any artwork', '300 AI generations a month', 'Unlimited saved projects'] },
  },

  faqTitle: 'Questions, answered',
  faqs: pairs(
    ['Can I animate an SVG using AI?', 'Yes. Describe the motion in plain English, for example “make the logo bounce in slowly”, and the AI animates the parts of your drawing. You can then ask for changes, click one part to change only that, or adjust the settings yourself.'],
    ['Is Reframe free to use?', IS_IT_FREE],
    ['Do I need After Effects or coding to animate an SVG?', 'No. Everything happens in your browser, with a plain-English prompt or a one-click style. There is nothing to install and no code to write.'],
    ['What formats can I export my animation to?', 'Animated SVG, plain CSS with matching HTML, GIF (including transparent background), WebM video and Lottie JSON. GIF and WebM have adjustable quality and frame rate.'],
    ['How do I turn an SVG into a Lottie file?', 'Open the SVG in Reframe, animate it with a prompt or a style, and choose Lottie when you export. You get a standard Lottie JSON file. A few effects, such as blur and line drawing, don’t carry over to Lottie, and Reframe lists them before you download.'],
    ['Can I animate only one part of an SVG?', 'Yes. Click the part on the artwork, then say what it should do. It works best when the SVG keeps its shapes separate, because a drawing merged into a single path moves as one piece.'],
    ['Which SVG files work?', 'Any vector SVG up to 50 MB, including files from Figma, Illustrator, Inkscape and Canva. Export photos and embedded images as vector shapes first, because Lottie leaves them out.'],
    ['Can I use animations made with Reframe commercially?', 'Yes. You keep all rights to the SVGs you upload and the animations you create, so you can use them in commercial work, client projects and products you sell, as long as you have the rights to the original SVG. Reframe doesn’t claim ownership or ask for credit.'],
    ['Does Reframe keep my files?', 'Not unless you ask it to. Without an account no copy is kept after your file is checked. If you sign in, your projects are saved to your account, and a share link keeps its animation for 7 days.'],
    ['Does it work on a phone?', 'Yes. On a phone, presets and settings open as sheets under the artwork, and you pinch to zoom. A computer gives you more room and keyboard shortcuts. Share links and everything you export play on any device.'],
  ),

  closing: { title: 'What will you make move?', action: 'Animate an SVG', note: 'Free, and no account needed to try it.' },

  /** The words around every guide's own content. */
  guide: {
    breadcrumb: 'Breadcrumb', home: 'Home', watch: 'Watch it work', updated: 'Updated',
    art: '{name}, animated in Reframe', related: 'Keep reading',
    sources: '{about} details checked on {date} from:', sourcesNote: 'Plans and features change, so check their site before you decide.',
  },
}

export type SiteCopy = typeof en
