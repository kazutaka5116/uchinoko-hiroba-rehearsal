package jp.uchinoko.hiroba.karate;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.intuit.karate.Results;
import com.intuit.karate.Runner;
import jp.uchinoko.hiroba.TestcontainersConfig;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;

/**
 * Karate による API テスト。
 * <p>
 * アプリを実際の HTTP サーバーとしてランダムなポートで起動し（DB は Testcontainers の PostgreSQL）、
 * {@code src/test/resources/karate/} の feature を実行する。
 * シナリオごとにユニークなメールアドレス・ペット名を使うので、DB は空にせず、シナリオを並列に実行する。
 * <p>
 * 結果は {@code target/karate-reports/karate-summary.html} に出る。
 * タグで絞り込むときは {@code ./mvnw test -Dtest=KarateApiTest -Dkarate.options="--tags @auth"}。
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
class KarateApiTest {

    @LocalServerPort
    int port;

    @Test
    void karateのシナリオがすべて通る() {
        Results results = Runner.path("classpath:karate")
                .systemProperty("karate.baseUrl", "http://localhost:" + port)
                .outputCucumberJson(true)
                .parallel(4);
        assertEquals(0, results.getFailCount(), results.getErrorMessages());
    }
}
