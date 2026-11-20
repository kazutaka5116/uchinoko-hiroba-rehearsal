package jp.uchinoko.hiroba.common;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** {@code select id, count(...) group by id} の結果を Map にする。 */
public final class Counts {

    private Counts() {
    }

    public static Map<Long, Long> toMap(List<Object[]> rows) {
        Map<Long, Long> map = new HashMap<>();
        for (Object[] row : rows) {
            map.put((Long) row[0], (Long) row[1]);
        }
        return map;
    }
}
