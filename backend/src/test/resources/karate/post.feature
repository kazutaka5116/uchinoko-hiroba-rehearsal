@post
Feature: 投稿 API（投稿・取得・削除・ペットの投稿一覧・タイムライン）

  Background:
    * url baseUrl
    * def register = read('classpath:karate/common/register.feature')
    * def createPet = read('classpath:karate/common/create-pet.feature')
    * def createPost = read('classpath:karate/common/create-post.feature')
    * def png = { read: 'classpath:karate/data/pixel.png', filename: 'a.png', contentType: 'image/png' }
    * def springError = { timestamp: '#string', status: '#number', error: '#string', path: '#string' }
    * def hana = call register { displayName: 'はな' }
    * def taro = call register { displayName: 'たろう' }
    * def pochi = call createPet { sessionId: '#(hana.sessionId)', petName: 'ポチ' }

  # ---------------------------------------------------------------- 投稿

  Scenario: 自分のペットとして投稿でき、ひとことは前後の空白を取り除いて保存される
    Given path '/api/posts'
    And cookie JSESSIONID = hana.sessionId
    And multipart field petId = pochi.petId
    And multipart field caption = '  今日もボールあそび！  '
    And multipart file image = png
    When method post
    Then status 201
    And match response ==
      """
      {
        id: '#number',
        pet: { id: '#(pochi.petId)', name: 'ポチ', species: 'DOG', avatarUrl: null, memorial: false },
        caption: '今日もボールあそび！',
        imageUrl: '#regex /api/images/[0-9a-f-]{36}\\.png',
        createdAt: '#string',
        likeCount: 0,
        likedByMe: false,
        commentCount: 0,
        mine: true
      }
      """
    * def createdAt = java.time.Instant.parse(response.createdAt)
    And assert Math.abs(java.time.Duration.between(createdAt, java.time.Instant.now()).toSeconds()) < 60

    Given path '/api/pets', pochi.petId
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response.postCount == 1

  Scenario Outline: ひとことが<case>だと、null として保存される
    * def post = call createPost { sessionId: '#(hana.sessionId)', petId: '#(pochi.petId)', postCaption: <caption> }
    And match post.post.caption == null

    Examples:
      | case       | caption |
      | 空白だけ   | '   '   |
      | 省略       | null    |

  Scenario: ひとことが 1000 文字を超えると 400 になる
    Given path '/api/posts'
    And cookie JSESSIONID = hana.sessionId
    And multipart field petId = pochi.petId
    And multipart field caption = 'あ'.repeat(1001)
    And multipart file image = png
    When method post
    Then status 400
    And match response == { message: 'ひとことは1000文字までです', errors: {} }

  # docs/open-questions.md の 7：文字数は trim する前の値でチェックする
  Scenario: ひとことは、前後の空白を取り除けば 1000 文字でも、空白込みで 1000 文字を超えると 400 になる
    Given path '/api/posts'
    And cookie JSESSIONID = hana.sessionId
    And multipart field petId = pochi.petId
    And multipart field caption = ' ' + 'あ'.repeat(1000)
    And multipart file image = png
    When method post
    Then status 400
    And match response == { message: 'ひとことは1000文字までです', errors: {} }

  Scenario: 画像を付けずに投稿すると 400 になる
    Given path '/api/posts'
    And cookie JSESSIONID = hana.sessionId
    And multipart field petId = pochi.petId
    When method post
    Then status 400
    And match response == { message: '画像を選んでください', errors: {} }

  Scenario: 画像でない形式のファイルを付けて投稿すると 400 になる
    Given path '/api/posts'
    And cookie JSESSIONID = hana.sessionId
    And multipart field petId = pochi.petId
    And multipart file image = { value: 'GIF', filename: 'a.bin', contentType: 'application/octet-stream' }
    When method post
    Then status 400
    And match response == { message: 'JPEG・PNG・GIF・WebP の画像を選んでください', errors: {} }

  Scenario: 他人のペットとして投稿しようとすると 403 になる
    Given path '/api/posts'
    And cookie JSESSIONID = taro.sessionId
    And multipart field petId = pochi.petId
    And multipart file image = png
    When method post
    Then status 403
    And match response == { message: 'この操作はできません', errors: {} }

  Scenario: 存在しないペットとして投稿しようとすると 404 になる
    Given path '/api/posts'
    And cookie JSESSIONID = hana.sessionId
    And multipart field petId = 999999999
    And multipart file image = png
    When method post
    Then status 404
    And match response == { message: 'ペットが見つかりません', errors: {} }

  Scenario: petId を付けずに投稿すると、Spring 標準のエラーで 400 になる
    Given path '/api/posts'
    And cookie JSESSIONID = hana.sessionId
    And multipart file image = png
    When method post
    Then status 400
    And match response == springError
    And match response.error == 'Bad Request'

  # 送信中に接続が切られるため、Karate の method post ではなく upload-too-large.js で送る（理由はそのファイルに書いた）
  Scenario: 5MB を超える画像で投稿すると 413 になる
    * def uploadTooLarge = read('classpath:karate/common/upload-too-large.js')
    * def res = uploadTooLarge('/api/posts', hana.sessionId, { petId: pochi.petId })
    And match res.status == 413
    And match res.body == { message: '画像のサイズは5MBまでです', errors: {} }

  # ---------------------------------------------------------------- 取得・削除

  Scenario: 他人の投稿を取得すると、mine は false で返る
    * def post = call createPost { sessionId: '#(hana.sessionId)', petId: '#(pochi.petId)', postCaption: 'おさんぽ' }
    Given path '/api/posts', post.postId
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response == karate.merge(post.post, { mine: false })

  Scenario: 存在しない投稿を取得すると 404 になる
    Given path '/api/posts', 999999999
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 404
    And match response == { message: '投稿が見つかりません', errors: {} }

  Scenario: 他人の投稿は削除できず 403 になる
    * def post = call createPost { sessionId: '#(hana.sessionId)', petId: '#(pochi.petId)' }
    Given path '/api/posts', post.postId
    And cookie JSESSIONID = taro.sessionId
    When method delete
    Then status 403
    And match response == { message: 'この操作はできません', errors: {} }

  Scenario: 飼い主は投稿を削除でき、削除した投稿をもう一度削除すると 404 になる
    * def post = call createPost { sessionId: '#(hana.sessionId)', petId: '#(pochi.petId)' }
    Given path '/api/posts', post.postId
    And cookie JSESSIONID = hana.sessionId
    When method delete
    Then status 204

    Given path '/api/posts', post.postId
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 404

    Given path '/api/posts', post.postId
    And cookie JSESSIONID = hana.sessionId
    When method delete
    Then status 404
    And match response == { message: '投稿が見つかりません', errors: {} }

  # ---------------------------------------------------------------- ペットの投稿一覧

  Scenario: ペットの投稿一覧は新しい順に 1 ページ 20 件ずつ返り、page が負なら 0 として扱う
    * def made = call createPost karate.repeat(21, function(i){ return { sessionId: hana.sessionId, petId: pochi.petId } })
    * def ids = made.map(x => x.postId).reverse()

    Given path '/api/pets', pochi.petId, 'posts'
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response[*].id == ids.slice(0, 20)
    And match each response contains { mine: false }

    Given path '/api/pets', pochi.petId, 'posts'
    And param page = 1
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response[*].id == ids.slice(20)

    Given path '/api/pets', pochi.petId, 'posts'
    And param page = 2
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response == []

    Given path '/api/pets', pochi.petId, 'posts'
    And param page = -1
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response[*].id == ids.slice(0, 20)

  Scenario: 存在しないペットの投稿一覧は 404 になる
    Given path '/api/pets', 999999999, 'posts'
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 404
    And match response == { message: 'ペットが見つかりません', errors: {} }

  # docs/open-questions.md の 2：オフセットが Integer.MAX_VALUE を超えて例外になる
  Scenario: ペットの投稿一覧で page に大きな値を渡すと 500 になる
    Given path '/api/pets', pochi.petId, 'posts'
    And param page = 999999999
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 500

  # ---------------------------------------------------------------- タイムライン

  Scenario: タイムラインには、自分のペットとフォロー中のペットの投稿だけが新しい順に返る
    * def coco = call createPet { sessionId: '#(taro.sessionId)' }
    * def leo = call createPet { sessionId: '#(taro.sessionId)' }
    Given path '/api/pets', coco.petId, 'follow'
    And cookie JSESSIONID = hana.sessionId
    When method put
    Then status 204
    * def p1 = call createPost { sessionId: '#(hana.sessionId)', petId: '#(pochi.petId)' }
    * def p2 = call createPost { sessionId: '#(taro.sessionId)', petId: '#(coco.petId)' }
    * def notFollowed = call createPost { sessionId: '#(taro.sessionId)', petId: '#(leo.petId)' }
    * def p3 = call createPost { sessionId: '#(hana.sessionId)', petId: '#(pochi.petId)' }

    Given path '/api/timeline'
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response[*].id == [#(p3.postId), #(p2.postId), #(p1.postId)]
    And match response[*].mine == [true, false, true]

  Scenario: タイムラインは、page が負なら 0 として扱い、範囲外のページは空になる
    * def p1 = call createPost { sessionId: '#(hana.sessionId)', petId: '#(pochi.petId)' }
    Given path '/api/timeline'
    And param page = -1
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response[*].id == [#(p1.postId)]

    Given path '/api/timeline'
    And param page = 1
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response == []

  Scenario: 自分のペットもフォロー中のペットもいなければ、タイムラインは空になる
    Given path '/api/timeline'
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response == []

  Scenario: タイムラインの page が数値でないと、Spring 標準のエラーで 400 になる
    Given path '/api/timeline'
    And param page = 'abc'
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 400
    And match response == springError
    And match response.error == 'Bad Request'

  # docs/open-questions.md の 2：オフセットが Integer.MAX_VALUE を超えて例外になる
  Scenario: タイムラインで page に大きな値を渡すと 500 になる
    Given path '/api/timeline'
    And param page = 999999999
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 500
