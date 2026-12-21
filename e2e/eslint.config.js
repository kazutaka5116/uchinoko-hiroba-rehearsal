// ESLint の設定。ルールは推奨セットだけで始める。整形は Prettier に任せる（eslint-config-prettier で整形系のルールを切る）
import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['reports/'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { globals: globals.node },
  },
  prettier,
)
