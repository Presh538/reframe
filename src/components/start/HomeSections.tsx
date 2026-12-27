import { ArrowRightIcon, CaretDownIcon, CheckIcon, FolderSimpleIcon, GifIcon, LinkSimpleIcon, LockSimpleIcon, PaletteIcon, SealCheckIcon, SparkleIcon } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import type { CSSProperties, ReactNode } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { getCopy } from '@/content'
import type { AnimationPlan } from '@/lib/custom-animation/schema'
import { LOCALES, editorPath, type Locale } from '@/lib/i18n'
import { findGuide, guidePath, type GuideId } from '@/lib/seo/pages'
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

/** The two motions the AI made in the film. */
const [JUMP, WAVE] = AI_DEMO.map(({ plan }, index) => ({
  __html: sampleMarkup({
    ...BUDDY,
    id: `ai-${index}`,
    plan: plan as AnimationPlan,
    // Last in the group, so it hops with the body and no part's number changes.
    source: index ? BUDDY.source.replace('</g><ellipse id="shadow"', '<rect x="228" y="86" width="54" height="84" rx="8" fill="none" stroke="#2F5BFF" stroke-width="3" stroke-dasharray="7 6"/></g><ellipse id="shadow"') : BUDDY.source,
  }),
}))

/** The reader runs off the bottom of its frame, for tiles that crop it. Above a caption it has to end. */
const WHOLE_READER = getSample('payment').source
  .replace('viewBox="0 0 400 400"', 'viewBox="0 0 400 456"')
  .replace('cy="396"', 'cy="438"').replace('height="460"', 'height="226"').replace('height="458"', 'height="224"')

const USES = [
  { id: 'bloom', guide: '/animated-svg-logo', dark: true },
  { id: 'loader', guide: '/svg-loading-animation', dark: true },
  { id: 'toggle', guide: '/animate-svg-icon' },
  { id: 'payment', guide: '/svg-to-lottie' },
  { id: 'jelly', guide: '/animate-svg-with-ai', dark: true },
  { id: 'poster', guide: '/svg-to-gif' },
] satisfies { id: 'bloom' | 'loader' | 'toggle' | 'payment' | 'jelly' | 'poster'; guide: GuideId; dark?: boolean }[]

const FORMATS = [
  { id: 'svg', guide: '/animated-svg-logo' },
  { id: 'css' },
  { id: 'lottie', guide: '/svg-to-lottie' },
  { id: 'gif', guide: '/svg-to-gif' },
  { id: 'webm' },
] satisfies { id: 'svg' | 'css' | 'lottie' | 'gif' | 'webm'; guide?: GuideId }[]

