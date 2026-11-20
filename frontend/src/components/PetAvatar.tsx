import { SPECIES_ICON } from '../format'
import type { Species } from '../types'
import { Icon } from './Icon'

interface Props {
  pet: { name: string; species: Species; avatarUrl: string | null; memorial: boolean }
  size?: number
}

export function PetAvatar({ pet, size = 48 }: Props) {
  const style = { width: size, height: size }
  const className = `avatar${pet.memorial ? ' avatar-memorial' : ''}`
  if (pet.avatarUrl) {
    return <img className={className} style={style} src={pet.avatarUrl} alt={pet.name} />
  }
  return (
    <span className={`${className} avatar-placeholder`} style={style} role="img" aria-label={pet.name}>
      <Icon name={SPECIES_ICON[pet.species]} size={size * 0.6} />
    </span>
  )
}
