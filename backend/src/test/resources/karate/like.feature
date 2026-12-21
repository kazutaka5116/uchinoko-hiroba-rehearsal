@like
Feature: いいね API

  Background:
    * url baseUrl
    * def register = read('classpath:karate/common/register.feature')
    * def createPet = read('classpath:karate/common/create-pet.feature')
    * def createPost = read('classpath:karate/common/create-post.feature')
    * def hana = call register { displayName: 'はな' }
    * def taro = call register { displayName: 'たろう' }
    * def pochi = call createPet { sessionId: '#(hana.sessionId)' }
    * def post = call createPost { sessionId: '#(hana.sessionId)', petId: '#(pochi.petId)' }

  Scenario: いいねすると、いいね数が増え、いいねした人にだけ likedByMe が true で返る
    Given path '/api/posts', post.postId, 'like'
    And cookie JSESSIONID = taro.sessionId
    When method put
    Then status 204
    And match response == ''

    Given path '/api/posts', post.postId
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response contains { likeCount: 1, likedByMe: true }

    Given path '/api/posts', post.postId
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response contains { likeCount: 1, likedByMe: false }

  Scenario: 同じ投稿にもう一度いいねしても 204 で、いいね数は増えない
    Given path '/api/posts', post.postId, 'like'
    And cookie JSESSIONID = taro.sessionId
    When method put
    Then status 204
    Given path '/api/posts', post.postId, 'like'
    And cookie JSESSIONID = taro.sessionId
    When method put
    Then status 204

    Given path '/api/posts', post.postId
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response.likeCount == 1

  Scenario: 自分のペットの投稿にもいいねできる
    Given path '/api/posts', post.postId, 'like'
    And cookie JSESSIONID = hana.sessionId
    When method put
    Then status 204

    Given path '/api/posts', post.postId
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response contains { likeCount: 1, likedByMe: true, mine: true }

  Scenario: 存在しない投稿にいいねしようとすると 404 になる
    Given path '/api/posts', 999999999, 'like'
    And cookie JSESSIONID = taro.sessionId
    When method put
    Then status 404
    And match response == { message: '投稿が見つかりません', errors: {} }

  Scenario: いいねを取り消すと 204 になり、もう一度取り消しても 204 で、いいね数が戻る
    Given path '/api/posts', post.postId, 'like'
    And cookie JSESSIONID = taro.sessionId
    When method put
    Then status 204

    Given path '/api/posts', post.postId, 'like'
    And cookie JSESSIONID = taro.sessionId
    When method delete
    Then status 204
    Given path '/api/posts', post.postId, 'like'
    And cookie JSESSIONID = taro.sessionId
    When method delete
    Then status 204

    Given path '/api/posts', post.postId
    And cookie JSESSIONID = taro.sessionId
    When method get
    Then status 200
    And match response contains { likeCount: 0, likedByMe: false }

  # docs/open-questions.md の 9：いいねは 404 になるのに、取り消しは対象が無くても 204
  Scenario: 存在しない投稿のいいねを取り消しても 204 になる
    Given path '/api/posts', 999999999, 'like'
    And cookie JSESSIONID = taro.sessionId
    When method delete
    Then status 204
