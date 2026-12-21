import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { ApiError } from '../api'
import { useAuth } from '../auth'
import { Icon } from '../components/Icon'

export function RegisterPage() {
  const { me, register } = useAuth()
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  if (me) return <Navigate to="/" replace />

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    setFieldErrors({})
    try {
      await register(email, password, displayName)
      navigate('/pets/new')
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
        setFieldErrors(err.errors)
      } else {
        setError('登録に失敗しました')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <h1 className="auth-title">
        <Icon name="paw" className="brand-icon" />
        うちの子ひろば
      </h1>
      <form className="card form" onSubmit={handleSubmit}>
        <h2>新規登録</h2>
        <label>
          飼い主のニックネーム
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required maxLength={50} />
          {fieldErrors.displayName && <span className="error small">{fieldErrors.displayName}</span>}
        </label>
        <label>
          メールアドレス
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          {fieldErrors.email && <span className="error small">{fieldErrors.email}</span>}
        </label>
        <label>
          パスワード（8文字以上）
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
          />
          {fieldErrors.password && <span className="error small">{fieldErrors.password}</span>}
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? '登録中…' : '登録する'}
        </button>
        <p className="center small">
          アカウントをお持ちの方は <Link to="/login">ログイン</Link>
        </p>
      </form>
    </div>
  )
}
