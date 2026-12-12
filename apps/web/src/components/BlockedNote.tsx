import type { Copy } from '../copy'
import styles from './BlockedNote.module.css'

type BlockedNoteProps = { words: Copy; isOpen: boolean; onClose: () => void }

/** macOS stops an app that Apple has not checked. The way past that only matters once someone has the app. */
export function BlockedNote({ words, isOpen, onClose }: BlockedNoteProps) {
  return (
    <div className={`${styles.note} ${isOpen ? styles.open : ''}`} role="status">
      <p className={styles.text}>
        <strong>{words.blocked}</strong> {words.allow}
      </p>
      <button className={styles.close} type="button" aria-label={words.close} onClick={onClose}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="m4 4 8 8m0-8-8 8" />
        </svg>
      </button>
    </div>
  )
}
