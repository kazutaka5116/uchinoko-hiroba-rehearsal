// ESLint の設定。ルールは推奨セットだけで始める。整形は Prettier に任せる（eslint-config-prettier で整形系のルールを切る）
import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist/'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { globals: globals.browser },
    // react-hooks は昔からの 2 ルールだけ使う（推奨セットの React Compiler 向けルールは、今のコードで違反が出るので入れない）
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
  prettier,
)
