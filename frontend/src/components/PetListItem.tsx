import { Link } from 'react-router'
import { SPECIES_LABEL } from '../format'
import type { Pet } from '../types'
import { FollowButton } from './FollowButton'
import { MemorialBadge } from './MemorialBadge'
import { PetAvatar } from './PetAvatar'

interface Props {
  pet: Pet
  onChange: (pet: Pet) => void
}

export function PetListItem({ pet, onChange }: Props) {
  return (
    <li className="card pet-item">
      <Link to={`/pets/${pet.id}`} className="pet-item-main">
        <PetAvatar pet={pet} size={56} />
        <div>
          <div>
            <strong>{pet.name}</strong> <span className="muted small">{SPECIES_LABEL[pet.species]}</span>{' '}
            {pet.memorial && <MemorialBadge />}
          </div>
          <div className="muted small">
            飼い主：{pet.owner.displayName} ・ フォロワー {pet.followerCount}
          </div>
        </div>
      </Link>
      <FollowButton pet={pet} onChange={onChange} />
    </li>
  )
}
