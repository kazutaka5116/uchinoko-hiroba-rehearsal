// Cucumber の設定。ステップ定義は TypeScript で書き、tsx で読み込む
// paths は書かない：書くとコマンドラインで指定した feature と合算されてしまう（省略時は features/ 以下すべて）
export default {
  import: ['features/support/**/*.ts', 'features/step_definitions/**/*.ts'],
  format: ['progress-bar', 'html:reports/cucumber-report.html'],
  formatOptions: { snippetInterface: 'async-await' },
  language: 'ja',
}
