'use client'

import { CheckIcon, CircleNotchIcon, WarningIcon } from '@phosphor-icons/react/ssr'
import { createContext, useContext, useRef, useState, useCallback, type ReactNode } from 'react'
import { motion, AnimatePresence } from 'motion/react'

// ── Types ─────────────────────────────────────────────────────

type ToastType = 'loading' | 'success' | 'error' | 'info'

interface ToastMessage {
  id: number
  message: string
  type: ToastType
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void
}

// ── Icons ─────────────────────────────────────────────────────

const iconStyle = { flexShrink: 0 }
const SpinnerIcon = () => <CircleNotchIcon size={14} aria-hidden="true" style={{ ...iconStyle, animation: 'toast-spin 0.9s linear infinite' }} />
const DoneIcon = () => <CheckIcon size={14} aria-hidden="true" style={iconStyle} />
const ProblemIcon = () => <WarningIcon size={14} aria-hidden="true" style={iconStyle} />

// ── Context ───────────────────────────────────────────────────

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  // useRef keeps a stable counter that survives re-renders without causing them.
  // A module-level `let counter` would reset to 0 on hot-reload and could
  // theoretically overflow JS's safe integer range in very long sessions.
  const counterRef = useRef(0)

  const toast = useCallback((message: string, type: ToastType = 'info') => {
    const id = ++counterRef.current
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id))
    }, 2800)
  }, [])

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}

      {/* Keyframe styles injected once */}
      <style>{`
        @keyframes toast-spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        .rf-toasts { bottom: calc(var(--bar-h, 44px) + 124px); }
        /* A phone's lower half holds the controls, so they go under the top bar. */
        @media (max-width: 767px), (max-height: 480px) { .rf-toasts { top: 64px; bottom: auto; } }
      `}</style>

      {/* Toast container — above the bottom bar and the open AI prompt */}
      <div
        className="rf-toasts"
        style={{
          position: 'fixed',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'max-content',
          maxWidth: 'calc(100vw - 24px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          zIndex: 50,
          pointerEvents: 'none',
        }}
      >
        <AnimatePresence mode="popLayout">
          {toasts.map(t => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 440, damping: 32, mass: 0.6 }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 10px',
                borderRadius: 10,
                background: 'rgba(24,24,24,0.92)',
                border: '1px solid rgba(255,255,255,0.09)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                color: '#CCCCCC',
                fontSize: 12,
                fontWeight: 500,
                letterSpacing: '-0.01em',
                boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
                fontFamily: 'inherit',
              }}
            >
              {t.type === 'loading' && <SpinnerIcon />}
              {t.type === 'success' && <DoneIcon />}
              {t.type === 'error'   && <ProblemIcon />}
              {t.type === 'info'    && null}
              <span>{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

// ── Hook ──────────────────────────────────────────────────────

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
