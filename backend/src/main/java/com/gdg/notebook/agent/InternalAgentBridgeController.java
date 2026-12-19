package com.gdg.notebook.agent;

import com.gdg.notebook.entity.CheatSheetKind;
import com.gdg.notebook.entity.MistakeKind;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

/**
 * Yalnizca Python agent servisinin erisecegi dahili kopru uclari.
 * Nginx yalnizca /api ve /ws yonlendirir; ek olarak X-Internal-Token kontrolu yapilir.
 * Tum veritabani erisimi yalnizca MemoryPort uzerinden yurur.
 */
@RestController
@RequestMapping("/internal/agent")
public class InternalAgentBridgeController {

    private final MemoryPort memory;
    private final ActiveTraceRegistry traces;
    private final String internalToken;

    public InternalAgentBridgeController(
            MemoryPort memory,
            ActiveTraceRegistry traces,
            @Value("${app.agent.internal-token:gdg-internal-agent-bridge}") String internalToken) {
        this.memory = memory;
        this.traces = traces;
        this.internalToken = internalToken;
    }

    @PostMapping("/memory/search")
    public List<MemoryHit> search(
            @RequestHeader(value = "X-Internal-Token", required = false) String token,
            @RequestBody SearchRequest body) {
        verifyToken(token);
        return memory.search(body.userId(), body.notebookId(), body.query());
    }

    @PostMapping("/memory/mistake")
    public MemoryHit logMistake(
            @RequestHeader(value = "X-Internal-Token", required = false) String token,
            @RequestBody LogMistakeRequest body) {
        verifyToken(token);
        return memory.logMistake(
                body.userId(),
                new MistakeDraft(body.kind(), body.concept(), body.rootCause(), body.weight()));
    }

    @PostMapping("/memory/cheatsheet")
    public MemoryHit upsertCheatSheet(
            @RequestHeader(value = "X-Internal-Token", required = false) String token,
            @RequestBody UpsertCheatSheetRequest body) {
        verifyToken(token);
        return memory.upsertCheatSheet(
                body.userId(),
                body.notebookId(),
                new CheatSheetDraft(body.kind(), body.title(), body.content(), body.latex(), body.sourcePageId()));
    }

    @PostMapping("/memory/style-profile")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void updateStyleProfile(
            @RequestHeader(value = "X-Internal-Token", required = false) String token,
            @RequestBody StyleProfileRequest body) {
        verifyToken(token);
        memory.updateStyleProfile(body.userId(), body.styleProfile() == null ? Map.of() : body.styleProfile());
    }

    @PostMapping("/trace")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void emitTrace(
            @RequestHeader(value = "X-Internal-Token", required = false) String token,
            @RequestBody TraceEventRequest body) {
        verifyToken(token);
        traces.emit(body.runId(), body.tool(), body.durationMs(), body.summary(), body.ok());
    }

    private void verifyToken(String token) {
        if (internalToken != null && !internalToken.isBlank() && !internalToken.equals(token)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Gecersiz dahili token");
        }
    }

    public record SearchRequest(long userId, long notebookId, String query) {}

    public record LogMistakeRequest(long userId, MistakeKind kind, String concept, String rootCause, int weight) {}

    public record UpsertCheatSheetRequest(
            long userId,
            long notebookId,
            CheatSheetKind kind,
            String title,
            String content,
            String latex,
            Long sourcePageId) {}

    public record StyleProfileRequest(long userId, Map<String, Object> styleProfile) {}

    public record TraceEventRequest(String runId, String tool, long durationMs, String summary, boolean ok) {}
}
