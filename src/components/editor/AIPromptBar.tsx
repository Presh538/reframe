'use client'

import {
  ArrowCounterClockwiseIcon, ArrowUpIcon, ClockCounterClockwiseIcon, CursorClickIcon, LightbulbIcon, SparkleIcon, XIcon,
} from '@phosphor-icons/react/ssr'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, CloseButton } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Segmented'
import { useToast } from '@/components/ui/Toast'
import { trackAiPromptFailed, trackAiPromptSubmitted, trackAiPromptSucceeded } from '@/lib/analytics'
import { requestUpgrade } from '@/lib/billing/upgrade-prompt'
import { refreshEntitlements } from '@/lib/billing/useEntitlements'
import { adjustEnergy, keepHandChanges, type AnimateResponse, type Look } from '@/lib/custom-animation/ai-reply'
import { instantEdit, standIn, type InstantResult } from '@/lib/custom-animation/instant'
import { AI_PROMPT_LIMIT } from '@/lib/custom-animation/limits'
import { topParts, type Part } from '@/lib/custom-animation/parts'
import { buildSceneManifest } from '@/lib/custom-animation/scene'
import { SPRING } from '@/lib/motion'
import { useTouch } from '@/lib/viewport'
import { useAiStore } from '@/lib/store/ai'
import { liveSvgRef, useEditorStore } from '@/lib/store/editor'
import { takeIncomingPrompt } from '@/lib/store/incoming-file'
import { IDEAS, type IdeaGroup } from './ai/ideas'
import styles from './ai/Prompt.module.css'

type Panel = 'ideas' | 'parts' | 'versions'

const currentLook = (): Look => {
  const { activePresetId, customAnimationPlan, params, artwork } = useEditorStore.getState()
  return { activePresetId, customAnimationPlan, params, artwork }
}

/** Shows a look from its first frame, as one step to undo. */
function show(look: Look) {
  const editor = useEditorStore.getState()
  editor.applyLook(look)
  if (look.activePresetId || look.customAnimationPlan) {
    editor.restartAnimation()
    editor.setPlaying(true)
  }
}

