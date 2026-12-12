import type { MouseEvent } from 'react'
import { languages, type Language } from '../copy'
import styles from './LanguageLink.module.css'

/** A real link, so it works before and without JavaScript. With it, the words change in place and the scene carries on. */
export function LanguageLink({ to, onChange }: { to: Language; onChange: (language: Language) => void }) {
  const { path, name } = languages[to]
  const change = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    history.replaceState(null, '', path)
    // Remembered, so the server does not send this visitor to their browser's language again. See vercel.json.
    document.cookie = `language=${to}; path=/; max-age=31536000; samesite=lax; secure`
    onChange(to)
  }
  return (
    <a className={styles.link} href={path} hrefLang={to} lang={to} onClick={change}>
      {name}
    </a>
  )
}
