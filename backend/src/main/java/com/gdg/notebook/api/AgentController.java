package com.gdg.notebook.api;

import com.gdg.notebook.agent.AgentOrchestrator;
import com.gdg.notebook.agent.AgentRequest;
import com.gdg.notebook.agent.AgentResult;
import com.gdg.notebook.api.dto.Dtos.RunRequest;
import com.gdg.notebook.api.dto.Dtos.RunResponse;
import com.gdg.notebook.api.dto.Dtos.TraceDto;
import com.gdg.notebook.persistence.repository.AgentLogRepository;
import com.gdg.notebook.ws.Topics;
import com.gdg.notebook.ws.TraceService;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;

/**
 * POST /api/agent/run hemen runId doner; agent arka planda calisir.
 * Ilerleme /topic/room/{roomId}/trace, sonuc /topic/room/{roomId}/result uzerinden gelir.
 */
@RestController
@RequestMapping("/api/agent")
public class AgentController {

    private static final Logger log = LoggerFactory.getLogger(AgentController.class);

    private final AgentOrchestrator orchestrator;
    private final TraceService traces;
    private final AgentLogRepository logs;
    private final SimpMessagingTemplate ws;
    private final ExecutorService executor;

    public AgentController(AgentOrchestrator orchestrator, TraceService traces, AgentLogRepository logs,
                           SimpMessagingTemplate ws, ExecutorService agentExecutor) {
        this.orchestrator = orchestrator;
        this.traces = traces;
        this.logs = logs;
        this.ws = ws;
        this.executor = agentExecutor;
    }

    @PostMapping("/run")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public RunResponse run(@Valid @RequestBody RunRequest body) {
        String runId = UUID.randomUUID().toString();
        String image = stripDataUrl(body.imageBase64());
        var req = new AgentRequest(runId, body.userId(), body.courseId(), body.roomId(), body.mode(), image, body.lastLineBox());
        var trace = traces.sinkFor(Topics.trace(body.roomId()));

        executor.submit(() -> {
            long t0 = System.currentTimeMillis();
            try {
                AgentResult result = orchestrator.run(req, trace);
                ws.convertAndSend(Topics.result(body.roomId()), result);
                ws.convertAndSend(Topics.memory(body.userId()), Map.of("courseId", body.courseId(), "changed", true));
                trace.ok(runId, "done", System.currentTimeMillis() - t0, "Tamamlandi");
            } catch (Exception e) {
                log.error("Agent run {} failed", runId, e);
                trace.emit(runId, "error", System.currentTimeMillis() - t0, e.getMessage(), false);
                ws.convertAndSend(Topics.result(body.roomId()), Map.of("runId", runId, "error", "Agent calisamadi, tekrar dene."));
            }
        });
        return new RunResponse(runId);
    }

    @GetMapping("/runs/{runId}/trace")
    public List<TraceDto> trace(@PathVariable String runId) {
        return logs.findByRunIdOrderByCreatedAtAsc(runId).stream().map(TraceDto::of).toList();
    }

    private static String stripDataUrl(String s) {
        int comma = s.indexOf(',');
        return s.startsWith("data:") && comma > 0 ? s.substring(comma + 1) : s;
    }
}
