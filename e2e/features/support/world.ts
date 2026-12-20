import { setWorldConstructor, World, type IWorldOptions } from '@cucumber/cucumber'
import type { BrowserContext, Locator, Page } from '@playwright/test'

export const BASE_URL = process.env.BASE_URL ?? 'http://localhost:15173'

/** サンプルデータのアカウント（パスワードはすべて password123） */
export const ACCOUNTS: Record<string, string> = {
  はな: 'hana@example.com',
  たろう: 'taro@example.com',
  ゆき: 'yuki@example.com',
}
export const PASSWORD = 'password123'

interface PetSummary {
  id: number
  name: string
}

/** シナリオごとに作られる。ブラウザのコンテキスト（Cookie など）もシナリオごとに分かれる */
export class HirobaWorld extends World {
  context!: BrowserContext
  page!: Page

  constructor(options: IWorldOptions) {
    super(options)
  }

  async open(path: string) {
    await this.page.goto(BASE_URL + path)
  }

  /** 画面を通さず API でログインする（Cookie はブラウザと共有される） */
  async loginByApi(email: string, password = PASSWORD) {
    const res = await this.context.request.post(`${BASE_URL}/api/auth/login`, { data: { email, password } })
    if (!res.ok()) throw new Error(`ログインできませんでした：${email}（${res.status()}）${await res.text()}`)
  }

  async registerByApi(displayName: string, email: string, password = PASSWORD) {
    const res = await this.context.request.post(`${BASE_URL}/api/auth/register`, {
      data: { displayName, email, password },
    })
    if (!res.ok()) throw new Error(`登録できませんでした：${email}（${res.status()}）`)
  }

  /** ペットの名前から id を調べる（ログインしている必要がある） */
  async petId(name: string): Promise<number> {
    const res = await this.context.request.get(`${BASE_URL}/api/pets?q=${encodeURIComponent(name)}`)
    const pets = (await res.json()) as PetSummary[]
    const pet = pets.find((p) => p.name === name)
    if (!pet) throw new Error(`ペットが見つかりません：${name}`)
    return pet.id
  }

  /** ひとことから投稿の id を調べる（すべてのペットの投稿から探す） */
  async postId(caption: string): Promise<number> {
    const pets = (await (await this.context.request.get(`${BASE_URL}/api/pets?q=`)).json()) as PetSummary[]
    for (const pet of pets) {
      for (let page = 0; ; page++) {
        const res = await this.context.request.get(`${BASE_URL}/api/pets/${pet.id}/posts?page=${page}`)
        const posts = (await res.json()) as { id: number; caption: string | null }[]
        const post = posts.find((p) => p.caption === caption)
        if (post) return post.id
        if (posts.length === 0) break
      }
    }
    throw new Error(`投稿が見つかりません：${caption}`)
  }

  /** ひとことで投稿カードを探す */
  postCard(caption: string): Locator {
    return this.page.locator('article.post-card').filter({
      has: this.page.locator('.caption', { hasText: caption }),
    })
  }

  /** ラベルの文字で入力欄を探す */
  field(label: string): Locator {
    return this.page.getByLabel(label, { exact: true })
  }
}

setWorldConstructor(HirobaWorld)
