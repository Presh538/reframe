import { ArrowRightIcon, CaretDownIcon, CheckIcon, FolderSimpleIcon, GifIcon, LinkSimpleIcon, LockSimpleIcon, PaletteIcon, SealCheckIcon, SparkleIcon } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { FREE_CLEAN_EXPORTS_PER_MONTH, PRICE, PROJECT_PASS_AI_CREDITS, PROJECT_PASS_DAYS } from '@/lib/billing/offer'
import type { AnimationPlan } from '@/lib/custom-animation/schema'
import { FREE_PROJECT_LIMIT } from '@/lib/projects/format'
import { EDITOR_PATH } from '@/lib/routes'
import { HOME_FAQS, WHAT_IS_REFRAME } from '@/lib/seo/home'
import AI_DEMO from '@/lib/start/ai-demo.json'
import { getSample, sampleMarkup } from '@/lib/start/samples'
import { BuyButton } from './BuyButton'
import { Film } from './Film'
import styles from './HomeSections.module.css'
import { HomeTracking } from './HomeTracking'
import { SiteFooter } from './SiteFooter'
import { StyleGallery } from './StyleGallery'
import { TuneDemo } from './TuneDemo'

const tile = (colour: string) => ({ '--tile': colour }) as CSSProperties
const BUDDY = getSample('buddy')

/** The two answers the AI gave in the film: what was asked, what it said, and the motion it made. */
const [JUMP, WAVE] = AI_DEMO.map(({ prompt, reply, plan }, index) => ({
  prompt, reply,
  html: {
    __html: sampleMarkup({
      ...BUDDY,
      id: `ai-${index}`,
      plan: plan as AnimationPlan,
      // Last in the group, so it hops with the body and no part's number changes.
      source: index ? BUDDY.source.replace('</g><ellipse id="shadow"', '<rect x="228" y="86" width="54" height="84" rx="8" fill="none" stroke="#2F5BFF" stroke-width="3" stroke-dasharray="7 6"/></g><ellipse id="shadow"') : BUDDY.source,
    }),
  },
}))

/** The reader runs off the bottom of its frame, for tiles that crop it. Above a caption it has to end. */
const WHOLE_READER = getSample('payment').source
  .replace('viewBox="0 0 400 400"', 'viewBox="0 0 400 456"')
  .replace('cy="396"', 'cy="438"').replace('height="460"', 'height="226"').replace('height="458"', 'height="224"')

const USES: { sample: string; title: string; text: string; prompt: string; guide: [path: string, label: string]; dark?: boolean }[] = [
  { sample: 'bloom', title: 'Logos', text: 'For a site header, a video or a loading screen.', prompt: 'Turn slowly while the petals breathe', guide: ['/animated-svg-logo', 'Animate a logo'], dark: true },
  { sample: 'loader', title: 'Loaders', text: 'Spinners that stay sharp at any size.', prompt: 'Spin each ring at its own pace, forever', guide: ['/svg-loading-animation', 'Make a loader'], dark: true },
  { sample: 'toggle', title: 'Icons', text: 'Small moves that show what changed.', prompt: 'Slide the moon across and turn night into day', guide: ['/animate-svg-icon', 'Animate an icon'] },
  { sample: 'payment', title: 'Product moments', text: 'Success screens and onboarding, as Lottie for your app.', prompt: 'Tap the card on the reader, then pop in the tick', guide: ['/svg-to-lottie', 'Export to Lottie'] },
  { sample: 'jelly', title: 'Characters and illustrations', text: 'Each part moves on its own, so drawings feel alive.', prompt: 'Float up and down while the tentacles sway', guide: ['/animate-svg-with-ai', 'Animate with AI'], dark: true },
  { sample: 'poster', title: 'Slides and social posts', text: 'GIFs for a deck, an email or a chat.', prompt: 'Stretch the lines one after another, like a wave', guide: ['/svg-to-gif', 'Make a GIF'] },
]

const FORMATS: { name: string; best: string; keeps: string; know: string; guide?: [path: string, label: string] }[] = [
  { name: 'Animated SVG', best: 'Web pages', keeps: 'Every effect, sharp at any size', know: 'Add it with a normal image tag', guide: ['/animated-svg-logo', 'Animated logos'] },
  { name: 'Lottie', best: 'Apps and websites with a Lottie player', keeps: 'Movement, scale, rotation and fades', know: 'You see what won’t carry over before you download', guide: ['/svg-to-lottie', 'SVG to Lottie'] },
  { name: 'GIF', best: 'Email, chat and slides', keeps: 'Every effect, as pixels', know: 'Can have a transparent background', guide: ['/svg-to-gif', 'SVG to GIF'] },
  { name: 'WebM', best: 'Websites and social posts', keeps: 'Every effect, as video', know: 'Often smaller than a GIF' },
]

