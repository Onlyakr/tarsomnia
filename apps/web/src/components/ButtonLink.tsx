import type { ComponentProps } from 'react'

const GLOSS = 'bg-[linear-gradient(color-mix(in_srgb,var(--ink)_86%,#fff),var(--ink)_55%)] shadow-button'

/** A link that looks like a vinyl button. It turns light at night, with the rest of the page. */
export function ButtonLink({ className = '', ...props }: ComponentProps<'a'>) {
  return (
    <a
      className={`rounded-full px-[1.6rem] py-[0.85rem] text-[1.0625rem] font-semibold text-on-ink transition-transform duration-150 ease-out active:scale-96 ${GLOSS} ${className}`}
      {...props}
    />
  )
}
