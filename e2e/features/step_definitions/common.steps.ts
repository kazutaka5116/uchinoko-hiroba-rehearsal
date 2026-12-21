import { Given, Then, When } from '@cucumber/cucumber'
import { expect } from '@playwright/test'
import { step } from '../support/step'
import { ACCOUNTS, BASE_URL, type HirobaWorld } from '../support/world'

When('{string} を開く', async function (this: HirobaWorld, path: string) {
  await this.open(path)
})

Given('{string} としてログインしている', async function (this: HirobaWorld, name: string) {
  await this.loginByApi(ACCOUNTS[name])
})

When('{string} としてログインし直す', async function (this: HirobaWorld, name: string) {
  await this.context.clearCookies()
  await this.loginByApi(ACCOUNTS[name])
})

Given('新しい飼い主 {string} としてログインしている', async function (this: HirobaWorld, name: string) {
  await this.registerByApi(name, `new-owner-${Date.now()}@example.com`)
})

step(['タイムラインを開く', 'タイムラインを開いている'], async function () {
  await this.open('/')
  await expect(this.page.getByText('読み込み中…')).toHaveCount(0)
})

step(['さがす画面を開く', 'さがす画面を開いている'], async function () {
  await this.open('/explore')
  await expect(this.page.getByText('読み込み中…')).toHaveCount(0)
})

step(['うちの子画面を開く'], async function () {
  await this.open('/me/pets')
})

When('{string} ボタンを押す', async function (this: HirobaWorld, name: string) {
  await this.page.getByRole('button', { name, exact: true }).click()
})

Then('{string} と表示されている', async function (this: HirobaWorld, text: string) {
  await expect(this.page.getByText(text).first()).toBeVisible()
})

Then('見出し {string} が表示されている', async function (this: HirobaWorld, name: string) {
  await expect(this.page.getByRole('heading', { name, exact: true })).toBeVisible()
})

Then('ヘッダーに {string} と表示されている', async function (this: HirobaWorld, text: string) {
  await expect(this.page.locator('header')).toContainText(text)
})

Then('{string} ボタンが表示されている', async function (this: HirobaWorld, name: string) {
  await expect(this.page.getByRole('button', { name, exact: true })).toBeVisible()
})

Then('{string} ボタンは表示されていない', async function (this: HirobaWorld, name: string) {
  await expect(this.page.getByRole('button', { name, exact: true })).toHaveCount(0)
})

Then('{string} ボタンは押せない', async function (this: HirobaWorld, name: string) {
  await expect(this.page.getByRole('button', { name, exact: true })).toBeDisabled()
})

Then('{string} リンクが表示されている', async function (this: HirobaWorld, name: string) {
  await expect(this.page.getByRole('link', { name, exact: true })).toBeVisible()
})

Then('{string} リンクは表示されていない', async function (this: HirobaWorld, name: string) {
  await expect(this.page.getByRole('link', { name, exact: true })).toHaveCount(0)
})

Then('タイムラインが表示されている', async function (this: HirobaWorld) {
  await expect(this.page).toHaveURL(`${BASE_URL}/`)
  await expect(this.page.getByRole('link', { name: 'タイムライン', exact: true })).toHaveClass(/active/)
})
