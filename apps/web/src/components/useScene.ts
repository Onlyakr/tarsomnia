import { useEffect, useRef, useState } from 'react'
import type { Language } from '../copy'
import type { Scene } from '../scene/start'

/** Runs the 3D scene behind the page. React holds the words and the state, and the scene draws itself. */
export function useScene(language: Language) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const story = useRef<HTMLElement>(null)
  const scene = useRef<Scene>(undefined)
  const [isNight, setIsNight] = useState(false)

  useEffect(() => {
    let isGone = false
    const page = document.documentElement
    // Loaded apart, so the words are there and the links work before the 3D code arrives.
    import('../scene/start')
      .then(({ startScene }) =>
        startScene({
          canvas: canvas.current!,
          toggle: toggle.current!,
          title: title.current!,
          story: story.current!,
          onNight: setIsNight,
        }),
      )
      .then(
        (started) => {
          if (isGone) return started.stop()
          scene.current = started
          page.classList.add('ready')
        },
        (error: unknown) => {
          // Without WebGL the words, the download and a still picture are left.
          console.warn('The 3D scene could not start.', error)
          page.classList.add('still')
        },
      )
    return () => {
      isGone = true
      scene.current?.stop()
      scene.current = undefined
      page.classList.remove('ready', 'still')
    }
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('night', isNight)
  }, [isNight])

  // Another language makes the story longer or shorter.
  useEffect(() => {
    document.documentElement.lang = language
    scene.current?.plan()
    // And once more in its own font, which is only fetched when the words first need it.
    void document.fonts.ready.then(() => scene.current?.plan())
  }, [language])

  return { canvas, toggle, title, story, isNight }
}
