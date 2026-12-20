import { Given } from '@cucumber/cucumber'
import type { HirobaWorld } from './world'

/**
 * 同じ処理に複数の言い回しを割り当てる。
 * 例：「タイムラインを開く」（もし）と「タイムラインを開いている」（前提）
 * Cucumber では 前提／もし／ならば の区別は読みやすさのためだけなので、Given でまとめて登録する。
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function step<A extends any[]>(patterns: string[], fn: (this: HirobaWorld, ...args: A) => Promise<void>) {
  for (const pattern of patterns) {
    Given(pattern, fn)
  }
}

export const fixture = (name: string) => new URL(`../../fixtures/${name}`, import.meta.url).pathname
