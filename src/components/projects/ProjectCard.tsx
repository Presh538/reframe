'use client'

import { Button } from '@/components/ui/Button'
import { DotsThreeIcon } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArtworkPreview, useCanAnimateOnHover } from '@/components/ui/ArtworkPreview'
import { fetchProject, unpackSource } from '@/lib/projects/client'
import type { ProjectState, ProjectSummary } from '@/lib/projects/format'
import { whenEdited } from '@/lib/projects/when'
import { EDITOR_PATH } from '@/lib/routes'
import { recolorSource } from '@/lib/svg/artwork'
import { artworkTone, type Tone } from '@/lib/svg/tone'
import styles from './ProjectCard.module.css'

type Artwork = { source: string; state: ProjectState; tone: Tone }

// Coming back from the editor should not fetch what has not changed.
const artworks = new Map<string, { revision: number; artwork: Promise<Artwork> }>()

function loadArtwork({ id, revision }: ProjectSummary): Promise<Artwork> {
  const known = artworks.get(id)
  if (known?.revision === revision) return known.artwork
  const artwork = fetchProject(id).then(async project => {
    const source = unpackSource(project.source)
    return { source, state: project.state, tone: await artworkTone(recolorSource(source, project.state.artwork?.colors ?? {})) }
  })
  artworks.set(id, { revision, artwork })
  artwork.catch(() => artworks.delete(id))
  return artwork
}

export function ProjectCard({ project, canDuplicate, onRename, onDuplicate, onDelete }: {
  project: ProjectSummary
  canDuplicate: boolean
  onRename: (name: string) => void
  onDuplicate: () => void
  onDelete: () => void
}) {
  const [artwork, setArtwork] = useState<Artwork | null>(null)
  const [pointed, setPointed] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const canAnimate = useCanAnimateOnHover()
  const cardRef = useRef<HTMLLIElement>(null)

  useEffect(() => {
    const card = cardRef.current
    if (!card) return
    let current = true
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      loadArtwork(project).then(next => { if (current) setArtwork(next) }, () => { /* the name still identifies it */ })
    }, { rootMargin: '200px' })
    observer.observe(card)
    return () => { current = false; observer.disconnect() }
  }, [project])

  return (
    <li
      ref={cardRef}
      className={styles.card}
      onPointerEnter={() => setPointed(true)}
      onPointerLeave={() => setPointed(false)}
      onFocus={() => setPointed(true)}
      onBlur={() => setPointed(false)}
    >
      <Link href={`${EDITOR_PATH}?project=${project.id}`} className={styles.preview} data-tone={artwork?.tone} style={artwork?.state.artwork?.background ? { background: artwork.state.artwork.background } : undefined} aria-label={`Open ${project.name}`}>
        {artwork && (
          <ArtworkPreview
            source={artwork.source}
            presetId={artwork.state.activePresetId}
            plan={artwork.state.customAnimationPlan}
            params={artwork.state.params}
            artwork={artwork.state.artwork}
            playing={pointed && canAnimate}
            rest="finished"
          />
        )}
      </Link>
      <div className={styles.foot}>
        <div className={styles.text}>
          {renaming ? (
            <RenameField
              name={project.name}
              onDone={name => { setRenaming(false); if (name && name !== project.name) onRename(name) }}
            />
          ) : (
            <p className={styles.name} title={project.name}>{project.name}</p>
          )}
          <p className={styles.meta}>
            {project.editable ? `Edited ${whenEdited(project.updatedAt)}` : 'View and export only'}
          </p>
        </div>
        <CardMenu
          name={project.name}
          items={[
            ...(project.editable ? [{ label: 'Rename', run: () => setRenaming(true) }] : []),
            ...(canDuplicate ? [{ label: 'Duplicate', run: onDuplicate }] : []),
            { label: 'Delete', run: onDelete },
          ]}
        />
      </div>
    </li>
  )
}

function RenameField({ name, onDone }: { name: string; onDone: (name: string | null) => void }) {
  const [value, setValue] = useState(name)
  const settled = useRef(false)
  const finish = (next: string | null) => {
    if (settled.current) return
    settled.current = true
    onDone(next)
  }
  return (
    <input
      autoFocus
      className={styles.rename}
      aria-label="Project name"
      value={value}
      maxLength={120}
      onFocus={event => event.target.select()}
      onChange={event => setValue(event.target.value)}
      onBlur={() => finish(value.trim())}
      onKeyDown={event => {
        if (event.key === 'Enter') finish(value.trim())
        if (event.key === 'Escape') finish(null)
      }}
    />
  )
}

function CardMenu({ name, items }: { name: string; items: { label: string; run: () => void }[] }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    wrapRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const close = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!open) return
    if (event.key === 'Tab') { setOpen(false); return }
    if (event.key === 'Escape') { setOpen(false); buttonRef.current?.focus(); return }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const options = Array.from(wrapRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    const step = event.key === 'ArrowDown' ? 1 : -1
    options[(options.indexOf(document.activeElement as HTMLElement) + step + options.length) % options.length]?.focus()
  }

  return (
    <div className={styles.menuWrap} ref={wrapRef} onKeyDown={onKeyDown}>
      <Button
        ref={buttonRef}
        variant="ghost"
        iconOnly
        aria-label={`More for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
      >
        <DotsThreeIcon size={18} weight="bold" aria-hidden="true" />
      </Button>
      {open && (
        <div className={styles.menu} role="menu">
          {items.map(({ label, run }) => (
            <button key={label} type="button" role="menuitem" className={styles.menuItem} onClick={() => { setOpen(false); run() }}>
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
