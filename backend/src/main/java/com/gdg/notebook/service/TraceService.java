package com.gdg.notebook.service;

import com.gdg.notebook.agent.TraceSink;
import com.gdg.notebook.dto.TraceDto;
import com.gdg.notebook.entity.AgentLog;
import com.gdg.notebook.entity.LogStatus;
import com.gdg.notebook.repository.AgentLogRepository;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

/** Agent trace: her adim agent_logs'a yazilir ve verilen konuya canli yayinlanir. */
@Service
public class TraceService {

    private final AgentLogRepository logs;
    private final SimpMessagingTemplate ws;

    public TraceService(AgentLogRepository logs, SimpMessagingTemplate ws) {
        this.logs = logs;
        this.ws = ws;
    }

    public TraceSink sink(String runId, Long userId, Long pageId, String mode, String topic) {
        AtomicInteger seq = new AtomicInteger();
        return (tool, ms, summary, ok) -> {
            String s = summary == null ? "" : summary.substring(0, Math.min(summary.length(), 1000));
            int n = seq.incrementAndGet();
            logs.save(new AgentLog(runId, userId, pageId, mode, n, tool, ms, s, ok ? LogStatus.OK : LogStatus.ERROR));
            ws.convertAndSend(topic, Map.of("runId", runId, "seq", n, "tool", tool, "durationMs", ms,
                    "summary", s, "status", ok ? "OK" : "ERROR"));
        };
    }

    public List<TraceDto> traceOf(String runId) {
        return logs.findByRunIdOrderBySeqAsc(runId).stream().map(TraceDto::of).toList();
    }
}
