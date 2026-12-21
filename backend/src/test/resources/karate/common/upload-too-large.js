// 5MB を超える画像を multipart で送り、{ status, body } を返す。
//
// Tomcat は 413 を返したあと、読み残したボディが大きい（maxSwallowSize の 2MB 超）ので接続を切る。
// Karate の HTTP クライアント（Apache HttpClient）はボディを送り切ってからレスポンスを読むため、
// 送信中に接続を切られて Broken pipe になる。そこで、この要求だけ JDK の HttpClient で送る。
//
// 引数: path（例 '/api/posts'）, sessionId, fields（画像以外のフィールド。例 { petId: 1 }）
function fn(path, sessionId, fields) {
  var HttpClient = Java.type('java.net.http.HttpClient');
  var HttpRequest = Java.type('java.net.http.HttpRequest');
  var HttpResponse = Java.type('java.net.http.HttpResponse');
  var URI = Java.type('java.net.URI');
  var Arrays = Java.type('java.util.Arrays');
  var ByteArrayOutputStream = Java.type('java.io.ByteArrayOutputStream');
  var StandardCharsets = Java.type('java.nio.charset.StandardCharsets');

  var boundary = 'karate-' + java.util.UUID.randomUUID();
  var out = new ByteArrayOutputStream();
  var write = function (s) { out.write(new java.lang.String(s).getBytes(StandardCharsets.UTF_8)); };
  for (var name in fields) {
    write('--' + boundary + '\r\n');
    write('Content-Disposition: form-data; name="' + name + '"\r\n\r\n');
    write(String(fields[name]) + '\r\n');
  }
  write('--' + boundary + '\r\n');
  write('Content-Disposition: form-data; name="image"; filename="big.png"\r\n');
  write('Content-Type: image/png\r\n\r\n');
  var big = Java.type('byte[]');
  var bytes = new big(5 * 1024 * 1024 + 1);
  Arrays.fill(bytes, 97); // 'a'
  out.write(bytes);
  write('\r\n--' + boundary + '--\r\n');

  var request = HttpRequest.newBuilder(URI.create(karate.get('baseUrl') + path))
      .header('Content-Type', 'multipart/form-data; boundary=' + boundary)
      .header('Cookie', 'JSESSIONID=' + sessionId)
      .header('Accept-Language', 'ja')
      .POST(HttpRequest.BodyPublishers.ofByteArray(out.toByteArray()))
      .build();
  var response = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build()
      .send(request, HttpResponse.BodyHandlers.ofString());
  return { status: response.statusCode(), body: JSON.parse(response.body()) };
}
