package com.gdg.notebook.agent;

/** Orkestrator her tool cagrisindan sonra cagirir; backend loglar ve canli yayinlar. */
@FunctionalInterface
public interface TraceSink {

    void emit(String runId, String tool, long durationMs, String summary, boolean ok);

    default void ok(String runId, String tool, long durationMs, String summary) {
        emit(runId, tool, durationMs, summary, true);
    }
}
