function fn() {
  var config = {
    // KarateApiTest が起動したサーバーの URL。単体で動かすときは -Dkarate.baseUrl=http://localhost:8080 などを渡す
    baseUrl: karate.properties['karate.baseUrl'] || 'http://localhost:8080',
    // シナリオどうしでデータがぶつからないようにするための、短いランダム文字列
    uniq: function () { return java.util.UUID.randomUUID().toString().substring(0, 8); }
  };
  karate.configure('connectTimeout', 5000);
  karate.configure('readTimeout', 10000);
  return config;
}
