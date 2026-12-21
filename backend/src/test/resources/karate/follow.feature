@follow
Feature: フォロー API

  Background:
    * url baseUrl
    * def register = read('classpath:karate/common/register.feature')
    * def createPet = read('classpath:karate/common/create-pet.feature')
    * def hana = call register { displayName: 'はな' }
    * def taro = call register { displayName: 'たろう' }
    * def leo = call createPet { sessionId: '#(taro.sessionId)' }

  Scenario: 他人のペットをフォローすると、followedByMe が true になり、フォロワー数が増える
    Given path '/api/pets', leo.petId, 'follow'
    And cookie JSESSIONID = hana.sessionId
    When method put
    Then status 204
    And match response == ''

    Given path '/api/pets', leo.petId
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response contains { followedByMe: true, followerCount: 1 }

  Scenario: フォロー済みのペットをもう一度フォローしても 204 で、フォロワー数は増えない
    Given path '/api/pets', leo.petId, 'follow'
    And cookie JSESSIONID = hana.sessionId
    When method put
    Then status 204
    Given path '/api/pets', leo.petId, 'follow'
    And cookie JSESSIONID = hana.sessionId
    When method put
    Then status 204

    Given path '/api/pets', leo.petId
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response contains { followedByMe: true, followerCount: 1 }

  Scenario: 自分のペットをフォローしようとすると 400 になる
    Given path '/api/pets', leo.petId, 'follow'
    And cookie JSESSIONID = taro.sessionId
    When method put
    Then status 400
    And match response == { message: '自分のペットはフォローできません', errors: {} }

  Scenario: 存在しないペットをフォローしようとすると 404 になる
    Given path '/api/pets', 999999999, 'follow'
    And cookie JSESSIONID = hana.sessionId
    When method put
    Then status 404
    And match response == { message: 'ペットが見つかりません', errors: {} }

  Scenario: フォローを取り消すと 204 になり、もう一度取り消しても 204 で、followedByMe が false に戻る
    Given path '/api/pets', leo.petId, 'follow'
    And cookie JSESSIONID = hana.sessionId
    When method put
    Then status 204

    Given path '/api/pets', leo.petId, 'follow'
    And cookie JSESSIONID = hana.sessionId
    When method delete
    Then status 204
    Given path '/api/pets', leo.petId, 'follow'
    And cookie JSESSIONID = hana.sessionId
    When method delete
    Then status 204

    Given path '/api/pets', leo.petId
    And cookie JSESSIONID = hana.sessionId
    When method get
    Then status 200
    And match response contains { followedByMe: false, followerCount: 0 }

  # docs/open-questions.md の 9：フォローは 404 になるのに、取り消しは対象が無くても 204
  Scenario: 存在しないペットのフォローを取り消しても 204 になる
    Given path '/api/pets', 999999999, 'follow'
    And cookie JSESSIONID = hana.sessionId
    When method delete
    Then status 204
