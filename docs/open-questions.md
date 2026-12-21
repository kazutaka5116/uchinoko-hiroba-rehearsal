# 仕様の確認事項（open questions）

`docs/openapi.yaml` を実装と突き合わせたとき（`api-tests/`）に見つかった、**コードの意図と違うと思われる挙動**のメモ。
コードは直していない。仕様書（openapi.yaml）は「いまの実際の挙動」に合わせてあるので、意図と違うものは、コードを直すか、仕様として受け入れるかを決めたい。
いまの挙動は Karate のシナリオ（`backend/src/test/resources/karate/`）にそのまま記録してあり、該当シナリオには「open-questions.md の n」とコメントを付けている。挙動を変えたら、そのシナリオも直す。

確認環境：バックエンドを空の DB（サンプルデータ投入直後）で起動し、ポート 18082 で確認（2026-12-21）。

## 優先度：高

### 1. `GET /api/auth/logout` でもログアウトできる

- 挙動：`GET /api/auth/logout` が 204 を返し、セッションが破棄される（その後 `GET /api/auth/me` は 401）。
- 原因：CSRF を無効にしているため、Spring Security の `LogoutFilter` が POST 以外（GET・PUT・DELETE）でも反応する（`SecurityConfig` の `logoutUrl`）。
- 気になる点：仕様書・フロントは `POST` だけを想定している。Cookie は `SameSite=Lax` なので、他サイトからのリンク（トップレベルの GET）でもログアウトさせられる。
- 案：意図どおり POST だけにするなら `logoutRequestMatcher` で POST に限定する。仕様書には POST だけを載せている。

### 2. `page` に大きな値を渡すと 500

- 挙動：`GET /api/timeline?page=999999999` が 500（Spring 標準のエラー JSON）。`GET /api/pets/{petId}/posts` も同じ作り。
- 原因：`PageRequest.of(page, 20)` のオフセットが `Integer.MAX_VALUE` を超え、`InvalidDataAccessApiUsageException: Page offset exceeds Integer.MAX_VALUE` になる。
- 案：上限を設けて 400 にする、または空配列を返す。仕様書には 500 を載せていない（意図した挙動ではないと判断）。

### 3. 画像の形式を、クライアントが送る Content-Type だけで判定している

- 挙動：中身が HTML のファイルを `Content-Type: image/png` として送ると、そのまま `.png` として保存・配信される（201）。
- 補足：配信時は `X-Content-Type-Options: nosniff` が付き `image/png` として返るので、ブラウザで HTML として実行される危険は小さい。
- 案：ファイル先頭のマジックナンバーで形式を確かめるか。ワークショップの題材として割り切るなら、このままでよいか。

## 優先度：中

### 4. ユーザー登録で `email` の前後の空白を取り除く処理が効いていない

- 挙動：`" hana2@example.com "` のように前後に空白があると、`@Email` の入力チェックで 400 になる。
- コード：`AuthController#register` は `req.email().trim()` で保存しようとしている（＝空白を許す意図に見える）が、チェックで先に弾かれるので到達しない。重複チェック（`existsByEmailIgnoreCase(req.email())`）は trim 前の値で行っている。
- 案：空白を許すなら、チェック前に trim する。許さないなら `trim()` は不要。仕様書は「前後に空白があると 400」と書いた。

### 5. `birthdayPublic` の既定値が API と DB で違う

- 挙動：`POST /api/pets`・`PUT /api/pets/{id}` で `birthdayPublic` を省略すると `false`（record の `boolean` の既定値）。
- 一方、DB（`birthday_public DEFAULT TRUE`）とエンティティ（`birthdayPublic = true`）の既定値は `true`、サンプルデータも `true`。
- 案：どちらを既定にしたいか。仕様書は実際の挙動（省略時 `false`）を書いている。

### 6. 差し替えた・削除した画像のファイルが残り続ける

- `POST /api/pets/{id}/avatar` で差し替えても、古い画像ファイルは `app.upload-dir` から消えない。
- `DELETE /api/posts/{id}` で投稿を消しても、投稿画像のファイルは残る（削除した投稿の画像 URL も、ログインなしで取得できるまま）。
- 案：消すのか、割り切るのか。

## 優先度：低

### 7. 文字数のチェックを、前後の空白を取り除く前の値で行っている

- `name`（50 文字）・`displayName`（50 文字）・`caption`（1000 文字）は、trim 前の長さでチェックし、trim 後の値を保存する。前後の空白込みで上限を超えると、保存される文字数は上限以下でもエラーになる。

### 8. フォロー中のペット一覧の並び順が決まっていない

- `GET /api/me/following` は `findAllById` の結果をそのまま返すので、並び順が保証されない（仕様書にも「保証しない」と書いた）。画面での並びが毎回変わる可能性がある。フォローした順などにしたいか。

### 9. いいね・フォローの「取り消し」だけ、対象が無くても 204

- `PUT /api/posts/{id}/like`・`PUT /api/pets/{petId}/follow` は、対象が無ければ 404。
- `DELETE` の側は、投稿・ペットが存在しなくても 204。冪等にする意図と思われるので仕様書にはそのまま載せたが、意図どおりか確認したい。
