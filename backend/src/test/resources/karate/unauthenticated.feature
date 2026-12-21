@auth
Feature: 未ログインでのアクセス

  Background:
    * url baseUrl

  # 対象が存在するかどうかに関係なく、認証のチェックで先に 401 になる（ID はすべて 1 にしている）
  Scenario Outline: ログインが必要な API（<method> <path>）は、未ログインだとボディなしの 401 になる
    Given path '<path>'
    When method <method>
    Then status 401
    And match response == ''

    Examples:
      | method | path                         |
      | get    | /api/auth/me                 |
      | get    | /api/pets                    |
      | post   | /api/pets                    |
      | get    | /api/pets/1                  |
      | put    | /api/pets/1                  |
      | post   | /api/pets/1/avatar           |
      | get    | /api/me/pets                 |
      | get    | /api/me/following            |
      | put    | /api/pets/1/follow           |
      | delete | /api/pets/1/follow           |
      | get    | /api/timeline                |
      | get    | /api/pets/1/posts            |
      | post   | /api/posts                   |
      | get    | /api/posts/1                 |
      | delete | /api/posts/1                 |
      | put    | /api/posts/1/like            |
      | delete | /api/posts/1/like            |
      | get    | /api/posts/1/comments        |
      | post   | /api/posts/1/comments        |
      | delete | /api/posts/1/comments/1      |