const PLANS: { name: string; price: string; per: string; points: string[]; action: ReactNode; lead?: boolean }[] = [
  {
    name: 'Free', price: '$0', per: 'No account needed to start',
    points: ['Every style and setting', `${FREE_CLEAN_EXPORTS_PER_MONTH} clean exports a month with a free account`, `${FREE_PROJECT_LIMIT} saved projects`],
    action: <Link href={EDITOR_PATH} data-track="pricing:free" className={buttonClass({ size: 'lg', block: true })}>Start free</Link>,
  },
  {
    name: 'Project Pass', price: PRICE.projectPass, per: 'Once, for one artwork',
    points: [`Unlimited clean exports for ${PROJECT_PASS_DAYS} days`, `${PROJECT_PASS_AI_CREDITS} AI generations`, 'No renewal'],
    action: <BuyButton source="pricing_pass">Get the pass</BuyButton>,
  },
  {
    name: 'Pro', price: PRICE.pro, per: 'A month, cancel anytime', lead: true,
    points: ['Unlimited clean exports of any artwork', '300 AI generations a month', 'Unlimited saved projects'],
    action: <BuyButton source="pricing_pro" primary>Go Pro</BuyButton>,
  },
]

const DETAILS: { icon: typeof PaletteIcon; name: string; text: string }[] = [
  { icon: PaletteIcon, name: 'Every colour', text: 'Change any plain or gradient colour in the file without going back to Figma.' },
  { icon: GifIcon, name: 'Transparent GIFs', text: 'Leave the background out and drop the animation on any page or slide.' },
  { icon: SealCheckIcon, name: 'No Lottie surprises', text: 'See which effects won’t carry over before you download the file.' },
  { icon: LinkSimpleIcon, name: 'Share a link', text: 'Send a client the moving version. The link works for 7 days.' },
  { icon: FolderSimpleIcon, name: 'Saved projects', text: 'Sign in, and your work is where you left it.' },
  { icon: LockSimpleIcon, name: 'Your files stay yours', text: 'Without an account, we don’t keep a copy after the safety check.' },
]

const WORDS = WHAT_IS_REFRAME.split(' ')

function Chat({ part, prompt, reply }: { part?: string; prompt: string; reply: string }) {
  return (
    <div className={styles.chat}>
      <p className={styles.asked}>{part && <span className={styles.part}>{part}</span>}{prompt}</p>
      <p className={styles.replied}><SparkleIcon size={14} weight="fill" aria-hidden="true" />{reply}</p>
    </div>
  )
}

function Feature({ colour, dark, title, text, points, children }: { colour: string; dark?: boolean; title: string; text: string; points: [string, string][]; children: ReactNode }) {
  return (
    <li className={styles.feature} style={tile(colour)} data-dark={dark}>
      <div className={styles.featureText}>
        <h3>{title}</h3>
        <p>{text}</p>
        <dl>{points.map(([name, detail]) => <div key={name}><dt>{name}</dt><dd>{detail}</dd></div>)}</dl>
      </div>
      <div className={styles.featureArt}>{children}</div>
    </li>
  )
}

