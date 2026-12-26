// Content for svg-to-gif, shared by the page and its social image.
import type { LandingConfig } from '@/components/seo/Landing'
import { IS_IT_FREE } from '@/lib/seo/offer-copy'

export const config: LandingConfig = {
  path: '/svg-to-gif',
  eyebrow: 'SVG to GIF Converter',
  title: 'SVG to GIF — Animate & Export Free Online | Reframe',
  description:
    'Convert SVG to an animated GIF for free. Animate with AI or a preset, then export a high-quality GIF with a transparent background. No code needed.',
  h1: 'SVG to GIF — animate it, then export a clean GIF',
  heroSubhead:
    'Reframe turns static SVGs into animated GIFs in your browser, free. Add motion with an AI prompt or a one-click preset, then export a crisp GIF with a transparent background and the frame rate and quality you choose.',
  primaryCta: 'Convert SVG to GIF free',
  art: { sample: 'hey', caption: 'Try “Bounce the letters in, one by one.”' },
  howHeading: 'How to convert an SVG to a GIF',
  howSubhead: 'Animate first, then export — all in the browser.',
  steps: [
    ['Upload your SVG', 'Drag and drop any SVG file into Reframe. Nothing to install. The file is checked and cleaned for safety, and we don’t keep a copy unless you’re signed in.'],
    ['Add motion', 'Describe the animation in plain English for the AI to apply, or pick a one-click preset. A static SVG works too if you just want a clean loop.'],
    ['Set quality and frame rate', 'Choose your export quality (10–100%) and frame rate (5–50 FPS). Higher values give smoother, sharper GIFs; lower values keep file size down.'],
    ['Export the GIF', 'Export to GIF — with an optional transparent background — and download instantly.'],
  ],
  whyHeading: 'Why export SVG as GIF?',
  whyParagraphs: [
    'SVG is perfect for the web, but GIF goes everywhere SVG can’t — Slack, email, X/Twitter, Discord, README files, and presentations all accept GIF but not animated SVG. Converting an animated SVG to GIF lets your motion play anywhere, with no embed code or special support required. For your own website, export the animated SVG instead: it stays sharp at any size and is usually a smaller file.',
    'Reframe handles the whole pipeline in one place: animate the SVG, then export a GIF tuned to your needs — transparent background for overlays, higher frame rate for smooth motion, or lower quality for a lightweight file. It runs in the browser and needs no After Effects, plugins, or code.',
  ],
  faqs: [
    ['How do I convert an SVG to an animated GIF?', 'Upload your SVG to Reframe, animate it with an AI prompt or a preset, set your quality and frame rate, then export to GIF. It all happens in your browser. Sign in free for GIFs without a watermark.'],
    ['Can I export a GIF with a transparent background?', 'Yes. Reframe supports transparent-background GIF export, so your animation sits cleanly over any color or image.'],
    ['Can I control the GIF quality and frame rate?', 'Yes. You can set quality from 10% to 100% and frame rate from 5 to 50 FPS, trading smoothness and sharpness against file size.'],
    ['Should I use a GIF or an animated SVG?', 'Use a GIF where SVG isn’t accepted: email, chat, social posts and slides. Use an animated SVG on a website, where it stays sharp at any size and needs no player. Reframe exports both from the same animation.'],
    ['Why does my GIF look different from the SVG?', 'GIF holds at most 256 colours per frame, and each pixel is either solid or fully transparent. Soft shadows, gradients and faint edges can show banding or a hard edge. Export WebM or animated SVG if you need them smooth.'],
    ['Is the SVG to GIF converter free?', IS_IT_FREE],
  ],
  finalHeading: 'Turn your SVG into a GIF',
  finalSubhead: 'Animate it, tune the quality, and export a clean GIF in seconds.',
  breadcrumbName: 'SVG to GIF',
  howToName: 'How to convert an SVG to an animated GIF',
  howToDescription: 'Animate an SVG and export it as a high-quality GIF with adjustable frame rate.',
}
