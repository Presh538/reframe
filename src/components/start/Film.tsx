'use client'

import { PauseIcon, PlayIcon } from '@phosphor-icons/react/ssr'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Button } from '@/components/ui/Button'
import type { SiteCopy } from '@/content/en'
import { trackHomeFilm } from '@/lib/analytics'
import { FILM, FILM_CHAPTERS } from '@/lib/seo/home'
import styles from './Film.module.css'

const chapterAt = (time: number) => FILM_CHAPTERS.findLastIndex(chapter => time >= chapter.at - 0.05)

/** A recording of the editor, with the steps as its chapters. It loads and plays only once it can be seen. */
export function Film({ copy }: { copy: SiteCopy['film'] }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const [chapter, setChapter] = useState(0)
  const [playing, setPlaying] = useState(false)
  /** Someone who paused it does not want it starting again when they scroll. */
  const stopped = useRef(false)
  const told = useRef({ played: false, finished: false })

  useEffect(() => {
    const video = videoRef.current!
    // Search results link to a chapter as /?t=12.
    const wanted = Number(new URLSearchParams(window.location.search).get('t'))
    if (wanted > 0 && wanted < FILM.seconds) {
      video.currentTime = wanted
      setChapter(chapterAt(wanted))
      video.scrollIntoView({ block: 'center' })
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) stopped.current = true
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) video.pause()
      else if (!stopped.current) void video.play().catch(() => {})
    }, { threshold: 0.35 })
    observer.observe(video)
    return () => observer.disconnect()
  }, [])

  // The bar under a chapter fills as it plays. Written straight to the page, as it changes on every frame.
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const tick = () => {
      const time = videoRef.current?.currentTime ?? 0
      const index = chapterAt(time)
      setChapter(index)
      const { at } = FILM_CHAPTERS[index]
      const end = FILM_CHAPTERS[index + 1]?.at ?? FILM.seconds
      listRef.current?.style.setProperty('--played', String(Math.min(1, Math.max(0, (time - at) / (end - at)))))
      if (time > FILM.seconds - 1 && !told.current.finished) {
        told.current.finished = true
        trackHomeFilm({ step: 'finished' })
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [playing])

  const play = () => { stopped.current = false; void videoRef.current?.play().catch(() => {}) }

  return (
    <div className={styles.film}>
      <div className={styles.window}>
        <video
          ref={videoRef}
          className={styles.video}
          width={1680}
          height={1050}
          poster={FILM.poster}
          preload="none"
          muted
          loop
          playsInline
          aria-label={copy.description}
          onPlay={() => {
            setPlaying(true)
            if (told.current.played) return
            told.current.played = true
            trackHomeFilm({ step: 'played' })
          }}
          onPause={() => setPlaying(false)}
        >
          <source src={FILM.small} type="video/mp4" media="(max-width: 767px)" />
          <source src={FILM.video} type="video/mp4" />
        </video>
        <Button
          variant="raised"
          size="fab"
          iconOnly
          className={styles.toggle}
          aria-label={playing ? copy.pause : copy.play}
          onClick={() => {
            if (!playing) { play(); return }
            stopped.current = true
            videoRef.current?.pause()
            trackHomeFilm({ step: 'paused' })
          }}
        >
          {playing ? <PauseIcon size={16} weight="fill" aria-hidden="true" /> : <PlayIcon size={16} weight="fill" aria-hidden="true" />}
        </Button>
      </div>
      <ol ref={listRef} className={styles.chapters} style={{ '--played': 0 } as CSSProperties}>
        {FILM_CHAPTERS.map(({ id, at }, index) => (
          <li key={id}>
            <button
              type="button"
              className={styles.chapter}
              aria-current={index === chapter ? 'step' : undefined}
              onClick={() => {
                videoRef.current!.currentTime = at
                setChapter(index)
                play()
                trackHomeFilm({ step: 'chapter', chapter: id })
              }}
            >
              <span className={styles.track} aria-hidden="true" />
              <strong>{copy.chapters[id].title}</strong>
              <span>{copy.chapters[id].text}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
