import { useRef } from 'react'
import { useDismiss } from './useDismiss'
import { CloseIcon } from './icons'
import { ModalBackButton } from './ModalBackButton'

export function ConfirmModal({
  message,
  confirmLabel,
  tone = 'danger',
  isSubmitting = false,
  onCancel,
  onConfirm,
}: {
  message: string
  confirmLabel: string
  /** Visual weight of the confirm button: red for destructive, blue otherwise. */
  tone?: 'danger' | 'primary'
  isSubmitting?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const modalRef = useRef<HTMLDivElement>(null)
  useDismiss(modalRef, () => {
    if (!isSubmitting) onCancel()
  })

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="modal" ref={modalRef}>
        <div className="modal-head">
          <ModalBackButton onClick={onCancel} disabled={isSubmitting} />
          <h2 id="confirm-title" className="modal-title">
            Confirm Action
          </h2>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          <p className="confirm-message">{message}</p>
          <div className="modal-foot">
            <button
              type="button"
              className="btn-neutral"
              disabled={isSubmitting}
              onClick={onCancel}
            >
              Cancel
            </button>
            <button
              type="button"
              className={tone === 'danger' ? 'btn-danger-solid' : 'btn-primary'}
              disabled={isSubmitting}
              onClick={onConfirm}
            >
              {isSubmitting ? 'Please wait…' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

