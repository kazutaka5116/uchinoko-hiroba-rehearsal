@auth
Feature: 認証 API（雛形の動作確認用）

  Background:
    * url baseUrl

  Scenario: 登録するとログイン状態になり、自分の情報を取得できる
    * def email = 'hana-' + uniq() + '@example.com'
    Given path '/api/auth/register'
    And request { email: '#(email)', password: 'password123', displayName: 'はな' }
    When method post
    Then status 201
    * def sessionId = responseCookies.JSESSIONID.value

    Given path '/api/auth/me'
    And cookie JSESSIONID = sessionId
    When method get
    Then status 200
    And match response == { id: '#number', email: '#(email)', displayName: 'はな' }
