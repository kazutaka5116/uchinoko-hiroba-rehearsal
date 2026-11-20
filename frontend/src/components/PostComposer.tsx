import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, ApiError } from '../api'
import type { Pet, Post } from '../types'
import { Icon } from './Icon'

interface Props {
  onPosted: (post: Post) => void
}

/** 自分のペットとして写真を投稿するフォーム。 */
export function PostComposer({ onPosted }: Props) {
  const [pets, setPets] = useState<Pet[] | null>(null)
  const [petId, setPetId] = useState<number | null>(null)
  const [caption, setCaption] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [formKey, setFormKey] = useState(0)

  useEffect(() => {
    api.myPets().then((list) => {
      setPets(list)
      if (list.length > 0) setPetId(list[0].id)
    })
  }, [])

  useEffect(() => {
    if (!image) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(image)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  if (pets === null) return null
  if (pets.length === 0) {
    return (
      <div className="card composer">
        <p>
          投稿するには、まず <Link to="/pets/new">うちの子を登録</Link> しましょう。
        </p>
      </div>
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!petId || !image) {
      setError('写真を選んでください')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const post = await api.createPost(petId, caption, image)
      setCaption('')
      setImage(null)
      setFormKey((k) => k + 1)
      onPosted(post)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '投稿に失敗しました')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="card composer" onSubmit={handleSubmit} key={formKey}>
      <div className="composer-row">
        <label>
          だれとして投稿？
          <select value={petId ?? ''} onChange={(e) => setPetId(Number(e.target.value))}>
            {pets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="file-label">
          <Icon name="camera" />
          写真を選ぶ
          <input
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            onChange={(e) => setImage(e.target.files?.[0] ?? null)}
            hidden
          />
        </label>
      </div>
      {preview && <img className="composer-preview" src={preview} alt="選んだ写真" />}
      <textarea
        placeholder="ひとこと（任意）"
        value={caption}
        maxLength={1000}
        rows={2}
        onChange={(e) => setCaption(e.target.value)}
      />
      {error && <p className="error">{error}</p>}
      <div className="composer-row">
        <span />
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? '投稿中…' : '投稿する'}
        </button>
      </div>
    </form>
  )
}
