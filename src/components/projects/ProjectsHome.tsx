'use client'

import { Button } from '@/components/ui/Button'
import { SignInButton, useAuth } from '@clerk/nextjs'
import { AnimatePresence } from 'motion/react'
import { PlusIcon } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AuthControl } from '@/components/editor/AuthControl'
import { UpgradeModal } from '@/components/editor/UpgradeModal'
import { Segmented } from '@/components/ui/Segmented'
import { useToast } from '@/components/ui/Toast'
import { forgetSignInIntent } from '@/lib/billing/resume'
import { createProject, deleteProject, fetchProject, fetchProjects, ProjectError, restoreProject, updateProject } from '@/lib/projects/client'
import type { ProjectSummary } from '@/lib/projects/format'
import { closeProject, flushProject, forgetProject } from '@/lib/projects/session'
import { clearDraft } from '@/lib/store/draft'
import { EDITOR_PATH } from '@/lib/routes'
import { passFileToEditor } from '@/lib/store/incoming-file'
import { useAppTheme } from '@/lib/theme'
import { useTouch } from '@/lib/viewport'
import { validateSvgFile } from '@/lib/svg/sanitize'
import { ProjectCard } from './ProjectCard'
import { TemplateCard, TEMPLATES } from './TemplateCard'
import styles from './ProjectsHome.module.css'

const CLERK_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)
const UNDO_MS = 8000

const PANEL = 'projects-panel'
const TABS = [{ value: 'projects', label: 'Projects' }, { value: 'templates', label: 'Templates' }] as const
type Tab = (typeof TABS)[number]['value']

/** Shown beside the first tile until there are projects: with it, two rows of four. */
const STARTERS = ['bloom', 'loader', 'toggle', 'payment', 'hey', 'planet', 'player']
  .map(id => TEMPLATES.find(({ sample }) => sample.id === id)!)

/** Only the first two can be the reader's connection. */
const FAILURES = {
  offline: 'We couldn’t reach Reframe. Check your connection and try again.',
  slow: 'Signing in is taking too long. Check your connection and try again.',
  server: 'This is a problem on our side, not your connection. Please try again in a few minutes.',
}

export function ProjectsHome() {
  useAppTheme()
  return CLERK_CONFIGURED ? <WithClerk /> : <ProjectsView signedIn={false} />
}

function WithClerk() {
  const { isLoaded, isSignedIn, userId } = useAuth()
  // The key drops one account's list before another's is read.
  return <ProjectsView key={userId ?? 'guest'} signedIn={isLoaded ? Boolean(isSignedIn) : null} />
}

type Listing = { projects: ProjectSummary[]; limit: number | null }

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Please try again.')

