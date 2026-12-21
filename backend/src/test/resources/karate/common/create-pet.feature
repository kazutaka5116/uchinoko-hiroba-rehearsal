@ignore
Feature: 共通：ペットを登録する

  # 引数: sessionId, petName（省略時はランダムな名前）, petSpecies（省略時は DOG）
  # 戻り値: petId, pet（レスポンス）
  Scenario:
    * def petName = karate.get('petName', 'ペット-' + uniq())
    * def petSpecies = karate.get('petSpecies', 'DOG')
    Given url baseUrl
    And path '/api/pets'
    And cookie JSESSIONID = sessionId
    And request { name: '#(petName)', species: '#(petSpecies)', birthdayPublic: true }
    When method post
    Then status 201
    * def petId = response.id
    * def pet = response
