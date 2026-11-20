import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api, ApiError } from '../api'
import { PetAvatar } from '../components/PetAvatar'
import { SPECIES_LABEL } from '../format'
import type { Pet, PetInput, Species } from '../types'
import { Icon } from '../components/Icon'

const EMPTY: PetInput = {
  name: '',
  species: 'DOG',
  bio: '',
  birthYear: null,
  birthMonth: null,
  birthDay: null,
  birthdayPublic: true,
  memorial: false,
}

const toNumber = (v: string) => (v === '' ? null : Number(v))

/** うちの子の登録・編集。URL に id があれば編集、なければ新規登録。 */
export function PetEditPage() {
  const { id } = useParams()
  const petId = id ? Number(id) : null
  const navigate = useNavigate()
  const [pet, setPet] = useState<Pet | null>(null)
  const [input, setInput] = useState<PetInput>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!petId) return
    api.getPet(petId).then((p) => {
      setPet(p)
      setInput({
        name: p.name,
        species: p.species,
        bio: p.bio ?? '',
        birthYear: p.birthday?.year ?? null,
        birthMonth: p.birthday?.month ?? null,
        birthDay: p.birthday?.day ?? null,
        birthdayPublic: p.birthdayPublic,
        memorial: p.memorial,
      })
    })
  }, [petId])

  const set = <K extends keyof PetInput>(key: K, value: PetInput[K]) => setInput((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const saved = petId ? await api.updatePet(petId, input) : await api.createPet(input)
      navigate(`/pets/${saved.id}`)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '保存に失敗しました')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAvatar = async (file: File | undefined) => {
    if (!file || !petId) return
    try {
      setPet(await api.updateAvatar(petId, file))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '画像の保存に失敗しました')
    }
  }

  if (petId && !pet) return <p className="center muted">読み込み中…</p>
  if (pet && !pet.mine) return <p className="center error">このペットは編集できません</p>

  return (
    <div className="feed">
      <h1>{petId ? `${pet!.name}のプロフィールを編集` : 'うちの子を登録'}</h1>
      {pet && (
        <div className="card avatar-edit">
          <PetAvatar pet={pet} size={80} />
          <label className="file-label">
            <Icon name="camera" />
            プロフィール画像を変更
            <input
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              onChange={(e) => handleAvatar(e.target.files?.[0])}
              hidden
            />
          </label>
        </div>
      )}
      <form className="card form" onSubmit={handleSubmit}>
        <label>
          名前
          <input value={input.name} onChange={(e) => set('name', e.target.value)} required maxLength={50} />
        </label>
        <label>
          種類
          <select value={input.species} onChange={(e) => set('species', e.target.value as Species)}>
            {(Object.keys(SPECIES_LABEL) as Species[]).map((s) => (
              <option key={s} value={s}>
                {SPECIES_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          自己紹介
          <textarea value={input.bio} onChange={(e) => set('bio', e.target.value)} maxLength={500} rows={3} />
        </label>

        <fieldset>
          <legend>誕生日</legend>
          <div className="birthday-inputs">
            <input
              type="number"
              placeholder="年（不明なら空欄）"
              min={1900}
              max={9999}
              value={input.birthYear ?? ''}
              onChange={(e) => set('birthYear', toNumber(e.target.value))}
              aria-label="誕生年"
            />
            <span>年</span>
            <input
              type="number"
              min={1}
              max={12}
              value={input.birthMonth ?? ''}
              onChange={(e) => set('birthMonth', toNumber(e.target.value))}
              aria-label="誕生月"
            />
            <span>月</span>
            <input
              type="number"
              min={1}
              max={31}
              value={input.birthDay ?? ''}
              onChange={(e) => set('birthDay', toNumber(e.target.value))}
              aria-label="誕生日（日）"
            />
            <span>日</span>
          </div>
          <p className="muted small">わからない場合は空欄のままにしてください。年だけ不明でも登録できます。</p>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={input.birthdayPublic}
              onChange={(e) => set('birthdayPublic', e.target.checked)}
            />
            誕生日をほかの人に公開する
          </label>
        </fieldset>

        <label className="checkbox">
          <input type="checkbox" checked={input.memorial} onChange={(e) => set('memorial', e.target.checked)} />
          メモリアルアカウントにする（虹の橋を渡った子）
        </label>

        {error && <p className="error">{error}</p>}
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? '保存中…' : petId ? '保存する' : '登録する'}
        </button>
      </form>
    </div>
  )
}
