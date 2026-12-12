import type { Copy } from '../copy'

/** It pops up above the switch. Closed, it is hidden from everyone, screen readers too. */
const CLOSED = 'invisible translate-y-3 opacity-0'
const MOTION = '[transition:opacity_0.2s_ease-out,translate_0.35s_cubic-bezier(0.3,1.4,0.5,1),visibility_0.2s]'

type BlockedNoteProps = { words: Copy; isOpen: boolean; onClose: () => void }

/** macOS stops an app that Apple has not checked. The way past that only matters once someone has the app. */
export function BlockedNote({ words, isOpen, onClose }: BlockedNoteProps) {
  return (
    <div
      className={`fixed bottom-[116px] left-1/2 z-3 flex w-[min(26rem,100vw-32px)] -translate-x-1/2 items-start gap-2 rounded-3xl bg-paper py-4 pr-3 pl-5 text-cocoa shadow-note ${MOTION} ${isOpen ? '' : CLOSED}`}
      role="status"
    >
      <p className="flex-1">
        <strong className="block font-semibold">{words.blocked}</strong> {words.allow}
      </p>
      <button
        className="size-8 flex-none cursor-pointer rounded-full p-2 focus-visible:outline-offset-0 focus-visible:outline-cocoa"
        type="button"
        aria-label={words.close}
        onClick={onClose}
      >
        <svg
          className="fill-none stroke-current stroke-2 [stroke-linecap:round]"
          viewBox="0 0 16 16"
          aria-hidden="true"
        >
          <path d="m4 4 8 8m0-8-8 8" />
        </svg>
      </button>
    </div>
  )
}
