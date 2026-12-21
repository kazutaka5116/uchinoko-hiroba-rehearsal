@auth
Feature: 認証 API（登録・ログイン・ログアウト・自分の情報）

  Background:
    * url baseUrl
    * def register = read('classpath:karate/common/register.feature')
    # Spring 標準のエラー（ApiExceptionHandler を通らないもの）の形
    * def springError = { timestamp: '#string', status: '#number', error: '#string', path: '#string' }

  # ---------------------------------------------------------------- 登録

  Scenario: 登録するとログイン状態になり、自分の情報を取得できる
    * def email = 'hana-' + uniq() + '@example.com'
    Given path '/api/auth/register'
    And request { email: '#(email)', password: 'password123', displayName: 'はな' }
    When method post
    Then status 201
    And match response == { id: '#number', email: '#(email)', displayName: 'はな' }
    * def me = response
    * def sessionId = responseCookies.JSESSIONID.value
    And match karate.response.header('Set-Cookie') contains 'HttpOnly'
    And match karate.response.header('Set-Cookie') contains 'SameSite=Lax'

    Given path '/api/auth/me'
    And cookie JSESSIONID = sessionId
    When method get
    Then status 200
    And match response == me

  Scenario: 登録時の表示名は、前後の空白を取り除いて保存される
    * def email = 'trim-' + uniq() + '@example.com'
    Given path '/api/auth/register'
    And request { email: '#(email)', password: 'password123', displayName: '  はな  ' }
    When method post
    Then status 201
    And match response.displayName == 'はな'

  Scenario: 登録済みのメールアドレスは、大文字小文字が違っても 409 になる
    * def user = call register { displayName: 'はな' }
    Given path '/api/auth/register'
    And request { email: '#(user.email.toUpperCase())', password: 'password123', displayName: 'はな' }
    When method post
    Then status 409
    And match response == { message: 'このメールアドレスはすでに登録されています', errors: {} }

  Scenario: 登録の入力が不正だと 400 になり、フィールドごとのエラーが返る
    Given path '/api/auth/register'
    And request { email: 'not-an-email', password: 'short', displayName: 'はな' }
    When method post
    Then status 400
    And match response ==
      """
      {
        message: '入力内容を確認してください',
        errors: {
          email: '電子メールアドレスとして正しい形式にしてください',
          password: '8 から 100 の間のサイズにしてください'
        }
      }
      """

  # docs/open-questions.md の 4：コードは trim して保存しようとしているが、入力チェックで先に弾かれる
  Scenario: 登録のメールアドレスに前後の空白があると、形式エラーで 400 になる
    * def email = ' padded-' + uniq() + '@example.com '
    Given path '/api/auth/register'
    And request { email: '#(email)', password: 'password123', displayName: 'はな' }
    When method post
    Then status 400
    And match response == { message: '入力内容を確認してください', errors: { email: '電子メールアドレスとして正しい形式にしてください' } }

  # docs/open-questions.md の 7：文字数は trim する前の値でチェックする
  Scenario: 表示名は、前後の空白を取り除けば 50 文字でも、空白込みで 50 文字を超えると 400 になる
    * def email = 'long-' + uniq() + '@example.com'
    * def displayName = ' ' + 'あ'.repeat(50)
    Given path '/api/auth/register'
    And request { email: '#(email)', password: 'password123', displayName: '#(displayName)' }
    When method post
    Then status 400
    And match response == { message: '入力内容を確認してください', errors: { displayName: '0 から 50 の間のサイズにしてください' } }

  # ---------------------------------------------------------------- ログイン

  Scenario: メールアドレスの大文字小文字が違ってもログインでき、登録したときのメールアドレスが返る
    * def user = call register { displayName: 'たろう' }
    Given path '/api/auth/login'
    And request { email: '#(user.email.toUpperCase())', password: 'password123' }
    When method post
    Then status 200
    And match response == { id: '#(user.userId)', email: '#(user.email)', displayName: 'たろう' }
    * def sessionId = responseCookies.JSESSIONID.value
    And match sessionId != user.sessionId

    Given path '/api/auth/me'
    And cookie JSESSIONID = sessionId
    When method get
    Then status 200
    And match response.id == user.userId

  Scenario Outline: ログインに失敗すると 401 になる（<case>）
    * def user = call register { displayName: 'ゆき' }
    * def email = <email>
    Given path '/api/auth/login'
    And request { email: '#(email)', password: '<password>' }
    When method post
    Then status 401
    And match response == { message: 'メールアドレスまたはパスワードが違います', errors: {} }

    Examples:
      | case                 | email                                      | password       |
      | パスワードが違う     | user.email                                 | wrong-password |
      | ユーザーが存在しない | 'nobody-' + uniq() + '@example.com'        | password123    |

  Scenario: ログインでパスワードが空だと 400 になる
    Given path '/api/auth/login'
    And request { email: 'someone@example.com', password: '' }
    When method post
    Then status 400
    And match response == { message: '入力内容を確認してください', errors: { password: '空白は許可されていません' } }

  Scenario: ログインで JSON として読めないボディは、Spring 標準のエラーで 400 になる
    Given path '/api/auth/login'
    And header Content-Type = 'application/json'
    And request '{'
    When method post
    Then status 400
    And match response == springError
    And match response.error == 'Bad Request'

  Scenario: ログインで Content-Type が JSON でないと、Spring 標準のエラーで 415 になる
    Given path '/api/auth/login'
    And header Content-Type = 'text/plain'
    And request 'x'
    When method post
    Then status 415
    And match response == springError
    And match response.error == 'Unsupported Media Type'

  # ---------------------------------------------------------------- 自分の情報・ログアウト

  Scenario: 未ログインで自分の情報を取得すると、ボディなしの 401 になる
    Given path '/api/auth/me'
    When method get
    Then status 401
    And match response == ''

  Scenario: ログアウトすると 204 になり、そのセッションでは自分の情報を取得できなくなる
    * def user = call register { displayName: 'はな' }
    Given path '/api/auth/logout'
    And cookie JSESSIONID = user.sessionId
    And request ''
    When method post
    Then status 204
    And match response == ''

    Given path '/api/auth/me'
    And cookie JSESSIONID = user.sessionId
    When method get
    Then status 401

  Scenario: 未ログインでもログアウトは 204 になる
    Given path '/api/auth/logout'
    And request ''
    When method post
    Then status 204

  # docs/open-questions.md の 1：CSRF を無効にしているため、LogoutFilter が POST 以外にも反応する
  Scenario Outline: POST 以外（<method>）でもログアウトでき、セッションが破棄される
    * def user = call register { displayName: 'はな' }
    Given path '/api/auth/logout'
    And cookie JSESSIONID = user.sessionId
    When method <method>
    Then status 204

    Given path '/api/auth/me'
    And cookie JSESSIONID = user.sessionId
    When method get
    Then status 401

    Examples:
      | method |
      | get    |
      | put    |
      | delete |
