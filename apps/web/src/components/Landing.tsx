import { useState } from 'react'
import { copy, type Language } from '../copy'
import { BlockedNote } from './BlockedNote'
import { EyeSwitch } from './EyeSwitch'
import { LanguageLink } from './LanguageLink'
import { Story } from './Story'
import { useScene } from './useScene'

/** Without WebGL, a picture takes the scene's place. */
const PICTURE =
  "still:after:absolute still:after:inset-x-0 still:after:top-0 still:after:h-svh still:after:bg-[url('/still.webp')] still:after:bg-size-[min(92vw,70vh)] still:after:bg-position-[center_38%] still:after:bg-no-repeat still:after:content-[''] wide:still:after:bg-bottom"

export function Landing({ language: first }: { language: Language }) {
  const [language, setLanguage] = useState(first)
  const [hasDownloaded, setHasDownloaded] = useState(false)
  const { canvas, toggle, story, isNight } = useScene(language)
  const words = copy[language]

  return (
    <>
      <header className={PICTURE}>
        <h1 className="absolute inset-x-[4vw] top-[8svh] text-center wide:top-[5vh]">
          <img
            className="inline h-auto max-h-[40vh] w-auto max-w-full [filter:brightness(1.07)_drop-shadow(0_8px_10px_#7a2f3a40)]"
            src="/title.webp"
            alt="Tarsomnia"
            width={2400}
            height={389}
            fetchPriority="high"
          />
        </h1>
        {/* Transparent, and between the title and the rest of the text. */}
        <canvas
          ref={canvas}
          className="fixed inset-0 h-lvh w-full touch-pan-y opacity-0 transition-opacity duration-600 ease-[ease] ready:opacity-100 still:hidden"
          aria-hidden="true"
        />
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
