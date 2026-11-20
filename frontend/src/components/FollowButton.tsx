import { useState } from 'react'
import { api } from '../api'
import type { Pet } from '../types'

interface Props {
  pet: Pet
  onChange: (pet: Pet) => void
}

export function FollowButton({ pet, onChange }: Props) {
  const [busy, setBusy] = useState(false)
  if (pet.mine) return null

  const toggle = async () => {
    setBusy(true)
    try {
      if (pet.followedByMe) {
        await api.unfollow(pet.id)
        onChange({ ...pet, followedByMe: false, followerCount: pet.followerCount - 1 })
      } else {
        await api.follow(pet.id)
        onChange({ ...pet, followedByMe: true, followerCount: pet.followerCount + 1 })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <button className={pet.followedByMe ? 'btn btn-secondary' : 'btn'} onClick={toggle} disabled={busy}>
      {pet.followedByMe ? 'フォロー中' : 'フォローする'}
    </button>
  )
}
