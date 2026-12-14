import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'

interface DialogBehaviorOptions {
  open: boolean
  onClose: () => void
  initialFocusSelector: string
  returnFocusRef: RefObject<HTMLElement | null>
}

export function useDialogBehavior({
  open,
  onClose,
  initialFocusSelector,
  returnFocusRef,
}: DialogBehaviorOptions) {
  const closeRef = useRef(onClose)
  const wasOpenRef = useRef(false)

  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) returnFocusRef.current?.focus()
      wasOpenRef.current = false
      return
    }

    wasOpenRef.current = true
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', handleKeyDown)
    document.body.style.overflow = 'hidden'
    document.querySelector<HTMLElement>(initialFocusSelector)?.focus()
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [open, initialFocusSelector, returnFocusRef])
}
