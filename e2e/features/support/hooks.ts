import { After, AfterAll, Before, BeforeAll, setDefaultTimeout, Status } from '@cucumber/cucumber'
import { chromium, type Browser } from '@playwright/test'
import { closeDb, connectDb, resetDb } from './db'
import type { HirobaWorld } from './world'

/**
 * ゆっくりモード：SLOWMO=ミリ秒 を指定すると、クリックや入力などの操作を1つずつ、その時間だけ遅らせる。
 * ゆっくり実行するのは画面を見るためなので、ブラウザも表示する（表示しない場合は HEADED=0）。
 * 例：SLOWMO=500 npm run test:auth
 */
const slowMo = Number(process.env.SLOWMO ?? 0)
const wantsHeaded = process.env.HEADED === '1' || (slowMo > 0 && process.env.HEADED !== '0')
// DevContainer など画面がない Linux では、ブラウザを表示できないので表示せずに実行する
const hasDisplay = process.platform !== 'linux' || Boolean(process.env.DISPLAY || process.env.WAYLAND_DISPLAY)
const headed = wantsHeaded && hasDisplay
if (wantsHeaded && !hasDisplay) {
  console.warn('画面がない環境なので、ブラウザを表示せずに実行します')
}

// 遅らせた分だけタイムアウトも延ばす（1ステップで何十回も操作することがあるので、余裕を持たせる）
setDefaultTimeout(30_000 + slowMo * 100)

let browser: Browser

BeforeAll(async () => {
  connectDb()
  // E2E_BROWSER_CHANNEL で使うブラウザを変えられる（既定はインストール済みの Google Chrome）
  const channel = process.env.E2E_BROWSER_CHANNEL ?? 'chrome'
  browser = await chromium.launch({
    channel: channel === 'chromium' ? undefined : channel,
    headless: !headed,
    slowMo,
  })
})

Before(async function (this: HirobaWorld) {
  await resetDb()
  this.context = await browser.newContext({ locale: 'ja-JP', timezoneId: 'Asia/Tokyo' })
  this.context.setDefaultTimeout(5_000 + slowMo * 2)
  this.page = await this.context.newPage()
  // 「削除しますか？」などの確認ダイアログは、すべて OK を押す
  this.page.on('dialog', (dialog) => dialog.accept())
})

After(async function (this: HirobaWorld, { result }) {
  if (result?.status === Status.FAILED) {
    this.attach(`失敗したときの URL：${this.page.url()}`)
    this.attach(await this.page.screenshot({ fullPage: true }), 'image/png')
  }
  await this.context.close()
})

AfterAll(async () => {
  await browser?.close()
  await closeDb()
})
