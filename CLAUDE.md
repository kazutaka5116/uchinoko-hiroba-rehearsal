# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 概要

「うちの子ひろば」は、飼い主がペットのアカウントを作って写真を投稿し合うペット SNS。AI 駆動開発ワークショップの題材で、コミットメッセージにある H-1〜H-4 はワークショップの段階を指す。コード中のコメント・エラーメッセージ・UI 文言はすべて日本語で書く。

画面に関わる変更は `cd e2e && npm test` を通す（E2E は Hook で実行されない）。

CI は `.github/workflows/ci.yml`。手元と同じ `./check.sh` と E2E を回し、main に入ると AWS にデプロイする。

- バックエンド：Java 21 / Spring Boot 3.5 / Spring Security / Spring Data JPA / Flyway（`backend/`、ポート 8080）
- フロントエンド：React 19 / TypeScript / Vite / React Router 7（`frontend/`、ポート 5173）
- DB：PostgreSQL 16（`docker-compose.yml`。macOS は Podman、Linux/CI は Docker）

## コマンド

```bash
./dev.sh                         # DB 起動（healthy まで待つ）→ 初回 npm install → backend と frontend を同時起動。Ctrl+C で backend/frontend だけ止まる
podman compose up -d             # DB だけ起動（止める：podman compose down、データごと消す：down -v）

cd backend && ./mvnw spring-boot:run   # バックエンドだけ起動
cd backend && ./mvnw package           # ビルド

cd frontend && npm run dev        # フロントエンドだけ起動
cd frontend && npm run typecheck  # 型チェック（tsc --noEmit）
cd frontend && npm run build      # 型チェック + 本番ビルド

cd backend && ./mvnw test         # API テスト（Karate。DB は Testcontainers の PostgreSQL）
cd e2e && npm test                # E2E テスト（Cucumber + Playwright。専用の DB・バックエンド・フロントを別ポートで起動）

./check.sh                        # コミット前の確認をまとめて実行（整形・検査・型チェック・仕様書の確認・API テスト。E2E は含めない）
cd backend && ./mvnw spotless:apply    # Java の整形（palantir-java-format）。検査は ./mvnw checkstyle:check（ルールは config/checkstyle.xml）
cd frontend && npm run format     # Prettier で整形（e2e も同じ）。検査は npm run lint（ESLint）
```

- コンテナエンジンの選択は `scripts/container.sh`（`CONTAINER_ENGINE=podman|docker` で明示できる）。Podman はマシンの起動（`podman machine start`）が必要
- 単体テストの環境は、まだ無い
- Formatter・Linter のルールは最小限で始めている。ルールを足すときは、今のコードで大量の違反が出ないか確かめてから
- データの初期化：`podman compose down -v && rm -rf backend/uploads` の後にバックエンドを起動すると、サンプルデータが入り直す。サンプルアカウントは `hana@example.com` / `taro@example.com` / `yuki@example.com`（パスワードはすべて `password123`）

## アーキテクチャ

### 全体の流れ

ブラウザは `http://localhost:5173` だけにアクセスし、`/api` は Vite の開発サーバーがバックエンドへプロキシする（転送先は環境変数 `API_URL` で変更可、`frontend/vite.config.ts`）。そのため、フロントとバックは同一オリジンとして動き、CORS 設定は無い。

### API 仕様書

API 仕様書は `docs/openapi.yaml`。正はコードで、仕様書はコードから作った読むための資料。API を変えたら、コードから作り直す。

### テスト

テストを書く・直す前に `docs/test-strategy.md` を読む。要点は次のとおり。

- API 層（Karate）を一番厚くする。E2E は主な流れだけに絞る
- 迷ったら、確かめられる中で一番下の層に書く
- DB と Spring Security は偽物にしない。偽物にしてよいのは時刻（`Clock`）とアップロード先くらい
- 不安定なテストは `@flaky` で隔離して直す

### 認証（`backend/.../auth/`）

- セッション Cookie 方式（`SameSite=Lax`、HttpOnly）。CSRF はワークショップ用の簡略化として無効化している
- `SecurityConfig`：`POST /api/auth/register|login` と `GET /api/images/**` 以外の `/api/**` はすべて要認証。未認証は 401 を返す（リダイレクトしない）。ログアウトは `POST /api/auth/logout` で 204
- ログインはフォームログインを使わず、`AuthController` で `AuthenticationManager` を呼び、`SecurityContextRepository` にセッション保存している。登録後はそのままログイン状態になる
- コントローラーでは `@AuthenticationPrincipal AuthUser` でログイン中のユーザーを受け取る

### バックエンドの構成

機能ごとのパッケージ（`user` / `pet` / `follow` / `post` / `image` / `seed` / `common`）に、Entity・Repository・Service・Controller・DTO（`*Dtos.java` に record でまとめる）を置く。

- エラー：Service は `common/Errors`（`notFound` / `forbidden` / `badRequest`）で `ResponseStatusException` を投げる。`ApiExceptionHandler` が `{"message": "...", "errors": {field: msg}}` の形に変換する。`message` は画面にそのまま出す日本語
- 権限チェック：ペットの持ち主かどうかは `Pet#isOwnedBy(userId)` / `PetService#findOwned` で Service 層で判定する
- 一覧の件数集計：いいね数・コメント数などは N+1 を避けるため、`group by` の結果を `common/Counts.toMap` で Map にしてまとめて付与する（`PostService#toResponses` 参照）
- ページング：1 ページ 20 件（`PostService.PAGE_SIZE`）。フロントの `api.ts` の `PAGE_SIZE` と揃える
- DB スキーマは Flyway（`src/main/resources/db/migration/`）で管理し、Hibernate は `ddl-auto: validate`。スキーマ変更は新しい `V{n}__*.sql` を追加する（既存のマイグレーションは書き換えない）。`open-in-view: false` なので、遅延ロードは Service のトランザクション内で済ませる
- 画像（`ImageStorage`）：アップロードは `app.upload-dir`（`backend/uploads/`）に UUID のファイル名で保存し、DB にはキーだけを持つ。`seed-` で始まるキーはクラスパスの `seed-images/` から読む。URL は `ImageStorage.url(key)` → `/api/images/{key}`。JPEG/PNG/GIF/WebP、5MB まで
- サンプルデータ：`seed/DataSeeder` が起動時、DB が空なら投入する（`app.seed.enabled`）

### フロントエンドの構成

- `api.ts`：すべての API 呼び出しを `api` オブジェクトに集約。エラー時は `ApiError`（`status`、`message`、フィールド別の `errors`）を投げる。画像付きのリクエストは `FormData` で送る
- `types.ts`：API のレスポンス型。バックエンドの DTO を変えたらここも合わせる
- `auth.tsx`：ログイン状態のコンテキスト
- `pages/` が画面、`components/` が部品。スタイルは `styles.css` に一元化、アイコンは `@mdi/js`
