# うちの子ひろば

飼い主が自分のペットのアカウントを作り、写真を投稿し合うペットSNSです。

## できること

- ユーザー登録・ログイン（メールアドレスとパスワード）
- ペットの登録・プロフィール編集（名前、種類、自己紹介、プロフィール画像、誕生日、メモリアルアカウント）
- ペットとして写真を投稿する
- ペットをフォローする
- タイムライン（フォローしているペットと自分のペットの投稿を新しい順に表示）
- いいね・コメント

## 構成

| | 技術 |
| --- | --- |
| バックエンド | Java 21 / Spring Boot 3.5 / Spring Security / Spring Data JPA / Flyway |
| フロントエンド | React 19 / TypeScript / Vite / React Router |
| DB | PostgreSQL 16（Podman と compose。Docker でも動く） |

```
uchinoko-hiroba/
├── docker-compose.yml   # PostgreSQL（podman compose で起動する）
├── backend/             # Spring Boot（REST API、ポート 8080）
│   └── src/main/java/jp/uchinoko/hiroba/
│       ├── auth/        # 登録・ログイン・セキュリティ設定
│       ├── user/        # 飼い主
│       ├── pet/         # ペット
│       ├── follow/      # フォロー
│       ├── post/        # 投稿・いいね・コメント・タイムライン
│       ├── image/       # 画像の保存と配信
│       ├── seed/        # サンプルデータ
│       └── common/      # エラー処理など
└── frontend/            # React（開発サーバー、ポート 5173）
    └── src/
        ├── pages/       # 画面
        ├── components/  # 部品
        ├── api.ts       # API クライアント
        └── types.ts     # API の型
```

ブラウザは `http://localhost:5173` にアクセスします。`/api` へのリクエストは Vite の開発サーバーがバックエンドへ転送します。

## 必要なもの

- Java 21
- Node.js 20.19 以上（22 以上を推奨）
- Podman と docker-compose（`brew install podman docker-compose`。初回だけ `podman machine init`）。Linux では Docker を使う（`CONTAINER_ENGINE=podman` で Podman にもできる）

## 起動方法

Podman のマシンを起動しておき（`podman machine start`）、次のコマンドを実行します。

```bash
./dev.sh
```

DB の起動（準備完了まで待つ）、`npm install`（初回のみ）、バックエンドとフロントエンドの起動をまとめて行います。ログには `[backend]` `[frontend]` が付きます。Ctrl+C でバックエンドとフロントエンドが止まります（DB は動いたままです。止めるときは `podman compose down`）。

http://localhost:5173 を開きます。

### 個別に起動する場合

ターミナルを3つ使います。

```bash
# 1. DB を起動する
podman compose up -d

# 2. バックエンドを起動する
cd backend
./mvnw spring-boot:run

# 3. フロントエンドを起動する
cd frontend
npm install
npm run dev
```

### サンプルアカウント

初回起動時、DB が空ならサンプルデータが入ります。パスワードはすべて `password123` です。

| メールアドレス | 飼い主 | ペット |
| --- | --- | --- |
| hana@example.com | はな | ポチ（犬）、ミケ（猫） |
| taro@example.com | たろう | ココ（犬） |
| yuki@example.com | ゆき | レオ（猫）、ぴょん（うさぎ） |

### データを初期状態に戻す

```bash
podman compose down -v      # DB のデータを消す
rm -rf backend/uploads      # アップロードした画像を消す
podman compose up -d        # 次にバックエンドを起動すると、サンプルデータが入り直す
```

## 型チェック

```bash
cd frontend
npm run typecheck
```

## 補足

- 認証はセッション Cookie（`SameSite=Lax`）方式です。構成を簡単にするため、CSRF トークンは使っていません
- アップロードした画像は `backend/uploads/` に保存します（JPEG、PNG、GIF、WebP、5MB まで）
