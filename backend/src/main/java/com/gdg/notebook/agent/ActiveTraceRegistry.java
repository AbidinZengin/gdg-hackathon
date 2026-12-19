package com.gdg.notebook.agent;

import org.springframework.stereotype.Component;

import java.util.concurrent.ConcurrentHashMap;

/**
 * Aktif agent calismalarinin TraceSink referanslarini runId ile eslestirir.
 * Python agent servisi her tool cagrisinda /internal/agent/trace uzerinden canli trace gonderir.
 */
@Component
public class ActiveTraceRegistry {

    private final ConcurrentHashMap<String, TraceSink> sinks = new ConcurrentHashMap<>();

    public void register(String runId, TraceSink sink) {
        if (runId != null && sink != null) {
            sinks.put(runId, sink);
        }
    }

    public void unregister(String runId) {
        if (runId != null) {
            sinks.remove(runId);
        }
    }

    public void emit(String runId, String tool, long durationMs, String summary, boolean ok) {
        TraceSink sink = sinks.get(runId);
        if (sink != null) {
            sink.emit(tool, Math.max(0L, durationMs), summary, ok);
        }
    }
}
