import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api, PAGE_SIZE } from '../api'
import { PostCard } from '../components/PostCard'
import { PostComposer } from '../components/PostComposer'
import type { Post } from '../types'

export function TimelinePage() {
  const [posts, setPosts] = useState<Post[] | null>(null)
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)

  useEffect(() => {
    api.timeline(0).then((list) => {
      setPosts(list)
      setHasMore(list.length === PAGE_SIZE)
    })
  }, [])

  const loadMore = async () => {
    const next = page + 1
    const list = await api.timeline(next)
    setPosts((prev) => [...(prev ?? []), ...list])
    setPage(next)
    setHasMore(list.length === PAGE_SIZE)
  }

  return (
    <div className="feed">
      <PostComposer onPosted={(post) => setPosts((prev) => [post, ...(prev ?? [])])} />
      {posts === null && <p className="center muted">読み込み中…</p>}
      {posts?.length === 0 && (
        <div className="card empty">
          <p>まだ投稿がありません。</p>
          <p>
            <Link to="/explore">ほかの子をさがして</Link> フォローしてみましょう。
          </p>
        </div>
      )}
      {posts?.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          onChange={(updated) => setPosts((prev) => prev!.map((p) => (p.id === updated.id ? updated : p)))}
          onDeleted={(id) => setPosts((prev) => prev!.filter((p) => p.id !== id))}
        />
      ))}
      {hasMore && (
        <button className="btn btn-secondary" onClick={loadMore}>
          もっと見る
        </button>
      )}
    </div>
  )
}
