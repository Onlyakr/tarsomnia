export type Language = 'en' | 'th'

/** Where each language lives, and what it calls itself. */
export const languages: Record<Language, { path: string; name: string }> = {
  en: { path: '/', name: 'English' },
  th: { path: '/th/', name: 'ไทย' },
}

export type Beat = { heading?: string; text: string; download?: true }

export type Copy = {
  description: string
  download: string
  blocked: string
  allow: string
  close: string
  night: string
  hint: string
  beats: Beat[]
}

/** Every word on the page. Each beat has a shot of its own in scene/shots.ts. */
export const copy: Record<Language, Copy> = {
  en: {
    description: 'Keeps your Mac awake while your AI agents work. One switch.',
    download: 'Download for Mac',
    blocked: 'Blocked the first time you open it?',
    allow: 'Go to System Settings > Privacy & Security, then click Open Anyway.',
    close: 'Close',
    night: 'Night',
    hint: 'Drag the sky or flip the switch',
    beats: [
      { text: 'Keeps your Mac awake while your AI agents work.', download: true },
      {
        heading: 'Your Mac sleeps.\nAgents stop.',
        text: 'Leave it alone for a while and macOS goes to sleep, with the work half done.',
      },
      { heading: 'So someone else stays up.', text: 'Flip the switch. The screen stays on until you flip it back.' },
      {
        heading: 'Long jobs get to finish.',
        text: 'Builds, refactors and test runs keep going while you are at lunch.',
      },
      { heading: 'One switch.\nThat is the app.', text: 'No account. No settings. Nothing to learn.' },
      { heading: 'Work is done.\nLet it sleep.', text: 'Needs macOS 15 or later.', download: true },
    ],
  },
  th: {
    description: 'ทำให้ Mac ไม่หลับ ระหว่างที่ AI agent ทำงาน มีแค่สวิตช์เดียว',
    download: 'ดาวน์โหลดสำหรับ Mac',
    blocked: 'เปิดครั้งแรกแล้วโดนบล็อก?',
    allow: 'ไปที่ System Settings > Privacy & Security แล้วกด Open Anyway',
    close: 'ปิด',
    night: 'กลางคืน',
    hint: 'ลากท้องฟ้า หรือกดสวิตช์',
    beats: [
      { text: 'ทำให้ Mac ไม่หลับ ระหว่างที่ AI agent ทำงาน', download: true },
      { heading: 'Mac หลับ งานก็หยุด', text: 'ทิ้งเครื่องไว้สักพัก macOS ก็หลับ ทั้งที่งานยังไม่เสร็จ' },
      { heading: 'เลยต้องมีใครสักตัว\nอยู่เฝ้า', text: 'เปิดสวิตช์ แล้วจอจะไม่ดับจนกว่าคุณจะปิด' },
      { heading: 'งานยาวแค่ไหน\nก็รันจนจบ', text: 'Build, refactor, test รันต่อได้ตอนคุณไปกินข้าว' },
      { heading: 'สวิตช์เดียว จบ', text: 'ไม่ต้องสมัคร ไม่ต้องตั้งค่า ไม่ต้องเรียนรู้อะไร' },
      { heading: 'งานเสร็จแล้ว\nให้มันนอนเถอะ', text: 'ใช้กับ macOS 15 ขึ้นไป', download: true },
    ],
  },
}
