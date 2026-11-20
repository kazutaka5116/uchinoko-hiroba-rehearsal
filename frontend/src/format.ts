import type { Birthday, Species } from './types'

export const SPECIES_LABEL: Record<Species, string> = {
  DOG: '犬',
  CAT: '猫',
  OTHER: 'その他',
}

export const SPECIES_ICON = {
  DOG: 'dog',
  CAT: 'cat',
  OTHER: 'paw',
} as const satisfies Record<Species, string>

/** 誕生日を表示用の文字列にする。例：「2019年5月10日」「5月10日（年は不明）」 */
export function formatBirthday(birthday: Birthday | null): string {
  if (!birthday) {
    return '未登録'
  }
  const monthDay = `${birthday.month}月${birthday.day}日`
  return birthday.year ? `${birthday.year}年${monthDay}` : `${monthDay}（年は不明）`
}

/** 投稿日時を表示用の文字列にする。例：「2026/11/09 14:05」 */
export function formatDateTime(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
