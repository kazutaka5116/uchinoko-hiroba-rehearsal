@pet
Feature: ペット API（登録・更新・取得・検索・プロフィール画像）

  Background:
    * url baseUrl
    * def register = read('classpath:karate/common/register.feature')
    * def createPet = read('classpath:karate/common/create-pet.feature')
    * def png = { read: 'classpath:karate/data/pixel.png', filename: 'a.png', contentType: 'image/png' }
    * def springError = { timestamp: '#string', status: '#number', error: '#string', path: '#string' }
    * def hana = call register { displayName: 'はな' }
    * def taro = call register { displayName: 'たろう' }

  # ---------------------------------------------------------------- 登録

  Scenario: ペットを登録すると、名前と紹介文の前後の空白を取り除いて作られ、自分のペットとして返る
    Given path '/api/pets'
    And cookie JSESSIONID = hana.sessionId
    And request
      """
      {
        name: '  モモ  ',
        species: 'DOG',
        bio: '  ポメラニアンの女の子。  ',
        birthYear: 2021,
        birthMonth: 4,
        birthDay: 3,
        birthdayPublic: true,
        memorial: false
      }
      """
    When method post
    Then status 201
    And match response ==
      """
      {
        id: '#number',
        name: 'モモ',
        species: 'DOG',
        bio: 'ポメラニアンの女の子。',
        avatarUrl: null,
        owner: { id: '#(hana.userId)', displayName: 'はな' },
        birthday: { year: 2021, month: 4, day: 3 },
        birthdayPublic: true,
        memorial: false,
        followerCount: 0,
        postCount: 0,
        followedByMe: false,
        mine: true
      }
      """

  # docs/open-questions.md の 5：birthdayPublic を省略すると false になる（DB とエンティティの既定値は true）
  Scenario: 省略した項目は null か false になり、birthdayPublic も false になる
    Given path '/api/pets'
    And cookie JSESSIONID = hana.sessionId
    And request { name: 'うるう', species: 'OTHER', birthMonth: 2, birthDay: 29 }
    When method post
    Then status 201
    And match response.birthday == { year: null, month: 2, day: 29 }
    And match response.bio == null
    And match response.birthdayPublic == false
    And match response.memorial == false

  Scenario: 紹介文が空白だけなら null として保存される
    Given path '/api/pets'
    And cookie JSESSIONID = hana.sessionId
    And request { name: 'ポチ', species: 'DOG', bio: '   ' }
    When method post
    Then status 201
    And match response.bio == null

  Scenario: 名前が空白だけで種類が無いと 400 になり、フィールドごとのエラーが返る
    Given path '/api/pets'
    And cookie JSESSIONID = hana.sessionId
    And request { name: ' ', species: null }
    When method post
    Then status 400
    And match response == { message: '入力内容を確認してください', errors: { name: '空白は許可されていません', species: 'null は許可されていません' } }

  # docs/open-questions.md の 7：文字数は trim する前の値でチェックする
  Scenario: 名前は、前後の空白を取り除けば 50 文字でも、空白込みで 50 文字を超えると 400 になる
    * def name = ' ' + 'あ'.repeat(50)
    Given path '/api/pets'
    And cookie JSESSIONID = hana.sessionId
    And request { name: '#(name)', species: 'DOG' }
    When method post
    Then status 400
    And match response == { message: '入力内容を確認してください', errors: { name: '0 から 50 の間のサイズにしてください' } }

  Scenario Outline: 誕生日の指定が不正だと 400 になる（<case>）
    Given path '/api/pets'
    And cookie JSESSIONID = hana.sessionId
    And request { name: 'a', species: 'DOG', birthYear: <year>, birthMonth: <month>, birthDay: <day> }
    When method post
    Then status 400
    And match response == { message: '<message>', errors: {} }

    Examples:
      | case               | year | month | day  | message                        |
      | 年だけ             | 2020 | null  | null | 誕生日は月と日を指定してください |
      | 月だけ             | null | 3     | null | 誕生日は月と日を指定してください |
      | 日だけ             | null | null  | 3    | 誕生日は月と日を指定してください |
      | 2 月 30 日         | null | 2     | 30   | 存在しない日付です             |
      | 平年の 2 月 29 日  | 2023 | 2     | 29   | 存在しない日付です             |

  Scenario: 定義に無い種類を送ると、Spring 標準のエラーで 400 になる
    Given path '/api/pets'
    And cookie JSESSIONID = hana.sessionId
    And request { name: 'a', species: 'FISH' }
    When method post
    Then status 400
    And match response == springError
    And match response.error == 'Bad Request'

  # ---------------------------------------------------------------- 更新

  Scenario: 飼い主はペットを更新でき、誕生日を非公開にすると、他人には誕生日が null で返る
    * def momo = call createPet { sessionId: '#(hana.sessionId)' }
    Given path '/api/pets', momo.petId
    And cookie JSESSIONID = hana.sessionId
    And request { name: 'モモ', species: 'CAT', bio: '最近はフリスビーも覚えた。', birthYear: 2020, birthMonth: 5, birthDay: 10, birthdayPublic: false, memorial: true }
    When method put
    Then status 200
    And match response contains { id: '#(momo.petId)', name: 'モモ', species: 'CAT', bio: '最近はフリスビーも覚えた。', birthday: { year: 2020, month: 5, day: 10 }, birthdayPublic: false, memorial: true, mine: true }

    Given path '/api/pets', momo.petId
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response.birthday == null
    And match response.birthdayPublic == false
    And match response.mine == false

  Scenario: 他人のペットを更新しようとすると 403 になる
    * def momo = call createPet { sessionId: '#(hana.sessionId)' }
    Given path '/api/pets', momo.petId
    And cookie JSESSIONID = taro.sessionId
    And request { name: 'のっとり', species: 'DOG' }
    When method put
    Then status 403
    And match response == { message: 'この操作はできません', errors: {} }

  Scenario: 存在しないペットを更新しようとすると 404 になる
    Given path '/api/pets', 999999999
    And cookie JSESSIONID = hana.sessionId
    And request { name: 'a', species: 'DOG' }
    When method put
    Then status 404
    And match response == { message: 'ペットが見つかりません', errors: {} }

  # ---------------------------------------------------------------- 取得

  Scenario: 他人のペットを取得すると、飼い主の情報が付き、mine は false で返る
    * def momo = call createPet { sessionId: '#(hana.sessionId)', petName: 'モモ', petSpecies: 'CAT' }
    Given path '/api/pets', momo.petId
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response ==
      """
      {
        id: '#(momo.petId)',
        name: 'モモ',
        species: 'CAT',
        bio: null,
        avatarUrl: null,
        owner: { id: '#(hana.userId)', displayName: 'はな' },
        birthday: null,
        birthdayPublic: true,
        memorial: false,
        followerCount: 0,
        postCount: 0,
        followedByMe: false,
        mine: false
      }
      """

  Scenario: 存在しないペットを取得すると 404 になる
    Given path '/api/pets', 999999999
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 404
    And match response == { message: 'ペットが見つかりません', errors: {} }

  Scenario: ペットの ID が数値でないと、Spring 標準のエラーで 400 になる
    Given path '/api/pets/abc'
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 400
    And match response == springError
    And match response.error == 'Bad Request'

  Scenario: 自分のペット一覧は、自分のペットだけが登録の古い順に返る
    * def first = call createPet { sessionId: '#(hana.sessionId)' }
    * def second = call createPet { sessionId: '#(hana.sessionId)' }
    * def others = call createPet { sessionId: '#(taro.sessionId)' }
    Given path '/api/me/pets'
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response[*].id == [#(first.petId), #(second.petId)]
    And match each response contains { mine: true }

  # docs/open-questions.md の 8：並び順は保証されないので、順番に頼らずに比べる
  Scenario: フォロー中のペット一覧は、フォローしているペットだけが followedByMe=true で返る
    * def a = call createPet { sessionId: '#(taro.sessionId)' }
    * def b = call createPet { sessionId: '#(taro.sessionId)' }
    * def notFollowed = call createPet { sessionId: '#(taro.sessionId)' }
    Given path '/api/pets', a.petId, 'follow'
    And cookie JSESSIONID = hana.sessionId
    When method put
    Then status 204
    Given path '/api/pets', b.petId, 'follow'
    And cookie JSESSIONID = hana.sessionId
    When method put
    Then status 204

    Given path '/api/me/following'
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response[*].id contains only [#(a.petId), #(b.petId)]
    And match each response contains { followedByMe: true, mine: false, followerCount: 1 }

  Scenario: 誰もフォローしていなければ、フォロー中のペット一覧は空になる
    Given path '/api/me/following'
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response == []

  # ---------------------------------------------------------------- 検索

  Scenario: 名前の部分一致（大文字小文字を区別しない、前後の空白は無視）で探せて、新しい順に返る
    * def key = uniq()
    * def older = call createPet { sessionId: '#(hana.sessionId)', petName: '#("ポチ-" + key + "-a")' }
    * def newer = call createPet { sessionId: '#(taro.sessionId)', petName: '#("ポチ-" + key + "-b")' }
    * def other = call createPet { sessionId: '#(taro.sessionId)', petName: '#("ミケ-" + key)' }
    Given path '/api/pets'
    And param q = '  ポチ-' + key.toUpperCase() + '  '
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response[*].id == [#(newer.petId), #(older.petId)]
    And match response[0] contains { mine: false, owner: { id: '#(taro.userId)', displayName: 'たろう' } }
    And match response[1] contains { mine: true }

  Scenario Outline: q が<case>だと、すべてのペットが新しい順に返る
    * def older = call createPet { sessionId: '#(hana.sessionId)' }
    * def newer = call createPet { sessionId: '#(taro.sessionId)' }
    Given path '/api/pets'
    * if (<q> != null) karate.set('query', { q: <q> })
    And params karate.get('query', {})
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    * def ids = response.map(x => x.id)
    And match ids contains [#(older.petId), #(newer.petId)]
    And assert ids.indexOf(newer.petId) < ids.indexOf(older.petId)

    Examples:
      | case     | q    |
      | 空文字   | ''   |
      | 省略     | null |

  Scenario: 名前に一致するペットがいなければ、空の一覧が返る
    Given path '/api/pets'
    And param q = 'zzz-' + uniq()
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response == []

  # ---------------------------------------------------------------- プロフィール画像

  Scenario: 飼い主はプロフィール画像を設定でき、その画像はログインなしで取得できる
    * def momo = call createPet { sessionId: '#(hana.sessionId)' }
    Given path '/api/pets', momo.petId, 'avatar'
    And cookie JSESSIONID = hana.sessionId
    And multipart file image = png
    When method post
    Then status 200
    And match response.id == momo.petId
    And match response.avatarUrl == '#regex /api/images/[0-9a-f-]{36}\\.png'
    And match response.mine == true
    * def avatarUrl = response.avatarUrl

    Given url baseUrl + avatarUrl
    When method get
    Then status 200
    And match karate.response.header('Content-Type') == 'image/png'
    And match responseBytes == read('classpath:karate/data/pixel.png')

  Scenario Outline: プロフィール画像のファイルが不正だと 400 になる（<case>）
    * def momo = call createPet { sessionId: '#(hana.sessionId)' }
    Given path '/api/pets', momo.petId, 'avatar'
    And cookie JSESSIONID = hana.sessionId
    And multipart file image = { value: '<content>', filename: '<filename>', contentType: '<type>' }
    When method post
    Then status 400
    And match response == { message: '<message>', errors: {} }

    Examples:
      | case       | content | filename | type       | message                               |
      | 空のファイル |         | a.png    | image/png  | 画像を選んでください                  |
      | 画像でない形式 | hello | a.txt    | text/plain | JPEG・PNG・GIF・WebP の画像を選んでください |

  Scenario: プロフィール画像のファイルを送らないと、Spring 標準のエラーで 400 になる
    * def momo = call createPet { sessionId: '#(hana.sessionId)' }
    Given path '/api/pets', momo.petId, 'avatar'
    And cookie JSESSIONID = hana.sessionId
    And multipart field x = '1'
    When method post
    Then status 400
    And match response == springError
    And match response.error == 'Bad Request'

  Scenario: 他人のペットのプロフィール画像を設定しようとすると 403 になる
    * def momo = call createPet { sessionId: '#(hana.sessionId)' }
    Given path '/api/pets', momo.petId, 'avatar'
    And cookie JSESSIONID = taro.sessionId
    And multipart file image = png
    When method post
    Then status 403
    And match response == { message: 'この操作はできません', errors: {} }

  Scenario: 存在しないペットのプロフィール画像を設定しようとすると 404 になる
    Given path '/api/pets', 999999999, 'avatar'
    And cookie JSESSIONID = hana.sessionId
    And multipart file image = png
    When method post
    Then status 404
    And match response == { message: 'ペットが見つかりません', errors: {} }

  # 送信中に接続が切られるため、Karate の method post ではなく upload-too-large.js で送る（理由はそのファイルに書いた）
  Scenario: 5MB を超えるプロフィール画像は 413 になる
    * def momo = call createPet { sessionId: '#(hana.sessionId)' }
    * def uploadTooLarge = read('classpath:karate/common/upload-too-large.js')
    * def res = uploadTooLarge('/api/pets/' + momo.petId + '/avatar', hana.sessionId, {})
    And match res.status == 413
    And match res.body == { message: '画像のサイズは5MBまでです', errors: {} }
