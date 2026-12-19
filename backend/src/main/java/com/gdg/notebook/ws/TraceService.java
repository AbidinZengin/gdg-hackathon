package com.gdg.notebook.ws;

import com.gdg.notebook.agent.TraceSink;
import com.gdg.notebook.persistence.entity.AgentLog;
import com.gdg.notebook.persistence.entity.LogStatus;
import com.gdg.notebook.persistence.repository.AgentLogRepository;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.util.Map;

/** TraceSink uretir: her tool cagrisi agent_logs'a yazilir ve verilen konuya canli yayinlanir. */
@Service
public class TraceService {

    private final AgentLogRepository logs;
    private final SimpMessagingTemplate ws;

    public TraceService(AgentLogRepository logs, SimpMessagingTemplate ws) {
        this.logs = logs;
        this.ws = ws;
    }

    public TraceSink sinkFor(String topic) {
        return (runId, tool, ms, summary, ok) -> {
            String s = summary == null ? "" : summary.substring(0, Math.min(summary.length(), 1000));
            logs.save(new AgentLog(runId, tool, ms, s, ok ? LogStatus.OK : LogStatus.ERROR));
            ws.convertAndSend(topic, Map.of(
                    "runId", runId, "tool", tool, "durationMs", ms, "summary", s, "status", ok ? "OK" : "ERROR"));
        };
    }
}
