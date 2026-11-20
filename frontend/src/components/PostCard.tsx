import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '../api'
import { formatDateTime } from '../format'
import type { Post } from '../types'
import { Icon } from './Icon'
import { PetAvatar } from './PetAvatar'

interface Props {
  post: Post
  /** いいねの状態が変わったときに、更新後の投稿を受け取る */
  onChange: (post: Post) => void
  onDeleted?: (id: number) => void
}

export function PostCard({ post, onChange, onDeleted }: Props) {
  const [busy, setBusy] = useState(false)

  const toggleLike = async () => {
    if (busy) return
    setBusy(true)
    const liked = post.likedByMe
    try {
      await (liked ? api.unlike(post.id) : api.like(post.id))
      onChange({ ...post, likedByMe: !liked, likeCount: post.likeCount + (liked ? -1 : 1) })
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('この投稿を削除しますか？')) return
    await api.deletePost(post.id)
    onDeleted?.(post.id)
  }

  return (
    <article className="card post-card">
      <div className="post-head">
        <Link to={`/pets/${post.pet.id}`} className="post-pet">
          <PetAvatar pet={post.pet} size={40} />
          <strong>{post.pet.name}</strong>
          {post.pet.memorial && (
            <span className="memorial-mark" title="メモリアルアカウント">
              <Icon name="rainbow" label="メモリアルアカウント" />
            </span>
          )}
        </Link>
        <span className="muted small">{formatDateTime(post.createdAt)}</span>
      </div>
      <Link to={`/posts/${post.id}`}>
        <img className="post-image" src={post.imageUrl} alt={post.caption ?? `${post.pet.name}の写真`} />
      </Link>
      <div className="post-body">
        <div className="post-actions">
          <button
            className={`btn-icon${post.likedByMe ? ' liked' : ''}`}
            onClick={toggleLike}
            aria-pressed={post.likedByMe}
            aria-label="いいね"
          >
            <Icon name={post.likedByMe ? 'heart' : 'heartOutline'} size={20} />
            {post.likeCount}
          </button>
          <Link to={`/posts/${post.id}`} className="btn-icon" aria-label="コメント">
            <Icon name="comment" size={20} />
            {post.commentCount}
          </Link>
          {post.mine && onDeleted && (
            <button className="btn-link danger push-right" onClick={handleDelete}>
              削除
            </button>
          )}
        </div>
        {post.caption && <p className="caption">{post.caption}</p>}
      </div>
    </article>
  )
}
