import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, ApiError, PAGE_SIZE } from '../api'
import { FollowButton } from '../components/FollowButton'
import { MemorialBadge } from '../components/MemorialBadge'
import { PetAvatar } from '../components/PetAvatar'
import { formatBirthday, SPECIES_LABEL } from '../format'
import type { Pet, Post } from '../types'
import { Icon } from '../components/Icon'

export function PetPage() {
  const petId = Number(useParams().id)
  const [pet, setPet] = useState<Pet | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPet(null)
    setError(null)
    api
      .getPet(petId)
      .then(setPet)
      .catch((e) => setError(e instanceof ApiError ? e.message : '読み込みに失敗しました'))
    api.petPosts(petId, 0).then((list) => {
      setPosts(list)
      setPage(0)
      setHasMore(list.length === PAGE_SIZE)
    })
  }, [petId])

  const loadMore = async () => {
    const next = page + 1
    const list = await api.petPosts(petId, next)
    setPosts((prev) => [...prev, ...list])
    setPage(next)
    setHasMore(list.length === PAGE_SIZE)
  }

  if (error) return <p className="center error">{error}</p>
  if (!pet) return <p className="center muted">読み込み中…</p>

  return (
    <div className="feed">
      <section className={`card profile${pet.memorial ? ' profile-memorial' : ''}`}>
        <PetAvatar pet={pet} size={112} />
        <div className="profile-info">
          <h1>
            {pet.name} {pet.memorial && <MemorialBadge />}
          </h1>
          <p className="muted">
            {SPECIES_LABEL[pet.species]} ・ 飼い主：{pet.owner.displayName}
          </p>
          <p className="profile-stats">
            <span>
              <strong>{pet.postCount}</strong> 投稿
            </span>
            <span>
              <strong>{pet.followerCount}</strong> フォロワー
            </span>
          </p>
          <p>
            <Icon name="cake" className="text-icon" />
            誕生日：{formatBirthday(pet.birthday)}
            {pet.mine && !pet.birthdayPublic && <span className="muted small">（非公開）</span>}
          </p>
          {pet.bio && <p className="bio">{pet.bio}</p>}
          <div className="profile-actions">
            <FollowButton pet={pet} onChange={setPet} />
            {pet.mine && (
              <Link to={`/pets/${pet.id}/edit`} className="btn btn-secondary">
                プロフィールを編集
              </Link>
            )}
          </div>
        </div>
      </section>

      {posts.length === 0 && <p className="center muted">まだ投稿がありません</p>}
      <div className="grid">
        {posts.map((post) => (
          <Link key={post.id} to={`/posts/${post.id}`} className="grid-item">
            <img src={post.imageUrl} alt={post.caption ?? `${pet.name}の写真`} />
          </Link>
        ))}
      </div>
      {hasMore && (
        <button className="btn btn-secondary" onClick={loadMore}>
          もっと見る
        </button>
      )}
    </div>
  )
}
