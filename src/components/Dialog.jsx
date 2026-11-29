import React, { useEffect, useRef } from 'react'

export default function Dialog({ title, onClose, children, footer }) {
  const panelRef = useRef(null)

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose])

  useEffect(() => {
    const previouslyFocused = document.activeElement
    const first = panelRef.current && panelRef.current.querySelector('input, select, button')
    if (first) first.focus()
    return () => {
      restoreFocus(previouslyFocused)
    }
  }, [])

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target !== event.currentTarget) return
        // Otherwise the backdrop press moves focus to the page after restore.
        event.preventDefault()
        onClose()
      }}
    >
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={panelRef}
        onMouseDown={(event) => {
          const node = event.target
          const element = node instanceof Element ? node : node && node.parentElement
          const button = element && element.closest && element.closest('button')
          if (!button || !panelRef.current || !panelRef.current.contains(button)) return
          // Keep focus off Cancel and Save. Focusing them, then removing or
          // disabling them, drops focus on the body.
          event.preventDefault()
        }}
      >
        <div className="dialog__head">
          <h3 className="dialog__title">{title}</h3>
          <button type="button" className="dialog__close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="dialog__body">{children}</div>
        {footer && <div className="dialog__foot">{footer}</div>}
      </div>
    </div>
  )
}

function restoreFocus(element) {
  if (!element || element === document.body || typeof element.focus !== 'function') return
  if (!element.isConnected) return
  element.focus()
}
