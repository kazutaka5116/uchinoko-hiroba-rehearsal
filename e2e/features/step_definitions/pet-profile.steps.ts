import { Given, Then } from '@cucumber/cucumber'
import { expect, request } from '@playwright/test'
import { step } from '../support/step'
import { ACCOUNTS, BASE_URL, PASSWORD, type HirobaWorld } from '../support/world'

interface PetInput {
  name: string
  species: string
  bio: string | null
  birthYear: number | null
  birthMonth: number | null
  birthDay: number | null
  birthdayPublic: boolean
  memorial: boolean
}

/**
 * 飼い主として、画面とは別の接続でペットの情報を書き換える。
 * 今の値を読み、change で変えたい項目だけを上書きして保存する。
 */
async function updatePetAsOwner(owner: string, petName: string, change: Partial<PetInput>) {
  const api = await request.newContext({ baseURL: BASE_URL })
  try {
    const login = await api.post('/api/auth/login', { data: { email: ACCOUNTS[owner], password: PASSWORD } })
    if (!login.ok()) throw new Error(`ログインできませんでした：${owner}（${login.status()}）`)

    const mine = (await (await api.get('/api/me/pets')).json()) as {
      id: number
      name: string
      species: string
      bio: string | null
      birthday: { year: number | null; month: number; day: number } | null
      birthdayPublic: boolean
      memorial: boolean
    }[]
    const pet = mine.find((p) => p.name === petName)
    if (!pet) throw new Error(`${owner} のペットに ${petName} がいません`)

    const input: PetInput = {
      name: pet.name,
      species: pet.species,
      bio: pet.bio,
      birthYear: pet.birthday?.year ?? null,
      birthMonth: pet.birthday?.month ?? null,
      birthDay: pet.birthday?.day ?? null,
      birthdayPublic: pet.birthdayPublic,
      memorial: pet.memorial,
      ...change,
    }
    const res = await api.put(`/api/pets/${pet.id}`, { data: input })
    if (!res.ok()) throw new Error(`${petName} を更新できませんでした（${res.status()}）${await res.text()}`)
  } finally {
    await api.dispose()
  }
}

Given('{string} が {string} の誕生日を非公開にしている', async function (owner: string, pet: string) {
  await updatePetAsOwner(owner, pet, { birthdayPublic: false })
})

Given(
  '{string} が {string} の誕生日を年なしの {int} 月 {int} 日にしている',
  async function (owner: string, pet: string, month: number, day: number) {
    await updatePetAsOwner(owner, pet, { birthYear: null, birthMonth: month, birthDay: day })
  },
)

Given('{string} が {string} の誕生日を消している', async function (owner: string, pet: string) {
  await updatePetAsOwner(owner, pet, { birthYear: null, birthMonth: null, birthDay: null })
})

Given('{string} が {string} をメモリアルアカウントにしている', async function (owner: string, pet: string) {
  await updatePetAsOwner(owner, pet, { memorial: true })
})

step(['{string} のプロフィールを開く'], async function (name: string) {
  await this.open(`/pets/${await this.petId(name)}`)
  await expect(this.page.getByText('読み込み中…')).toHaveCount(0)
})

Then('誕生日は {string} と表示されている', async function (this: HirobaWorld, text: string) {
  await expect(this.page.locator('p').filter({ hasText: /^誕生日：/ })).toHaveText(`誕生日：${text}`)
})
