package jp.uchinoko.hiroba.common;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** DB に保存する日時を作る。 */
public final class Times {

    private Times() {}

    /**
     * 今の日時を、PostgreSQL の timestamp と同じマイクロ秒までに切り捨てて返す。
     *
     * <p>Linux の {@code Instant.now()} はナノ秒まで持つため、そのまま保存すると、保存直後のレスポンスと DB から読み直した値がずれる。
     */
    public static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }
}
