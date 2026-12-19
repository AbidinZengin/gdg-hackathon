package com.gdg.notebook.config;

/**
 * Sistem genelinde sabit sayfa olculeri (mantiksal birim) ve sanal satir izgarasi.
 * Frontend de ayni degerleri kullanir. LINE_HEIGHT degeri ekipce kesinlestirilecek.
 */
public final class PageGeometry {
    private PageGeometry() {}

    public static final double WIDTH = 1000;
    public static final double HEIGHT = 1414;
    public static final double LINE_HEIGHT = 40;
    public static final int LINE_COUNT = (int) Math.ceil(HEIGHT / LINE_HEIGHT);

    /** y koordinatinin dustugu sanal satir (1'den baslar). */
    public static int lineOf(double y) {
        int line = (int) Math.floor(y / LINE_HEIGHT) + 1;
        return Math.max(1, Math.min(LINE_COUNT, line));
    }
}
