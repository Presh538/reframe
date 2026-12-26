'use client'

import { useAuth } from '@clerk/nextjs'
import { useEffect } from 'react'
import { setProjectUser } from '@/lib/projects/session'

const CLERK_CONFIGURED = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)

/** Tells automatic saving who is signed in. Renders nothing. */
export function ProjectSync() {
  return CLERK_CONFIGURED ? <WithClerk /> : <SignedOut />
}

function WithClerk() {
  const { isLoaded, userId } = useAuth()
  useEffect(() => {
    if (isLoaded) setProjectUser(userId ?? null)
  }, [isLoaded, userId])
  return null
}

function SignedOut() {
  useEffect(() => setProjectUser(null), [])
  return null
}
