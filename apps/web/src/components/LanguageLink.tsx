import type { MouseEvent } from 'react'
import { languages, type Language } from '../copy'

/** A real link, so it works before and without JavaScript. With it, the words change in place and the scene carries on. */
export function LanguageLink({ to, onChange }: { to: Language; onChange: (language: Language) => void }) {
  const { path, name } = languages[to]
  const change = (event: MouseEvent) => {
    // Remembered, so the server sends this visitor to the language they chose, not their browser's. See vercel.json.
    document.cookie = `language=${to}; path=/; max-age=31536000; samesite=lax; secure`
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    history.replaceState(null, '', path)
    onChange(to)
  }
  return (
    <a
      className="fixed top-[18px] right-[max(1.25rem,env(safe-area-inset-right))] z-2 rounded-full bg-sky/75 px-3 py-2 text-ink"
      // Says it was chosen, for a new tab or a page without JavaScript, or the server would send it back.
      href={`${path}?language=${to}`}
      hrefLang={to}
      lang={to}
      onClick={change}
    >
      {name}
    </a>
  )
}
