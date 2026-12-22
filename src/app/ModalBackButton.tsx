import { BackIcon } from './icons'

/**
 * Sits at the start of a modal header. Steps back one level: to the previous
 * step in a multi-step modal, otherwise to the page underneath.
 */
export function ModalBackButton({
  onClick,
  disabled,
}: {
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className="modal-back"
      aria-label="Back"
      title="Back"
      onClick={onClick}
      disabled={disabled}
    >
      <BackIcon />
    </button>
  )
}
