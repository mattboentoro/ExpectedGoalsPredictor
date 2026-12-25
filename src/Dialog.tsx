import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Dialog({ title, children, onClose, className, headerAction, open = true }: {
  title: string
  children: ReactNode
  onClose: () => void
  className?: string
  headerAction?: ReactNode
  open?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  useLayoutEffect(() => {
    if (!open) return
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [open])
  return (
    <dialog ref={dialog} className={className} aria-labelledby={id} onCancel={onClose}>
      <div className="row">
        <h2 id={id}>{title}</h2>
        {headerAction}
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X /></button>
      </div>
      {children}
    </dialog>
  )
}
