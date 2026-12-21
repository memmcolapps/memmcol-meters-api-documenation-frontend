import type { KeyboardEvent, MouseEvent } from 'react'

// Controls inside a row keep their own behaviour; only a click on the row's
// plain content opens the item.
const CONTROLS = 'a, button, input, select, textarea, label, [role="menu"], [role="menuitem"]'

type RowOpenOptions = {
  /** Opens the item: navigate to its page or show its panel. */
  onOpen: () => void
  /** The item's page, for Cmd/Ctrl-click and middle-click into a new tab. */
  href?: string
  /** Called on hover or focus, to start loading the item before the click. */
  onIntent?: () => void
  /** Extra classes for the row. */
  className?: string
}

function startedOnControl(event: MouseEvent<HTMLElement>) {
  const target = event.target as Element | null
  // Clicks from portals (menus, modals) bubble through React but aren't in the row.
  if (!target || !event.currentTarget.contains(target)) return true
  return Boolean(target.closest(CONTROLS))
}

function hasTextSelection() {
  return Boolean(window.getSelection()?.toString())
}

/** Props that make a table row open its item on click or Enter. */
export function clickableRow({ onOpen, href, onIntent, className }: RowOpenOptions) {
  return {
    className: className ? `${className} is-clickable` : 'is-clickable',
    tabIndex: 0,
    onClick: (event: MouseEvent<HTMLElement>) => {
      if (startedOnControl(event) || hasTextSelection()) return
      if (href && (event.metaKey || event.ctrlKey)) {
        window.open(href, '_blank', 'noopener')
        return
      }
      onOpen()
    },
    onAuxClick: (event: MouseEvent<HTMLElement>) => {
      if (event.button !== 1 || !href || startedOnControl(event)) return
      window.open(href, '_blank', 'noopener')
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (event.target !== event.currentTarget || event.key !== 'Enter') return
      event.preventDefault()
      onOpen()
    },
    onMouseEnter: onIntent,
    onFocus: onIntent,
  }
}
