@ignore
Feature: 共通：ユーザーを登録してセッションを得る

  # 引数: displayName
  # 戻り値: email, userId, sessionId
  Scenario:
    * def email = 'user-' + uniq() + '@example.com'
    Given url baseUrl
    And path '/api/auth/register'
    And request { email: '#(email)', password: 'password123', displayName: '#(displayName)' }
    When method post
    Then status 201
    * def userId = response.id
    * def sessionId = responseCookies.JSESSIONID.value