/** Everything on the homepage below the first screen. */
export function HomeSections() {
  return (
    <div className={styles.sections}>
      <HomeTracking />

      <section id="how" data-section="film" className={styles.panel} aria-labelledby="how-title">
        <h2 id="how-title" className={styles.big}>How do you animate an SVG?</h2>
        <p className={styles.panelLead}><strong>Like this.</strong> One drawing, two sentences, one click on an arm.</p>
        <Film />
        <p className={styles.small}>Recorded in the Reframe editor with the AI’s own answers. Only the waiting is cut.</p>
      </section>

      <section data-section="what" className={styles.what} aria-labelledby="what-title">
        <h2 id="what-title">What is Reframe?</h2>
        {/* Fills in as it is scrolled past, where the browser can do that. */}
        <p style={{ '--words': WORDS.length } as CSSProperties}>
          {WORDS.map((word, index) => <span key={index} style={{ '--word': index } as CSSProperties}>{word} </span>)}
        </p>
      </section>

      <section data-section="features" aria-labelledby="features-title">
        <h2 id="features-title" className={styles.big}>Ask for it, then make it yours</h2>
        <ul className={styles.features}>
          <Feature
            colour="#C9B6FF"
            title="Say it in plain words"
            text="Describe the motion the way you’d tell a colleague. The AI reads the shapes in your file and moves the ones you mean."
            points={[['Keep talking', 'Ask for changes, or press Calmer or Livelier.'], ['Go back', 'Every answer is kept as a version.']]}
          >
            <div className={styles.art} aria-hidden="true" dangerouslySetInnerHTML={JUMP.html} />
            <Chat {...JUMP} />
          </Feature>
          <Feature
            colour="#FFB3D1"
            title="Change one part, leave the rest"
            text="Click an arm, a letter or an icon and say what it should do. Whatever you already liked keeps moving as it did."
            points={[['Pick on the artwork', 'Hold Shift to choose more than one.'], ['Go deeper', 'Double-click to reach inside a group.']]}
          >
            <div className={styles.art} aria-hidden="true" dangerouslySetInnerHTML={WAVE.html} />
            <Chat part="Arm right" {...WAVE} />
          </Feature>
          <Feature
            colour="#16161A"
            dark
            title="Tune it by hand"
            text="Every animation comes with real controls. These three work, so try them."
            points={[['Motion', 'Duration, delay, repeat, direction and easing.'], ['Artwork', 'Background, padding and every colour in the file.']]}
          >
            <TuneDemo />
          </Feature>
        </ul>
      </section>

      <section data-section="details" className={styles.details} aria-labelledby="details-title">
        <h2 id="details-title" className={styles.big}>Small things, done properly</h2>
        <ul>
          {DETAILS.map(({ icon: Mark, name, text }) => (
            <li key={name}><h3><Mark size={20} weight="bold" aria-hidden="true" />{name}</h3><p>{text}</p></li>
          ))}
        </ul>
      </section>

      <section id="styles" data-section="styles" className={styles.anchor} aria-labelledby="styles-title">
        <h2 id="styles-title" className={styles.big}>Or start from 35 ready-made styles</h2>
        <p className={styles.lead}><strong>No prompt needed.</strong> Pick a style and it opens in the editor.</p>
        <StyleGallery />
      </section>

      <section id="uses" data-section="uses" className={styles.anchor} aria-labelledby="uses-title">
        <h2 id="uses-title" className={styles.big}>What can you animate?</h2>
        <ul className={styles.uses}>
          {USES.map(({ sample: id, title, text, prompt, guide, dark }) => {
            const sample = getSample(id)
            const source = id === 'payment' ? WHOLE_READER : sample.source
            return (
              <li key={id} className={styles.use} style={tile(sample.background)} data-dark={dark}>
                <p className={styles.usePrompt}>“{prompt}”</p>
                <div className={styles.useArt} aria-hidden="true" dangerouslySetInnerHTML={{ __html: sampleMarkup({ ...sample, source, id: `use-${id}` }) }} />
                <div className={styles.useText}>
                  <h3>{title}</h3>
                  <p>{text}</p>
                  <Link href={guide[0]} data-track={`uses:${guide[0]}`}>{guide[1]}<ArrowRightIcon size={14} aria-hidden="true" /></Link>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section id="formats" data-section="formats" className={styles.anchor} aria-labelledby="formats-title">
        <h2 id="formats-title" className={styles.big}>Which format should you export?</h2>
        <p className={styles.lead}><strong>Animated SVG for web pages, Lottie for apps.</strong> GIF for email and slides, WebM where video plays.</p>
        <div className={styles.tableBox}>
          <table className={styles.table}>
            <thead><tr><th scope="col">Format</th><th scope="col">Best for</th><th scope="col">What it keeps</th><th scope="col">Good to know</th></tr></thead>
            <tbody>
              {FORMATS.map(({ name, best, keeps, know, guide }) => (
                <tr key={name}>
                  <th scope="row">{guide ? <Link href={guide[0]} data-track={`formats:${guide[0]}`} aria-label={`${name}: ${guide[1]}`}>{name}</Link> : name}</th>
                  <td data-label="Best for">{best}</td><td data-label="What it keeps">{keeps}</td><td data-label="Good to know">{know}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={styles.more}><Link href="/animated-svg-vs-lottie-vs-gif" data-track="formats:/animated-svg-vs-lottie-vs-gif">See the same animations measured in all four<ArrowRightIcon size={14} aria-hidden="true" /></Link></p>
      </section>

      <section id="pricing" data-section="pricing" className={styles.anchor} aria-labelledby="pricing-title">
        <h2 id="pricing-title" className={styles.big}>Free to make. <br />Pay when you need&nbsp;more.</h2>
        <ul className={styles.plans}>
          {PLANS.map(({ name, price, per, points, action, lead }) => (
            <li key={name} className={styles.plan} data-lead={lead}>
              <h3>{name}</h3>
              <p className={styles.price}>{price}</p>
              <p className={styles.per}>{per}</p>
              <ul className={styles.points}>
                {points.map(point => <li key={point}><CheckIcon size={14} aria-hidden="true" />{point}</li>)}
              </ul>
              {action}
            </li>
          ))}
        </ul>
      </section>

      <section data-section="faq" className={styles.questions} aria-labelledby="faq-title">
        <h2 id="faq-title" className={styles.big}>Questions, answered</h2>
        <div className={styles.faqs}>
          {HOME_FAQS.map(([question, answer]) => (
            <details key={question} className={styles.faq} data-question={question}>
              <summary><h3>{question}</h3><CaretDownIcon size={16} aria-hidden="true" /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section data-section="closing" className={styles.closing} aria-labelledby="closing-title">
        <h2 id="closing-title">What will you make move?</h2>
        <Link href={EDITOR_PATH} data-track="closing:editor" className={buttonClass({ variant: 'primary', size: 'xl' })}>Animate an SVG</Link>
        <p>Free, and no account needed to try it.</p>
        <div className={styles.closingArt} aria-hidden="true" dangerouslySetInnerHTML={{ __html: sampleMarkup({ ...getSample('player'), id: 'closing', source: getSample('player').source.replace(/url\(#glow-\w+\)/g, 'none') }) }} />
      </section>

      <SiteFooter />
    </div>
  )
}
