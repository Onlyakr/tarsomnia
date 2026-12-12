import type { Ref } from 'react'
import styles from './EyeSwitch.module.css'

/** The app's own switch. The scene listens to it and moves its knob, so it only has to say what it is. */
export function EyeSwitch({ ref, label, isOn }: { ref: Ref<HTMLButtonElement>; label: string; isOn: boolean }) {
  return (
    <button ref={ref} className={styles.switch} type="button" role="switch" aria-checked={isOn} aria-label={label}>
      <span className={styles.knob} />
    </button>
  )
}
