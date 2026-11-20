import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api, ApiError } from '../api'
import { PostCard } from '../components/PostCard'
import { formatDateTime } from '../format'
import type { Comment, Post } from '../types'

export function PostPage() {
  const postId = Number(useParams().id)
  const navigate = useNavigate()
  const [post, setPost] = useState<Post | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api
      .getPost(postId)
      .then(setPost)
      .catch((e) => setError(e instanceof ApiError ? e.message : '読み込みに失敗しました'))
    api.comments(postId).then(setComments)
  }, [postId])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!body.trim()) return
    try {
      const comment = await api.addComment(postId, body)
      setComments((prev) => [...prev, comment])
      setPost((prev) => prev && { ...prev, commentCount: prev.commentCount + 1 })
      setBody('')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'コメントできませんでした')
    }
  }

  const handleDeleteComment = async (commentId: number) => {
    if (!confirm('このコメントを削除しますか？')) return
    await api.deleteComment(postId, commentId)
    setComments((prev) => prev.filter((c) => c.id !== commentId))
  }

  if (error && !post) return <p className="center error">{error}</p>
  if (!post) return <p className="center muted">読み込み中…</p>

  return (
    <div className="feed">
      <PostCard post={post} onChange={setPost} onDeleted={() => navigate('/')} />
      <section className="card comments">
        <h2>コメント</h2>
        {comments.length === 0 && <p className="muted">まだコメントはありません</p>}
        <ul>
          {comments.map((c) => (
            <li key={c.id} className="comment">
              <div>
                <strong>{c.user.displayName}</strong>{' '}
                <span className="muted small">{formatDateTime(c.createdAt)}</span>
              </div>
              <p>{c.body}</p>
              {c.mine && (
                <button className="btn-link danger small" onClick={() => handleDeleteComment(c.id)}>
                  削除
                </button>
              )}
            </li>
          ))}
        </ul>
        <form className="comment-form" onSubmit={handleSubmit}>
          <input
            placeholder="コメントを書く"
            value={body}
            maxLength={500}
            onChange={(e) => setBody(e.target.value)}
          />
          <button className="btn" type="submit" disabled={!body.trim()}>
            送信
          </button>
        </form>
        {error && <p className="error">{error}</p>}
      </section>
    </div>
  )
}
