import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'
import { PetListItem } from '../components/PetListItem'
import type { Pet } from '../types'

export function ExplorePage() {
  const [query, setQuery] = useState('')
  const [pets, setPets] = useState<Pet[] | null>(null)

  const search = (q: string) => api.searchPets(q).then(setPets)

  useEffect(() => {
    search('')
  }, [])

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    search(query)
  }

  const replace = (pet: Pet) => setPets((prev) => prev!.map((p) => (p.id === pet.id ? pet : p)))

  return (
    <div className="feed">
      <h1>ペットをさがす</h1>
      <form className="search" onSubmit={handleSubmit}>
        <input placeholder="名前でさがす" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="btn" type="submit">
          検索
        </button>
      </form>
      {pets === null && <p className="center muted">読み込み中…</p>}
      {pets?.length === 0 && <p className="center muted">見つかりませんでした</p>}
      <ul className="pet-list">
        {pets?.map((pet) => (
          <PetListItem key={pet.id} pet={pet} onChange={replace} />
        ))}
      </ul>
    </div>
  )
}
