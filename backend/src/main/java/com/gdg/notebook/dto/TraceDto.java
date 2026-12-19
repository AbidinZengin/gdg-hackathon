package com.gdg.notebook.dto;

import com.gdg.notebook.entity.AgentLog;
import com.gdg.notebook.entity.LogStatus;

import java.time.Instant;

public record TraceDto(int seq, String tool, long durationMs, String summary, LogStatus status, Instant createdAt) {
    public static TraceDto of(AgentLog l) {
        return new TraceDto(l.getSeq(), l.getTool(), l.getDurationMs(), l.getSummary(), l.getStatus(), l.getCreatedAt());
    }
}
