import type { Ref } from 'react'
import type { Copy } from '../copy'
import styles from './Story.module.css'

/** Served with the page while the repository is private. */
const DOWNLOAD = '/Tarsomnia.dmg'

type StoryProps = { ref: Ref<HTMLElement>; words: Copy; onDownload: () => void }

export function Story({ ref, words, onDownload }: StoryProps) {
  return (
    <main ref={ref} className={styles.story}>
      {words.beats.map(({ heading, text, download }, i) => (
        <section key={i} className={styles.beat}>
          {heading && <h2 className={styles.heading}>{heading}</h2>}
          <p className={styles.text}>{text}</p>
          {download && (
            <a className={styles.download} href={DOWNLOAD} download onClick={onDownload}>
              {words.download}
            </a>
          )}
          {i === 0 && <p className={styles.hint}>{words.hint}</p>}
        </section>
      ))}
    </main>
  )
}
