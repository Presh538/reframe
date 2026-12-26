// Server Component — renders instantly, streams the loading skeleton to the
// browser while the client bundle downloads in the background.
//
// EditorLayoutClient is a thin 'use client' wrapper around next/dynamic
// (ssr: false is only valid inside Client Components in Next.js 15+).

import type { Metadata } from 'next'
import { preload } from 'react-dom'
import { ErrorBoundary } from '@/components/ui/ErrorBoundary'
import { MobileGate } from '@/components/ui/MobileGate'
import { EDITOR_PATH } from '@/lib/routes'
import { EditorLayoutClient } from './editor-client'

/** A tool with no text of its own to index: the homepage is what search should show. */
export const metadata: Metadata = {
  title: 'Editor',
  alternates: { canonical: EDITOR_PATH },
  robots: { index: false, follow: true },
}

export default function EditorPage() {
  // The editor renders client-side only, so the start modal's artwork (the
  // largest paint on a first visit) would otherwise be discovered only after
  // the editor bundle has loaded and run. Fetch it alongside the JS instead.
  // `type` makes browsers without AVIF skip the hint rather than waste bytes.
  preload('/figma-icons/start-modal-preview.avif', {
    as: 'image', type: 'image/avif', fetchPriority: 'high',
  })

  return (
    <>
      <MobileGate />
      <ErrorBoundary>
        <EditorLayoutClient />
      </ErrorBoundary>
    </>
  )
}
