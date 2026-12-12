import { useState } from 'react'
import { copy, type Language } from '../copy'
import { BlockedNote } from './BlockedNote'
import { EyeSwitch } from './EyeSwitch'
import { LanguageLink } from './LanguageLink'
import styles from './Landing.module.css'
import { Story } from './Story'
import { useScene } from './useScene'

export function Landing({ language: first }: { language: Language }) {
  const [language, setLanguage] = useState(first)
  const [hasDownloaded, setHasDownloaded] = useState(false)
  const { canvas, toggle, story, isNight } = useScene(language)
  const words = copy[language]

  return (
    <>
      <header className={styles.header}>
        <h1 className={styles.title}>
          <img src="/title.webp" alt="Tarsomnia" width={2400} height={389} fetchPriority="high" />
        </h1>
        <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
        <LanguageLink to={language === 'en' ? 'th' : 'en'} onChange={setLanguage} />
      </header>
      <Story ref={story} words={words} onDownload={() => setHasDownloaded(true)} />
      <footer>
        <BlockedNote words={words} isOpen={hasDownloaded} onClose={() => setHasDownloaded(false)} />
        <EyeSwitch ref={toggle} label={words.night} isOn={isNight} />
      </footer>
    </>
  )
}
