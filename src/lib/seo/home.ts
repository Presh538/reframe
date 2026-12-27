/**
 * The film on the homepage: the files and the timing. What it says is in
 * src/content, once per language, and the structured data reads it from there too.
 */
export const FILM = {
  video: '/film/reframe-editor.mp4',
  /** For phones. */
  small: '/film/reframe-editor-small.mp4',
  poster: '/film/reframe-editor.jpg',
  seconds: 35,
  uploaded: '2026-12-26',
}

/** `at` is the second each chapter starts. */
export const FILM_CHAPTERS = [
  { id: 'add', at: 0 },
  { id: 'describe', at: 3 },
  { id: 'part', at: 12.4 },
  { id: 'look', at: 22.5 },
  { id: 'export', at: 28 },
] as const