const DETAILS = [
  ['colour', PaletteIcon], ['gif', GifIcon], ['lottie', SealCheckIcon],
  ['link', LinkSimpleIcon], ['projects', FolderSimpleIcon], ['private', LockSimpleIcon],
] as const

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
export function HomeSections({ locale }: { locale: Locale }) {
  const copy = getCopy(locale)
  const { film, what, features, details, uses, formats, pricing, closing } = copy
  const words = what.text.split(' ')
  const editor = editorPath(locale)
  const { quotes } = LOCALES[locale]
  const measured = guidePath(locale, '/animated-svg-vs-lottie-vs-gif')
  const plans = [
    { ...pricing.free, lead: false, button: <Link href={editor} data-track="pricing:free" className={buttonClass({ size: 'lg', block: true })}>{pricing.free.action}</Link> },
    { ...pricing.pass, lead: false, button: <BuyButton source="pricing_pass">{pricing.pass.action}</BuyButton> },
    { ...pricing.pro, lead: true, button: <BuyButton source="pricing_pro" primary>{pricing.pro.action}</BuyButton> },
  ]
  return (
    <div className={styles.sections}>
      <HomeTracking />

      <section id="how" data-section="film" className={styles.panel} aria-labelledby="how-title">
        <h2 id="how-title" className={styles.big}>{film.title}</h2>
        <p className={styles.panelLead}><strong>{film.strong}</strong> {film.lead}</p>
        <Film copy={film} />
        <p className={styles.small}>{film.note}</p>
      </section>

      <section data-section="what" className={styles.what} aria-labelledby="what-title">
        <h2 id="what-title">{what.title}</h2>
        {/* Fills in as it is scrolled past, where the browser can do that. */}
        <p style={{ '--words': words.length } as CSSProperties}>
          {words.map((word, index) => <span key={index} style={{ '--word': index } as CSSProperties}>{word} </span>)}
        </p>
      </section>

      <section data-section="features" aria-labelledby="features-title">
        <h2 id="features-title" className={styles.big}>{features.title}</h2>
        <ul className={styles.features}>
          <Feature
            colour="#C9B6FF"
            {...features.say}
          >
            <div className={styles.art} aria-hidden="true" dangerouslySetInnerHTML={JUMP} />
            <Chat prompt={features.say.asked} reply={features.say.answered} />
          </Feature>
          <Feature
            colour="#FFB3D1"
            {...features.part}
          >
            <div className={styles.art} aria-hidden="true" dangerouslySetInnerHTML={WAVE} />
            <Chat part={features.part.name} prompt={features.part.asked} reply={features.part.answered} />
          </Feature>
          <Feature
            colour="#16161A"
            dark
            {...features.tune}
          >
            <TuneDemo copy={features.tune} />
          </Feature>
        </ul>
      </section>

      <section data-section="details" className={styles.details} aria-labelledby="details-title">
        <h2 id="details-title" className={styles.big}>{details.title}</h2>
        <ul>
          {DETAILS.map(([id, Mark]) => (
            <li key={id}><h3><Mark size={20} weight="bold" aria-hidden="true" />{details[id].name}</h3><p>{details[id].text}</p></li>
          ))}
        </ul>
      </section>

      <section id="styles" data-section="styles" className={styles.anchor} aria-labelledby="styles-title">
        <h2 id="styles-title" className={styles.big}>{copy.styles.title}</h2>
        <p className={styles.lead}><strong>{copy.styles.strong}</strong> {copy.styles.lead}</p>
        <StyleGallery locale={locale} copy={copy.styles} />
      </section>

      <section id="uses" data-section="uses" className={styles.anchor} aria-labelledby="uses-title">
        <h2 id="uses-title" className={styles.big}>{uses.title}</h2>
        <ul className={styles.uses}>
          {USES.map(({ id, guide, dark }) => {
            const { title, text, prompt, link } = uses[id]
            const sample = getSample(id)
            const path = guidePath(locale, guide)
            const source = id === 'payment' ? WHOLE_READER : sample.source
            return (
              <li key={id} className={styles.use} style={tile(sample.background)} data-dark={dark}>
                <p className={styles.usePrompt}>{quotes[0]}{prompt}{quotes[1]}</p>
                <div className={styles.useArt} aria-hidden="true" dangerouslySetInnerHTML={{ __html: sampleMarkup({ ...sample, source, id: `use-${id}` }) }} />
                <div className={styles.useText}>
                  <h3>{title}</h3>
                  <p>{text}</p>
                  <Link href={path} data-track={`uses:${path}`}>{link}<ArrowRightIcon size={14} aria-hidden="true" /></Link>
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <section id="formats" data-section="formats" className={styles.anchor} aria-labelledby="formats-title">
        <h2 id="formats-title" className={styles.big}>{formats.title}</h2>
        <p className={styles.lead}><strong>{formats.strong}</strong> {formats.lead}</p>
        <div className={styles.tableBox}>
          <table className={styles.table}>
            <thead><tr>{Object.values(formats.columns).map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody>
              {FORMATS.map(({ id, guide }) => {
                const { name, best, keeps, know } = formats[id]
                const page = guide && findGuide(locale, guide)
                return (
                  <tr key={id}>
                    <th scope="row">{page ? <Link href={page.path} data-track={`formats:${page.path}`} aria-label={`${name}: ${page.label}`}>{name}</Link> : name}</th>
                    <td data-label={formats.columns.best}>{best}</td><td data-label={formats.columns.keeps}>{keeps}</td><td data-label={formats.columns.know}>{know}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className={styles.more}><Link href={measured} data-track={`formats:${measured}`}>{formats.more}<ArrowRightIcon size={14} aria-hidden="true" /></Link></p>
      </section>

      <section id="pricing" data-section="pricing" className={styles.anchor} aria-labelledby="pricing-title">
        <h2 id="pricing-title" className={styles.big}>{pricing.titleLines[0]} <br />{pricing.titleLines[1]}</h2>
        <ul className={styles.plans}>
          {plans.map(({ name, price, per, points, button, lead }) => (
            <li key={name} className={styles.plan} data-lead={lead || undefined}>
              <h3>{name}</h3>
              <p className={styles.price}>{price}</p>
              <p className={styles.per}>{per}</p>
              <ul className={styles.points}>
                {points.map(point => <li key={point}><CheckIcon size={14} aria-hidden="true" />{point}</li>)}
              </ul>
              {button}
            </li>
          ))}
        </ul>
      </section>

      <section data-section="faq" className={styles.questions} aria-labelledby="faq-title">
        <h2 id="faq-title" className={styles.big}>{copy.faqTitle}</h2>
        <div className={styles.faqs}>
          {copy.faqs.map(([question, answer]) => (
            <details key={question} className={styles.faq} data-question={question}>
              <summary><h3>{question}</h3><CaretDownIcon size={16} aria-hidden="true" /></summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section data-section="closing" className={styles.closing} aria-labelledby="closing-title">
        <h2 id="closing-title">{closing.title}</h2>
        <Link href={editor} data-track="closing:editor" className={buttonClass({ variant: 'primary', size: 'xl' })}>{closing.action}</Link>
        <p>{closing.note}</p>
        <div className={styles.closingArt} aria-hidden="true" dangerouslySetInnerHTML={{ __html: sampleMarkup({ ...getSample('player'), id: 'closing', source: getSample('player').source.replace(/url\(#glow-\w+\)/g, 'none') }) }} />
      </section>

      <SiteFooter locale={locale} guide={null} />
    </div>
  )
}
