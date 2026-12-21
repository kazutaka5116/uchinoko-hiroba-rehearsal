import { Given, Then, When, type DataTable } from '@cucumber/cucumber'
import { expect, request } from '@playwright/test'
import { BASE_URL, PASSWORD, type HirobaWorld } from '../support/world'

Given('ログイン画面を開いている', async function (this: HirobaWorld) {
  await this.open('/login')
})

Given('新規登録画面を開いている', async function (this: HirobaWorld) {
  await this.open('/register')
})

When(
  'メールアドレス {string} とパスワード {string} でログインする',
  async function (this: HirobaWorld, email: string, password: string) {
    await this.field('メールアドレス').fill(email)
    await this.field('パスワード').fill(password)
    await this.page.getByRole('button', { name: 'ログイン', exact: true }).click()
  },
)

When('次の内容で新規登録する:', async function (this: HirobaWorld, table: DataTable) {
  const input = table.rowsHash()
  await this.field('飼い主のニックネーム').fill(input['ニックネーム'])
  await this.field('メールアドレス').fill(input['メールアドレス'])
  await this.field('パスワード（8文字以上）').fill(input['パスワード'])
  await this.page.getByRole('button', { name: '登録する', exact: true }).click()
})

Then('ログイン画面が表示されている', async function (this: HirobaWorld) {
  await expect(this.page).toHaveURL(`${BASE_URL}/login`)
  await expect(this.page.getByRole('heading', { name: 'ログイン', exact: true })).toBeVisible()
})

Then('新規登録画面が表示されている', async function (this: HirobaWorld) {
  await expect(this.page).toHaveURL(`${BASE_URL}/register`)
  await expect(this.page.getByRole('heading', { name: '新規登録', exact: true })).toBeVisible()
})

Then('{string} でログインできない', async function (this: HirobaWorld, email: string) {
  // 画面とは別の接続で、サンプルのパスワードでログインを試す
  const api = await request.newContext({ baseURL: BASE_URL })
  try {
    const res = await api.post('/api/auth/login', { data: { email, password: PASSWORD } })
    expect(res.status()).toBe(401)
  } finally {
    await api.dispose()
  }
})