/** `signedIn` is null until it is known. */
function ProjectsView({ signedIn }: { signedIn: boolean | null }) {
  const router = useRouter()
  const { toast } = useToast()
  const touch = useTouch()
  const [listing, setListing] = useState<Listing | null>(null)
  const [tab, setTab] = useState<Tab>('projects')
  const [failure, setFailure] = useState<keyof typeof FAILURES | null>(null)
  const [upgrading, setUpgrading] = useState(false)
  const [deleted, setDeleted] = useState<ProjectSummary | null>(null)
  const [dropping, setDropping] = useState(false)
  const dragDepth = useRef(0)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    setFailure(null)
    try {
      // Work just left in the editor may still be on its way.
      await flushProject()
      setListing(await fetchProjects())
    } catch (error) {
      setFailure(error instanceof ProjectError && error.code === 'offline' ? 'offline' : 'server')
    }
  }, [])

  // In the address, so coming back from the editor returns to the same tab.
  useEffect(() => { if (window.location.hash === '#templates') setTab('templates') }, [])
  const showTab = (next: Tab) => {
    setTab(next)
    window.history.replaceState(null, '', next === 'templates' ? '#templates' : window.location.pathname)
  }

  useEffect(() => { if (signedIn) void load() }, [signedIn, load])

  // If the sign-in state never comes, offer a way on instead of an endless wait.
  useEffect(() => {
    if (signedIn !== null) return
    const timer = setTimeout(() => setFailure('slow'), 12_000)
    return () => clearTimeout(timer)
  }, [signedIn])

  useEffect(() => {
    if (!deleted) return
    const timer = setTimeout(() => setDeleted(null), UNDO_MS)
    return () => clearTimeout(timer)
  }, [deleted])

  const startWith = (file: File | undefined) => {
    if (!file) return
    const check = validateSvgFile(file)
    if (!check.ok) { toast(check.error!, 'error'); return }
    clearDraft()
    closeProject()
    void passFileToEditor(file).then(() => router.push(EDITOR_PATH))
  }

  const change = (id: string, next: Partial<ProjectSummary>) =>
    setListing(now => now && { ...now, projects: now.projects.map(p => (p.id === id ? { ...p, ...next } : p)) })

  const rename = async (project: ProjectSummary, name: string) => {
    change(project.id, { name })
    try {
      const saved = await updateProject(project.id, { revision: project.revision, name })
      // The editor may still hold this project under its old name.
      forgetProject(project.id)
      clearDraft()
      change(project.id, saved)
    } catch (error) {
      change(project.id, { name: project.name })
      toast(messageOf(error), 'error')
    }
  }

  const duplicate = async (project: ProjectSummary) => {
    try {
      const { source, state } = await fetchProject(project.id)
      await createProject({ id: crypto.randomUUID(), name: `${project.name.slice(0, 115)} copy`, source, state })
      await load()
    } catch (error) {
      toast(messageOf(error), 'error')
    }
  }

  const remove = async (project: ProjectSummary) => {
    try {
      await deleteProject(project.id)
      forgetProject(project.id)
      clearDraft()
      setListing(now => now && { ...now, projects: now.projects.filter(p => p.id !== project.id) })
      setDeleted(project)
    } catch (error) {
      toast(messageOf(error), 'error')
    }
  }

  const undoDelete = async () => {
    if (!deleted) return
    const project = deleted
    setDeleted(null)
    try {
      await restoreProject(project.id)
      await load()
    } catch (error) {
      toast(messageOf(error), 'error')
      setDeleted(project)
    }
  }

  const chooseFile = () => fileRef.current?.click()

  const count = listing?.projects.length ?? 0
  const limit = listing?.limit ?? null
  const full = limit !== null && count >= limit

  const firstTile = (
    <li>
      <button type="button" className={styles.empty} onClick={chooseFile}>
        <span className={styles.emptyPlus}><PlusIcon size={20} aria-hidden="true" /></span>
        <span className={styles.emptyTitle}>{touch ? 'Upload an SVG' : 'Drop an SVG here'}</span>
        {!touch && <span className={styles.emptyText}>or choose a file</span>}
      </button>
    </li>
  )
  const starters = (
    <ul className={`${styles.grid} ${styles.starters}`}>
      {firstTile}
      {STARTERS.map(template => <TemplateCard key={template.sample.id} {...template} />)}
    </ul>
  )

  return (
    <div
      className={styles.page}
      onDragOver={event => event.preventDefault()}
      onDragEnter={event => { event.preventDefault(); if (++dragDepth.current === 1) setDropping(true) }}
      onDragLeave={event => { event.preventDefault(); if (--dragDepth.current === 0) setDropping(false) }}
      onDrop={event => {
        event.preventDefault()
        dragDepth.current = 0
        setDropping(false)
        startWith(event.dataTransfer.files[0])
      }}
    >
      <header className={styles.bar}>
        <Link href="/" className={styles.brand} aria-label="Reframe home">
          <img src="/figma-icons/reframe-mark.svg" alt="" width={26} height={26} style={{ filter: 'var(--pill-icon-filter)' }} />
          <img src="/figma-icons/reframe-wordmark.svg" alt="" width={50} height={10} style={{ filter: 'var(--pill-icon-filter)' }} />
        </Link>
        <AuthControl onOpenExport={noop} />
      </header>

      <main className={styles.main}>
        <h1 className={styles.title}>Projects</h1>
        <div className={styles.head}>
          <div className={styles.tabs}>
            <Segmented label="Show" panelId={PANEL} options={TABS} value={tab} onChange={showTab} />
          </div>
          {tab === 'projects' && listing && limit !== null && count > 0 && (
            <p className={styles.usage}>
              {count > limit ? `${count} projects. Your free plan can change the latest ${limit}.` : `${count} of ${limit} free projects used.`}{' '}
              <button type="button" className={styles.textButton} onClick={() => setUpgrading(true)}>Get unlimited</button>
            </p>
          )}
          <Button variant={signedIn === false && tab === 'projects' ? 'secondary' : 'primary'} className={styles.new} onClick={chooseFile}>
            <PlusIcon size={16} aria-hidden="true" /> New project
          </Button>
        </div>

        <div id={PANEL} role="tabpanel" aria-labelledby={`${PANEL}-tab-${tab}`}>
          {tab === 'templates' ? (
            <ul className={styles.grid}>
              {TEMPLATES.map(template => <TemplateCard key={template.sample.id} {...template} />)}
            </ul>
          ) : signedIn === false ? (
            <>
              <Message title="Sign in to keep your work" text="Your projects are saved as you go, and you can carry on from any device. Or try it first, without an account.">
                {CLERK_CONFIGURED && (
                  <SignInButton mode="modal"><Button variant="primary" onClick={forgetSignInIntent}>Sign in</Button></SignInButton>
                )}
              </Message>
              {starters}
            </>
          ) : failure ? (
            <Message title="Your projects didn’t load" text={FAILURES[failure]}>
              <Button variant="primary" onClick={() => (signedIn === null ? window.location.reload() : void load())}>Try again</Button>
            </Message>
          ) : !listing ? (
            <div className={styles.grid} aria-busy="true" aria-label="Loading your projects">
              {[0, 1, 2, 3].map(i => <div key={i} className={styles.skeleton} />)}
            </div>
          ) : (
            count === 0 ? starters : (
                <ul className={styles.grid}>
                  {firstTile}
                  {listing.projects.map(project => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      canDuplicate={!full}
                      onRename={name => void rename(project, name)}
                      onDuplicate={() => void duplicate(project)}
                      onDelete={() => void remove(project)}
                    />
                  ))}
                </ul>
            )
          )}
        </div>
      </main>

      <input
        ref={fileRef}
        type="file"
        accept=".svg,image/svg+xml"
        hidden
        onChange={event => { startWith(event.target.files?.[0]); event.target.value = '' }}
      />

      {dropping && <div className={styles.drop}>Drop to open in the editor</div>}
      {deleted && (
        <div className={styles.undo} role="status">
          <span className={styles.undoText}>Deleted “{deleted.name}”</span>
          <Button onClick={() => void undoDelete()}>Undo</Button>
        </div>
      )}
      <AnimatePresence>
        {upgrading && <UpgradeModal key="upgrade" source="projects" onClose={() => setUpgrading(false)} />}
      </AnimatePresence>
    </div>
  )
}

const noop = () => {}

function Message({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section className={styles.message}>
      <h2 className={styles.emptyTitle}>{title}</h2>
      <p className={styles.emptyText}>{text}</p>
      <div className={styles.messageActions}>{children}</div>
    </section>
  )
}
