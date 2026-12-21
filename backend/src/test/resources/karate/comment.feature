@comment
Feature: コメント API

  Background:
    * url baseUrl
    * def register = read('classpath:karate/common/register.feature')
    * def createPet = read('classpath:karate/common/create-pet.feature')
    * def createPost = read('classpath:karate/common/create-post.feature')
    * def hana = call register { displayName: 'はな' }
    * def taro = call register { displayName: 'たろう' }
    * def pochi = call createPet { sessionId: '#(hana.sessionId)' }
    * def post = call createPost { sessionId: '#(hana.sessionId)', petId: '#(pochi.petId)' }

  Scenario: コメントすると、本文の前後の空白を取り除いて保存され、投稿のコメント数が増える
    Given path '/api/posts', post.postId, 'comments'
    And cookie JSESSIONID = taro.sessionId
    And request { body: '  いい笑顔！ ' }
    When method post
    Then status 201
    And match response == { id: '#number', user: { id: '#(taro.userId)', displayName: 'たろう' }, body: 'いい笑顔！', createdAt: '#string', mine: true }

    Given path '/api/posts', post.postId
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response.commentCount == 1

  Scenario: コメント一覧は古い順に返り、mine は見ている人が書いたコメントだけ true になる
    Given path '/api/posts', post.postId, 'comments'
    And cookie JSESSIONID = taro.sessionId
    And request { body: 'ひとつめ' }
    When method post
    Then status 201
    * def first = response.id
    Given path '/api/posts', post.postId, 'comments'
    And cookie JSESSIONID = hana.sessionId
    And request { body: 'ふたつめ' }
    When method post
    Then status 201
    * def second = response.id

    Given path '/api/posts', post.postId, 'comments'
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response ==
      """
      [
        { id: '#(first)', user: { id: '#(taro.userId)', displayName: 'たろう' }, body: 'ひとつめ', createdAt: '#string', mine: true },
        { id: '#(second)', user: { id: '#(hana.userId)', displayName: 'はな' }, body: 'ふたつめ', createdAt: '#string', mine: false }
      ]
      """

  Scenario: コメントが無い投稿のコメント一覧は空になる
    Given path '/api/posts', post.postId, 'comments'
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response == []

  Scenario: 存在しない投稿のコメント一覧は 404 になる
    Given path '/api/posts', 999999999, 'comments'
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 404
    And match response == { message: '投稿が見つかりません', errors: {} }

  Scenario: 本文が空白だけだと 400 になる
    Given path '/api/posts', post.postId, 'comments'
    And cookie JSESSIONID = taro.sessionId
    And request { body: '   ' }
    When method post
    Then status 400
    And match response == { message: '入力内容を確認してください', errors: { body: '空白は許可されていません' } }

  Scenario: 本文が 500 文字を超えると 400 になる
    * def body = 'あ'.repeat(501)
    Given path '/api/posts', post.postId, 'comments'
    And cookie JSESSIONID = taro.sessionId
    And request { body: '#(body)' }
    When method post
    Then status 400
    And match response == { message: '入力内容を確認してください', errors: { body: '0 から 500 の間のサイズにしてください' } }

  Scenario: 存在しない投稿にコメントしようとすると 404 になる
    Given path '/api/posts', 999999999, 'comments'
    And cookie JSESSIONID = taro.sessionId
    And request { body: 'x' }
    When method post
    Then status 404
    And match response == { message: '投稿が見つかりません', errors: {} }

  # ---------------------------------------------------------------- 削除

  Scenario: 投稿の飼い主でも、他人のコメントは削除できず 403 になる
    Given path '/api/posts', post.postId, 'comments'
    And cookie JSESSIONID = taro.sessionId
    And request { body: 'かわいい' }
    When method post
    Then status 201
    * def commentId = response.id

    Given path '/api/posts', post.postId, 'comments', commentId
    And cookie JSESSIONID = hana.sessionId
    When method delete
    Then status 403
    And match response == { message: 'この操作はできません', errors: {} }

  Scenario Outline: コメントと投稿の組み合わせが合わないと、削除は 404 になる（<case>）
    * def other = call createPost { sessionId: '#(hana.sessionId)', petId: '#(pochi.petId)' }
    Given path '/api/posts', post.postId, 'comments'
    And cookie JSESSIONID = taro.sessionId
    And request { body: 'かわいい' }
    When method post
    Then status 201
    * def commentId = response.id

    Given path '/api/posts', <postId>, 'comments', commentId
    And cookie JSESSIONID = taro.sessionId
    When method delete
    Then status 404
    And match response == { message: 'コメントが見つかりません', errors: {} }

    Examples:
      | case                     | postId       |
      | 別の投稿の ID を指定した | other.postId |
      | 存在しない投稿           | 999999999    |

  Scenario: 自分のコメントは削除でき、削除したコメントをもう一度削除すると 404 になる
    Given path '/api/posts', post.postId, 'comments'
    And cookie JSESSIONID = taro.sessionId
    And request { body: 'かわいい' }
    When method post
    Then status 201
    * def commentId = response.id

    Given path '/api/posts', post.postId, 'comments', commentId
    And cookie JSESSIONID = taro.sessionId
    When method delete
    Then status 204

    Given path '/api/posts', post.postId, 'comments', commentId
    And cookie JSESSIONID = taro.sessionId
    When method delete
    Then status 404
    And match response == { message: 'コメントが見つかりません', errors: {} }
