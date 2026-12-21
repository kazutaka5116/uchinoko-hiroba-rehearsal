@image
Feature: 画像 API

  Background:
    * url baseUrl
    * def register = read('classpath:karate/common/register.feature')
    * def createPet = read('classpath:karate/common/create-pet.feature')
    * def createPost = read('classpath:karate/common/create-post.feature')
    * def png = { read: 'classpath:karate/data/pixel.png', filename: 'a.png', contentType: 'image/png' }

  # seed- で始まるキーは、DB の中身に関係なくクラスパスの seed-images/ から読む
  Scenario: seed- で始まるキーの画像は、ログインなしで取得でき、SVG として 7 日間キャッシュできる
    Given path '/api/images/seed-post-pochi-1.svg'
    When method get
    Then status 200
    And match karate.response.header('Content-Type') == 'image/svg+xml'
    And match karate.response.header('Cache-Control') == 'max-age=604800'

  Scenario Outline: 画像が見つからないと 404 になる（<case>）
    Given path '/api/images/<key>'
    When method get
    Then status 404
    And match response == { message: '画像が見つかりません', errors: {} }

    Examples:
      | case               | key         |
      | 存在しないキー     | nothing.png |
      | 形式が不正なキー   | .hidden     |

  # docs/open-questions.md の 3：ファイルの中身は見ず、クライアントが送る Content-Type だけで形式を決めている
  Scenario: 中身が HTML でも Content-Type が image/png なら保存され、image/png として nosniff 付きで配信される
    * def user = call register { displayName: 'はな' }
    * def pet = call createPet { sessionId: '#(user.sessionId)' }
    * def html = '<html><script>alert(1)</script></html>'
    Given path '/api/posts'
    And cookie JSESSIONID = user.sessionId
    And multipart field petId = pet.petId
    And multipart file image = { value: '#(html)', filename: 'a.png', contentType: 'image/png' }
    When method post
    Then status 201
    And match response.imageUrl == '#regex /api/images/[0-9a-f-]{36}\\.png'
    * def imageUrl = response.imageUrl

    Given url baseUrl + imageUrl
    When method get
    Then status 200
    And match karate.response.header('Content-Type') == 'image/png'
    And match karate.response.header('X-Content-Type-Options') == 'nosniff'
    * def body = new java.lang.String(responseBytes, 'UTF-8')
    And match body == html

  # docs/open-questions.md の 6：差し替えた画像のファイルは消えない
  Scenario: プロフィール画像を差し替えても、前の画像はログインなしで取得できるまま残る
    * def user = call register { displayName: 'はな' }
    * def pet = call createPet { sessionId: '#(user.sessionId)' }
    Given path '/api/pets', pet.petId, 'avatar'
    And cookie JSESSIONID = user.sessionId
    And multipart file image = png
    When method post
    Then status 200
    * def oldUrl = response.avatarUrl

    Given path '/api/pets', pet.petId, 'avatar'
    And cookie JSESSIONID = user.sessionId
    And multipart file image = png
    When method post
    Then status 200
    And match response.avatarUrl != oldUrl

    Given url baseUrl + oldUrl
    When method get
    Then status 200

  # docs/open-questions.md の 6：削除した投稿の画像のファイルは消えない
  Scenario: 投稿を削除しても、その投稿の画像はログインなしで取得できるまま残る
    * def user = call register { displayName: 'はな' }
    * def pet = call createPet { sessionId: '#(user.sessionId)' }
    * def post = call createPost { sessionId: '#(user.sessionId)', petId: '#(pet.petId)' }
    Given path '/api/posts', post.postId
    And cookie JSESSIONID = user.sessionId
    When method delete
    Then status 204

    Given url baseUrl + post.post.imageUrl
    When method get
    Then status 200
    And match karate.response.header('Content-Type') == 'image/png'
