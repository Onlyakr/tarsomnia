import type { Ref } from 'react'
import type { Copy } from '../copy'
import { ButtonLink } from './ButtonLink'

/** The newest release, built by GitHub Actions. */
const DOWNLOAD = 'https://github.com/Onlyakr/tarsomnia/releases/latest/download/Tarsomnia.dmg'

/** On a wide screen each beat keeps clear of what its shot shows. On a narrow one they all sit at the bottom. */
const PLACES = [
  // Ends above the branch.
  'pb-[130px] wide:min-h-svh wide:justify-end wide:pb-[38svh] short:pb-[96px]',
  // Clear of the branch, which crosses below the middle.
  'pb-[124px] wide:min-h-[130vh] wide:justify-center wide:pb-[14vh] short:pb-[24vh]',
  'pb-[124px] wide:min-h-[130vh] wide:justify-center wide:pb-[14vh] short:pb-[24vh]',
  // On the right, clear of the moon.
  'pb-[124px] *:w-full wide:min-h-[130vh] wide:items-end wide:justify-center wide:pt-[30vh] wide:pb-0 short:pt-0 short:pb-[24vh]',
  'pb-[124px] wide:min-h-[130vh] wide:justify-center wide:pb-0 short:pb-[24vh]',
  'pb-[124px] wide:min-h-svh wide:justify-center wide:pb-[14vh] short:pb-[24vh]',
]

const HEADING =
  'mb-5 font-display text-[2.1rem] leading-[1.08] tracking-[-0.015em] text-balance whitespace-pre-line wide:text-[clamp(2.4rem,4.2vw,4.25rem)] short:mb-3 short:text-[1.9rem] th:font-sans th:leading-[1.35] th:font-semibold th:tracking-normal wide:th:text-[clamp(2.1rem,3.8vw,3.7rem)] short:th:text-[1.75rem]'

type StoryProps = { ref: Ref<HTMLElement>; words: Copy; onDownload: () => void }

export function Story({ ref, words, onDownload }: StoryProps) {
  return (
    // The scene behind takes the pointer, except on the links.
    <main ref={ref} className="pointer-events-none relative">
      {words.beats.map(({ heading, text, download }, i) => (
        <section
          key={i}
          className={`flex min-h-svh flex-col items-start justify-end px-6 *:max-w-[30rem] wide:px-(--side) short:*:max-w-[40vw] ${PLACES[i]}`}
        >
          {heading && <h2 className={HEADING}>{heading}</h2>}
          <p
            className={`text-lg leading-[1.55] wide:text-xl wide:leading-[1.55] short:text-base short:leading-[1.55] ${i === 0 ? 'max-w-[19rem]! short:max-w-[16rem]!' : ''}`}
          >
            {text}
          </p>
          {download && (
            <ButtonLink className="pointer-events-auto mt-6 short:mt-4" href={DOWNLOAD} onClick={onDownload}>
              {words.download}
            </ButtonLink>
          )}
          {i === 0 && (
            <p className="absolute top-[calc(100svh-64px)] right-[7vw] hidden wide:block short:hidden still:hidden">
              {words.hint}
            </p>
          )}
        </section>
      ))}
    </main>
  )
}
