// Content for animated-svg-vs-lottie-vs-gif, shared by the page and its social image.
//
// The file sizes were measured on 26 Dec 2026 by running four of the site's
// samples (bloom, loader, toggle, buddy) through Reframe's own exporters:
// loop on, 6% padding, sample background, GIF (900 px) and WebM (720 px) at 100%
// quality and 25 fps, no watermark. Sizes are in KB of 1,000 bytes; compressed means gzip.
// Measure again if the exporters or the samples change.
import type { LandingConfig } from '@/components/seo/Landing'
import { IS_IT_FREE } from '@/lib/seo/offer-copy'

export const config: LandingConfig = {
  path: '/animated-svg-vs-lottie-vs-gif',
  eyebrow: 'Animation formats',
  title: 'Animated SVG vs Lottie vs GIF vs WebM, Measured | Reframe',
  description:
    'Which animation format should you use? The same four animations exported as animated SVG, Lottie, GIF and WebM, with real file sizes and where each one works.',
  h1: 'Animated SVG vs Lottie vs GIF vs WebM',
  heroSubhead:
    'Use animated SVG on a web page, Lottie when your app’s code has to control the animation, GIF for email, chat and slides, and WebM where video plays. In our test, the animated SVG was the smallest file every time.',
  primaryCta: 'Animate an SVG free',
  art: { sample: 'planet', caption: 'Try “Send the moon around the planet, forever.”' },
  tables: [
    {
      heading: 'The four formats at a glance',
      intro: 'All four can show the same animation. They differ in where they play and what they need.',
      columns: ['', 'Animated SVG', 'Lottie', 'GIF', 'WebM'],
      rows: [
        ['Best for', 'Web pages', 'Apps and interactive interfaces', 'Email, chat and slides', 'Web video and social posts'],
        ['Needs a player', 'No', 'Yes, such as lottie-web', 'No', 'No'],
        ['Sharp at any size', 'Yes', 'Yes', 'No, it’s pixels', 'No, it’s pixels'],
        ['Your code can pause or reverse it', 'Only when the SVG is placed inside the page’s code', 'Yes', 'No', 'Pause and seek'],
        ['Colours and see-through edges', 'All colours, soft edges', 'All colours, soft edges', 'Up to 256 colours a frame, hard edges', 'Full video colour'],
      ],
    },
    {
      heading: 'The same animations, measured',
      intro: 'We exported four of our own sample animations from Reframe in every format. The drawings are shapes filled with gradients, with a few moving parts each.',
      columns: ['Animation', 'Animated SVG', 'Lottie', 'GIF', 'WebM'],
      rows: [
        ['Logo, 8 seconds', '8.4 KB', '36.4 KB', '30,268 KB', '3,774 KB'],
        ['Ring loader, 4 seconds', '6.6 KB', '17.4 KB', '10,866 KB', '1,852 KB'],
        ['Night switch, 4 seconds', '17.6 KB', '41.8 KB', '3,741 KB', '556 KB'],
        ['Waving character, 2.8 seconds', '7.8 KB', '20.0 KB', '3,747 KB', '609 KB'],
      ],
      note: 'Measured on 26 December 2026. GIF and WebM were exported at full quality and 25 frames a second, GIF at 900 pixels and WebM at 720. Lower settings give smaller files, and so do flat colours: soft gradients like these are the hardest thing for a GIF to store. Most web servers compress SVG and Lottie as they send them, which brought these to under 2 KB and about 2 to 4 KB. The Lottie sizes leave out the player your page also has to load. Detailed drawings give bigger SVG and Lottie files.',
    },
  ],
  howHeading: 'How to choose a format',
  howSubhead: 'Start from the place the animation will play.',
  steps: [
    ['On a web page: animated SVG', 'Add it with a normal image tag. It stays sharp on every screen and there’s no player to load.'],
    ['In an app, or controlled by code: Lottie', 'Choose Lottie when the animation has to start on a tap, follow progress, pause or run backwards.'],
    ['In an email, a chat or a deck: GIF', 'GIF plays in almost everything. Lower the quality or the frame rate if the file has to be small.'],
    ['In a video player or a social post: WebM', 'Choose WebM when a site or tool asks for video. It was much smaller than the GIF in every test above.'],
  ],
  whyHeading: 'Why the sizes are so different',
  whyParagraphs: [
    'Animated SVG and Lottie store instructions: this shape, this colour, move it here by then. A longer animation adds very little. GIF and WebM store pictures, one for each moment, so size grows with length, dimensions and frame rate.',
    'Between the two that store instructions, our animated SVG files were smaller because they keep a few keyframes and let the browser work out the rest. Reframe’s Lottie files write out the motion 30 times a second. Other tools write Lottie differently, so theirs can be smaller or larger.',
    'Size isn’t the whole choice. Lottie doesn’t carry every effect: stroke drawing, blur, skew and clipping are lost when you export from Reframe. Animated SVG keeps them all. GIF and WebM keep the look of every effect, as pixels.',
  ],
  faqs: [
    ['Is animated SVG better than Lottie?', 'For a web page where the animation just plays, usually yes: there’s no player to load, and the file is small. Lottie is better when your code needs to start, stop or reverse the animation, or when a mobile app has to play it.'],
    ['Is Lottie smaller than GIF?', 'In our test, much smaller. Four animations came to 17 to 42 KB as Lottie and 3.7 to 30 MB as full-quality GIF. A web page also has to load a Lottie player, which it only needs once.'],
    ['Can I use an animated SVG in an email?', 'Not reliably, because many email apps don’t show SVG images. Use a GIF in email, and keep the animated SVG for your website.'],
    ['Does an animated SVG play in an image tag?', 'Yes. An SVG animated with CSS, which is what Reframe exports, plays in a normal image tag in current browsers. Your page’s code can’t control it there, so use Lottie if you need that.'],
    ['Is WebM smaller than GIF?', 'Usually. It was about six to eight times smaller for the four animations we measured, though our WebM files are 720 pixels wide and our GIFs 900.'],
    ['Can I export one animation in all four formats?', `Yes. Animate your SVG in Reframe once, then export it as animated SVG, Lottie, GIF and WebM. ${IS_IT_FREE}`],
  ],
  finalHeading: 'One animation, all four formats',
  finalSubhead: 'Animate your SVG once, then export the file each place needs.',
  breadcrumbName: 'Animated SVG vs Lottie vs GIF',
  howToName: 'How to choose an animation format',
  howToDescription: 'Pick animated SVG, Lottie, GIF or WebM from where the animation will play.',
}
