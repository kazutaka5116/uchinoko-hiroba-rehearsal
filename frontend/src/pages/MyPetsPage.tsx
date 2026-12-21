import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { PetListItem } from '../components/PetListItem'
import type { Pet } from '../types'

export function MyPetsPage() {
  const [myPets, setMyPets] = useState<Pet[] | null>(null)
  const [following, setFollowing] = useState<Pet[] | null>(null)

  useEffect(() => {
    api.myPets().then(setMyPets)
    api.following().then(setFollowing)
  }, [])

  return (
    <div className="feed">
      <div className="section-head">
        <h1>うちの子</h1>
        <Link to="/pets/new" className="btn">
          ＋ うちの子を登録
        </Link>
      </div>
      {myPets?.length === 0 && <p className="muted">まだ登録されていません。</p>}
      <ul className="pet-list">
        {myPets?.map((pet) => (
          <PetListItem key={pet.id} pet={pet} onChange={() => {}} />
        ))}
      </ul>

      <h2>フォロー中の子</h2>
      {following?.length === 0 && (
        <p className="muted">
          まだだれもフォローしていません。<Link to="/explore">さがしてみる</Link>
        </p>
      )}
      <ul className="pet-list">
        {following?.map((pet) => (
          <PetListItem
            key={pet.id}
            pet={pet}
            onChange={(p) => setFollowing((prev) => prev!.map((x) => (x.id === p.id ? p : x)))}
          />
        ))}
      </ul>
    </div>
  )
}
