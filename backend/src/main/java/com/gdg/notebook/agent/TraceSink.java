package com.gdg.notebook.agent;

/** Orkestrator her tool cagrisindan sonra cagirir; backend loglar ve canli yayinlar. */
@FunctionalInterface
public interface TraceSink {

    void emit(String tool, long durationMs, String summary, boolean ok);

    default void ok(String tool, long durationMs, String summary) {
        emit(tool, durationMs, summary, true);
    }
}
