import { useState } from 'react'
import { copy, type Language } from '../copy'
import { BlockedNote } from './BlockedNote'
import { EyeSwitch } from './EyeSwitch'
import { LanguageLink } from './LanguageLink'
import { Story } from './Story'
import { useScene } from './useScene'

/** Without WebGL, a picture takes the scene's place: between the title and the words on a phone upright. */
const PICTURE =
  "still:after:absolute still:after:inset-x-0 still:after:top-0 still:after:h-svh still:after:bg-[url('/still.webp')] still:after:bg-size-[min(92vw,92svh-17vw-17.5rem)] still:after:bg-position-[center_calc(8svh+17vw)] still:after:bg-no-repeat still:after:content-[''] wide:still:after:bg-size-[min(92vw,70vh)] wide:still:after:bg-bottom"

export function Landing({ language: first }: { language: Language }) {
  const [language, setLanguage] = useState(first)
  const [hasDownloaded, setHasDownloaded] = useState(false)
  const { canvas, toggle, title, story, isNight } = useScene(language)
  const words = copy[language]

  return (
    <>
      <header className={PICTURE}>
        <h1
          ref={title}
          className="absolute inset-x-[4vw] top-[8svh] text-center wide:top-[5vh] short:top-[9svh] short:pointer-events-none short:z-1 short:right-[54vw] short:left-(--side)"
        >
          <img
            className="inline h-auto max-h-[40vh] w-auto max-w-full [filter:brightness(1.07)_drop-shadow(0_8px_10px_#7a2f3a40)]"
            src="/title.webp"
            alt="Tarsomnia"
            width={2400}
            height={389}
            fetchPriority="high"
          />
        </h1>
        {/* Transparent, and between the title and the rest of the text. On a phone it goes on under the address bar:
            if it ended there, Safari would paint the bar one colour and leave it while the sky changes. */}
        <canvas
          ref={canvas}
          className="fixed inset-x-0 top-0 h-[calc(100lvh+4rem)] w-full wide:h-lvh touch-pan-y opacity-0 transition-opacity duration-600 ease-[ease] ready:opacity-100 still:hidden"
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