export function AIPromptBar() {
  const [value, setValue] = useState('')
  const [panel, setPanel] = useState<Panel | null>(null)
  const [focused, setFocused] = useState(false)
  /** The request being worked on. */
  const [pending, setPending] = useState<string | null>(null)
  const [answer, setAnswer] = useState<{ reply: string; next: string[]; version: number | null } | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const conversationId = useRef<string | null>(null)
  const { toast } = useToast()
  const touch = useTouch()

  const hasFile = useEditorStore(s => s.svgSource !== null)
  const artworkId = useEditorStore(s => s.artworkId)
  const isFragmented = useEditorStore(s => s.isFragmented)
  const parts = useAiStore(s => s.parts)
  const versions = useAiStore(s => s.versions)
  const { choose, drop } = useAiStore.getState()

  const open = focused || value !== '' || parts.length > 0 || panel !== null || pending !== null
  const canSend = hasFile && value.trim() !== '' && !pending

  // Another file, or the same one split up, has other parts.
  const artworkRef = useRef({ artworkId, isFragmented })
  useEffect(() => {
    const before = artworkRef.current
    if (before.artworkId === artworkId && before.isFragmented === isFragmented) return
    artworkRef.current = { artworkId, isFragmented }
    conversationId.current = null
    useAiStore.getState().reset()
    setAnswer(null)
    setPanel(null)
  }, [artworkId, isFragmented])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (boxRef.current?.contains(event.target as Node)) return
      setPanel(null)
      setFocused(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [open])

  // A request typed on the start page comes with its file, and goes once that is drawn.
  // It sits in the field until then, so it is still there if the file is refused.
  const incoming = useRef(false)
  useEffect(() => {
    const prompt = takeIncomingPrompt()
    if (!prompt) return
    incoming.current = true
    setValue(prompt)
  }, [])
  useEffect(() => {
    if (!incoming.current || !hasFile || !value) return
    const timer = setInterval(() => {
      if (!liveSvgRef.current) return
      clearInterval(timer)
      incoming.current = false
      void send()
    }, 50)
    return () => clearInterval(timer)
  // Only when the file arrives; send() reads the rest when it runs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasFile, value])

  const write = (text: string) => {
    setValue(text)
    setPanel(null)
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  /** Shows a change the editor made by itself, kept as a version like any other. */
  const settle = (prompt: string, before: Look, { changed, look, title, reply }: InstantResult, source: 'instant' | 'preset') => {
    if (changed) {
      useAiStore.getState().addVersion(before, { prompt, parts: [], title, reply, next: [], look })
      show(look)
    }
    trackAiPromptSucceeded({ presetId: !changed ? 'none' : look.activePresetId ?? 'custom', promptLength: prompt.length, source })
    setAnswer({ reply, next: [], version: changed ? useAiStore.getState().current : null })
  }

  const send = async () => {
    const prompt = value.trim()
    if (!canSend) return
    const before = currentLook()
    const scene = liveSvgRef.current ? buildSceneManifest(liveSvgRef.current) : null

    // Settings belong to the whole artwork, so a chosen part always needs the AI.
    const instant = parts.length ? null : instantEdit(prompt, before, scene)
    if (instant) {
      trackAiPromptSubmitted({ promptLength: prompt.length, hasActivePreset: !!before.activePresetId || !!before.customAnimationPlan })
      setValue('')
      setPanel(null)
      settle(prompt, before, instant, 'instant')
      return
    }

    const editor = useEditorStore.getState()
    const sentFor = editor.artworkId
    const about = useAiStore.getState().parts
    setPending(prompt)
    setValue('')
    setPanel(null)
    setAnswer(null)
    trackAiPromptSubmitted({ promptLength: prompt.length, hasActivePreset: !!before.activePresetId || !!before.customAnimationPlan })

    try {
      const { versions, current } = useAiStore.getState()
      conversationId.current ??= crypto.randomUUID()
      const res = await fetch('/api/ai-animate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          // One key for each request, so sending it again cannot be billed twice.
          idempotencyKey: crypto.randomUUID(),
          conversationId: conversationId.current,
          context: {
            fileName: editor.svgFileName.slice(0, 200),
            look: before,
            scene,
            palette: editor.artworkColors.slice(0, 24),
            selected: about.map(part => part.id),
            // Versions after the one on show were left behind.
            history: versions.filter(v => v.number > 0 && v.number <= (current ?? 0)).slice(-4).map(({ prompt, reply }) => ({ prompt, reply })),
          },
        }),
      })
      // A credit was spent, or handed back.
      refreshEntitlements()

      if (!res.ok) {
        const body: { error?: string; reason?: string; unavailable?: boolean } = await res.json().catch(() => ({}))
        // Out of allowance: the next step is signing in or buying.
        if (res.status === 402) requestUpgrade(body.reason === 'insufficient_credits' ? 'ai_out_of_credits' : 'ai_guest_limit')
        if (body.unavailable) {
          if (useEditorStore.getState().artworkId !== sentFor) return
          const now = currentLook()
          const nearest = about.length ? null : standIn(prompt, now)
          if (nearest) {
            settle(prompt, now, nearest, 'preset')
            // Ready to send again once the AI is back.
            setValue(current => current || prompt)
            return
          }
          throw new Error('The AI is unavailable right now. Presets and small requests like “faster” still work. No credit used.')
        }
        throw new Error(body.error || 'Something went wrong. Try again.')
      }
      const { changed, look, title, reply, next }: AnimateResponse = await res.json()
      // They opened something else while waiting.
      if (useEditorStore.getState().artworkId !== sentFor) return

      if (changed) {
        const now = currentLook()
        const kept = keepHandChanges(before, now, look)
        // Undo returns to how it looked just now, not to when they pressed send.
        useAiStore.getState().addVersion(now, { prompt, parts: about.map(p => p.name), title, reply, next, look: kept })
        show(kept)
      }
      trackAiPromptSucceeded({ presetId: !changed ? 'none' : look.activePresetId ?? 'custom', promptLength: prompt.length, source: 'ai' })
      setAnswer({ reply: changed ? reply : `${reply} No credit used.`, next, version: changed ? useAiStore.getState().current : null })
    } catch (error) {
      const offline = error instanceof TypeError
      const reason = offline ? 'Could not reach the server. Check your connection and try again.' : error instanceof Error ? error.message : 'Something went wrong. Try again.'
      trackAiPromptFailed({ reason })
      // Hand the words back, so trying again is one key press.
      setValue(current => current || prompt)
      toast(reason, 'error')
    } finally {
      setPending(null)
      setFocused(false)
      inputRef.current?.blur()
    }
  }

  const goTo = (number: number) => {
    const version = useAiStore.getState().versions.find(v => v.number === number)
    if (!version) return
    useAiStore.getState().setCurrent(number, currentLook())
    show(version.look)
    setPanel(null)
    setAnswer(number === 0 ? null : { reply: version.reply, next: version.next, version: number })
  }

  const toggle = (which: Panel) => setPanel(now => (now === which ? null : which))
  const tool = (which: Panel, label: string, icon: ReactNode) => (
    <Button variant="ghost" size="sm" iconOnly aria-label={label} title={label} aria-expanded={panel === which} disabled={!hasFile || !!pending} onClick={() => toggle(which)}>
      {icon}
    </Button>
  )

  return (
    <motion.div
      ref={boxRef}
      className={styles.dock}
      data-buttons="canvas"
      initial={{ opacity: 0, scale: 0.96, x: '-50%', y: 8 }}
      animate={{ opacity: 1, scale: 1, x: '-50%', y: 0 }}
      transition={{ ...SPRING.entrance, delay: 0.06 }}
      onKeyDown={event => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        if (panel) setPanel(null)
        else if (parts.length) choose(null)
        else { setFocused(false); inputRef.current?.blur() }
      }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {panel ? (
          <Popover key={panel} label={panel === 'ideas' ? 'Ideas' : panel === 'parts' ? 'Parts' : 'Versions'}>
            {panel === 'ideas' && <Ideas onPick={write} />}
            {panel === 'parts' && <PartList />}
            {panel === 'versions' && <VersionList onPick={goTo} />}
          </Popover>
        ) : answer && !pending ? (
          <Popover key="answer" label="Result">
            <Answer {...answer} onNext={write} onUndo={goTo} onClose={() => setAnswer(null)} />
          </Popover>
        ) : null}
      </AnimatePresence>

      <div className={styles.edge} data-open={open || undefined} data-busy={pending !== null || undefined}>
        <form
          className={styles.card}
          onSubmit={event => { event.preventDefault(); void send() }}
          onPointerDown={event => {
            // The whole card is the field, apart from its buttons.
            if (event.target instanceof Element && event.target.closest('button, textarea')) return
            event.preventDefault()
            inputRef.current?.focus()
          }}
        >
          {parts.length > 0 && (
            <ul className={styles.chips} aria-label="Chosen parts">
              {parts.map(part => (
                <li key={part.id}>
                  <span>{part.name}</span>
                  <button type="button" aria-label={`Remove ${part.name}`} disabled={!!pending} onClick={() => drop(part.id)}><XIcon size={10} weight="bold" aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          )}
          {pending ? <Working prompt={pending} /> : (
            <div className={styles.field} data-text={value}>
              <textarea
                ref={inputRef}
                rows={1}
                className="ai-prompt-input"
                aria-label="Describe how the artwork should move"
                placeholder={parts.length ? `What should ${parts.length > 1 ? 'these parts' : 'it'} do?` : touch ? 'Describe the motion' : 'Describe the motion, or click a part'}
                value={value}
                maxLength={AI_PROMPT_LIMIT}
                disabled={!hasFile}
                onFocus={() => setFocused(true)}
                onChange={event => setValue(event.target.value)}
                onKeyDown={event => {
                  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
                  event.preventDefault()
                  void send()
                }}
              />
            </div>
          )}
          <div className={styles.tools}>
            {tool('ideas', 'Ideas', <LightbulbIcon size={16} aria-hidden="true" />)}
            {tool('parts', 'Choose parts', <CursorClickIcon size={16} aria-hidden="true" />)}
            {versions.length > 0 && tool('versions', 'Versions', <ClockCounterClockwiseIcon size={16} aria-hidden="true" />)}
          </div>
          <Button type="submit" variant={value.trim() ? 'primary' : 'secondary'} size="sm" iconOnly className={styles.send} busy={!!pending} disabled={!canSend} aria-label={pending ? 'Working' : 'Send'}>
            <ArrowUpIcon size={16} weight="bold" aria-hidden="true" />
          </Button>
        </form>
      </div>
    </motion.div>
  )
}

function Popover({ label, children }: { label: string; children: ReactNode }) {
  return (
    <motion.section
      className={styles.popover}
      aria-label={label}
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 6, scale: 0.98, transition: { duration: 0.12 } }}
      transition={SPRING.dropdown}
    >
      {children}
    </motion.section>
  )
}

function Working({ prompt }: { prompt: string }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setSeconds(s => s + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className={styles.working}>
      <p title={prompt}>{prompt}</p>
      <span role="status">Animating…</span>
      {seconds > 2 && <span aria-hidden="true">{seconds}s</span>}
    </div>
  )
}

function Ideas({ onPick }: { onPick: (text: string) => void }) {
  const [group, setGroup] = useState<IdeaGroup>('enter')
  return (
    <>
      <Segmented label="Kind of idea" options={IDEAS} value={group} onChange={setGroup} />
      <div className={styles.list}>
        {IDEAS.find(g => g.value === group)!.prompts.map(text => (
          <button key={text} type="button" className={styles.row} onClick={() => onPick(text)}>{text}</button>
        ))}
      </div>
    </>
  )
}

function PartList() {
  const chosen = useAiStore(s => s.parts)
  const touch = useTouch()
  const { choose, setHint } = useAiStore.getState()
  const [all] = useState<Part[]>(() => (liveSvgRef.current ? topParts(liveSvgRef.current) : []))
  useEffect(() => () => setHint(null), [setHint])
  return (
    <>
      <p className={styles.hint}>
        {touch
          ? 'Tap parts here, or one on the artwork. Double-tap the artwork to go inside a group.'
          : 'Click a part here or on the artwork. Hold Shift for more than one, and double-click to go inside a group.'}
      </p>
      <div className={styles.parts} onPointerLeave={() => setHint(null)}>
        {all.map(part => (
          <Button
            key={part.id}
            size="sm"
            className={styles.part}
            aria-pressed={chosen.some(p => p.id === part.id)}
            onPointerEnter={() => setHint(part.id)}
            onFocus={() => setHint(part.id)}
            onBlur={() => setHint(null)}
            onClick={() => choose(part, true)}
          >
            {part.name}
          </Button>
        ))}
        {all.length === 0 && <p className={styles.hint}>This file has no parts to choose.</p>}
      </div>
    </>
  )
}

function VersionList({ onPick }: { onPick: (number: number) => void }) {
  const versions = useAiStore(s => s.versions)
  const current = useAiStore(s => s.current)
  return (
    <div className={styles.list}>
      {[...versions].reverse().map(version => (
        <button key={version.number} type="button" className={styles.row} aria-current={version.number === current || undefined} onClick={() => onPick(version.number)}>
          <span className={styles.number}>{version.number || <ArrowCounterClockwiseIcon size={11} aria-hidden="true" />}</span>
          <span className={styles.version}>
            <strong>{version.title}</strong>
            {version.prompt && <span>{version.parts.length > 0 && `${version.parts.join(', ')}: `}{version.prompt}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}

function Answer({ reply, next, version, onNext, onUndo, onClose }: {
  reply: string
  next: string[]
  /** Null when nothing changed. */
  version: number | null
  onNext: (text: string) => void
  onUndo: (number: number) => void
  onClose: () => void
}) {
  const plan = useEditorStore(s => s.customAnimationPlan)
  const versions = useAiStore(s => s.versions)
  const from = versions.find(v => v.number === version)?.from
  // It may have been dropped to make room.
  const before = version === null ? undefined : versions.find(v => v.number === from)
  const adjust = (factor: number) => {
    const look = currentLook()
    if (look.customAnimationPlan) show({ ...look, customAnimationPlan: adjustEnergy(look.customAnimationPlan, factor) })
  }
  return (
    <>
      <div className={styles.answer}>
        <SparkleIcon size={14} weight="fill" aria-hidden="true" />
        <p role="status">{reply}</p>
        <CloseButton onClick={onClose} />
      </div>
      <div className={styles.actions}>
        {before && <Button size="sm" onClick={() => onUndo(before.number)}><ArrowCounterClockwiseIcon size={14} aria-hidden="true" />Undo</Button>}
        {version !== null && plan && (
          <>
            <Button size="sm" title="Smaller movements. No credit used." onClick={() => adjust(0.75)}>Calmer</Button>
            <Button size="sm" title="Bigger movements. No credit used." onClick={() => adjust(1.3)}>Livelier</Button>
          </>
        )}
        {next.map(text => <Button key={text} variant="ghost" size="sm" className={styles.next} title={text} onClick={() => onNext(text)}><span>{text}</span></Button>)}
      </div>
    </>
  )
}
