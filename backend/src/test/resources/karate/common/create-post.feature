@ignore
Feature: 共通：ペットの投稿を作る（画像は 1x1 の PNG）

  # 引数: sessionId, petId, postCaption（省略できる）
  # 戻り値: postId, post（レスポンス）
  Scenario:
    * def fields = { petId: '#(petId)' }
    * def postCaption = karate.get('postCaption', null)
    * if (postCaption != null) fields.caption = postCaption
    Given url baseUrl
    And path '/api/posts'
    And cookie JSESSIONID = sessionId
    And multipart fields fields
    And multipart file image = { read: 'classpath:karate/data/pixel.png', filename: 'a.png', contentType: 'image/png' }
    When method post
    Then status 201
    * def postId = response.id
    * def post = response
