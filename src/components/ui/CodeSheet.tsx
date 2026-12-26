'use client'

import { CheckIcon, CodeIcon, CopyIcon } from '@phosphor-icons/react/ssr'
import { Button, CloseButton } from '@/components/ui/Button'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { SPRING } from '@/lib/motion'

interface CodeSheetProps {
  code: string
  title?: string
  onClose: () => void
}

export function CodeSheet({ code, title = 'Embed Code', onClose }: CodeSheetProps) {
  const [copied, setCopied] = useState(false)
  const codeRef = useRef<HTMLPreElement>(null)

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback: select the text
      if (codeRef.current) {
        const range = document.createRange()
        range.selectNodeContents(codeRef.current)
        const sel = window.getSelection()
        sel?.removeAllRanges()
        sel?.addRange(range)
      }
    }
  }

  if (typeof document === 'undefined') return null

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
      style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0,0,0,0.36)',
          backdropFilter: 'blur(4px)',
          WebkitBackdropFilter: 'blur(4px)',
          zIndex: 200,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.93, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ ...SPRING.entrance }}
          onClick={e => e.stopPropagation()}
          style={{
            width: '100%',
            maxWidth: 640,
            background: 'rgba(251,251,251,0.95)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
            borderRadius: 18,
            boxShadow: '0 24px 64px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.07)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: 'calc(100vh - 80px)',
          }}
        >
          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '14px 16px 12px',
            borderBottom: '1px solid rgba(0,0,0,0.06)',
            flexShrink: 0,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CodeIcon size={16} aria-hidden="true" />
              <span style={{
                fontFamily: 'var(--font-geist-sans), sans-serif',
                fontWeight: 600, fontSize: 14, color: '#111', lineHeight: '20px',
              }}>
                {title}
              </span>
            </div>
            <div data-buttons="inherit" style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#111' }}>
              {/* Copy button */}
              <Button onClick={handleCopy}>
                {copied ? <CheckIcon size={14} aria-hidden="true" /> : <CopyIcon size={14} aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy'}
              </Button>
              {/* Close button */}
              <CloseButton onClick={onClose} />
            </div>
          </div>

          {/* Helper text */}
          <div style={{
            padding: '10px 16px 6px',
            flexShrink: 0,
          }}>
            <p style={{
              margin: 0,
              fontFamily: 'var(--font-geist-sans), sans-serif',
              fontSize: 12, color: '#888', lineHeight: '18px',
            }}>
              Drop this snippet anywhere in your HTML. No dependencies required.
            </p>
          </div>

          {/* Code block */}
          <div style={{ flex: 1, overflow: 'auto', padding: '0 12px 12px' }}>
            <div style={{
              background: 'rgba(0,0,0,0.035)',
              borderRadius: 10,
              border: '1px solid rgba(0,0,0,0.07)',
              overflow: 'auto',
            }}>
              <pre
                ref={codeRef}
                style={{
                  margin: 0,
                  padding: '14px 16px',
                  fontFamily: 'var(--font-geist-mono), "Geist Mono", "SF Mono", "Fira Code", monospace',
                  fontSize: 12,
                  lineHeight: '1.65',
                  color: '#2d2d2d',
                  whiteSpace: 'pre',
                  tabSize: 2,
                  userSelect: 'text',
                }}
              >
                {code}
              </pre>
            </div>
          </div>
        </motion.div>
      </motion.div>
    ,
    document.body,
  )
}
