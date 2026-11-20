import {
  mdiCakeVariant,
  mdiCamera,
  mdiCat,
  mdiCommentOutline,
  mdiDog,
  mdiHeart,
  mdiHeartOutline,
  mdiLooks,
  mdiPaw,
} from '@mdi/js'

/** アプリで使うアイコン（Material Design Icons のパスデータ） */
const ICONS = {
  paw: mdiPaw,
  dog: mdiDog,
  cat: mdiCat,
  heart: mdiHeart,
  heartOutline: mdiHeartOutline,
  comment: mdiCommentOutline,
  camera: mdiCamera,
  cake: mdiCakeVariant,
  rainbow: mdiLooks,
} as const

export type IconName = keyof typeof ICONS

interface Props {
  name: IconName
  /** 大きさ。省略すると周りの文字と同じ大きさ（1em）になる */
  size?: number | string
  /** 指定するとスクリーンリーダー向けのラベルになる。省略すると飾りとして読み上げない */
  label?: string
  className?: string
}

/** 色は文字色（currentColor）に合わせる */
export function Icon({ name, size = '1em', label, className }: Props) {
  return (
    <svg
      className={`icon${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path d={ICONS[name]} />
    </svg>
  )
}
