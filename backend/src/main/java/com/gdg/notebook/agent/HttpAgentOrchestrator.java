package com.gdg.notebook.agent;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

/**
 * Gercek AgentOrchestrator uygulamasi: Python (Claude Haiku 5.5 + SymPy) agent servisine baglanir.
 * .env icinde APP_AGENT_MOCK=false yapildiginda MockAgentOrchestrator yerine otomatik devreye girer.
 */
@Component
@ConditionalOnProperty(name = "app.agent.mock", havingValue = "false")
public class HttpAgentOrchestrator implements AgentOrchestrator {

    private final MemoryPort memory;
    private final ActiveTraceRegistry traces;
    private final ObjectMapper mapper;
    private final HttpClient http;
    private final String agentBaseUrl;
    private final String internalToken;
    private final Duration requestTimeout;

    public HttpAgentOrchestrator(
            MemoryPort memory,
            ActiveTraceRegistry traces,
            ObjectMapper mapper,
            @Value("${app.agent.url:http://localhost:8001}") String agentBaseUrl,
            @Value("${app.agent.internal-token:gdg-internal-agent-bridge}") String internalToken,
            @Value("${app.agent.timeout-seconds:90}") long timeoutSeconds) {
        this.memory = memory;
        this.traces = traces;
        this.mapper = mapper;
        this.agentBaseUrl = agentBaseUrl.endsWith("/")
                ? agentBaseUrl.substring(0, agentBaseUrl.length() - 1)
                : agentBaseUrl;
        this.internalToken = internalToken;
        this.requestTimeout = Duration.ofSeconds(Math.max(15L, timeoutSeconds));
        this.http = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    @Override
    public AgentResult run(AgentRequest request, TraceSink trace) {
        traces.register(request.runId(), trace);
        try {
            UserProfileView profile = memory.profile(request.userId());
            RunPayload payload = new RunPayload(
                    request.runId(),
                    request.userId(),
                    request.notebookId(),
                    request.pageId(),
                    request.mode(),
                    request.imageBase64(),
                    request.textBlocks(),
                    request.pdfText(),
                    request.lastLineBox(),
                    profile);
            return postJson("/agent/run", payload, AgentResult.class);
        } finally {
            traces.unregister(request.runId());
        }
    }

    @Override
    public String makeReviewQuestion(long userId, MemoryHit mistake, TraceSink trace) {
        String runId = UUID.randomUUID().toString();
        traces.register(runId, trace);
        try {
            UserProfileView profile = memory.profile(userId);
            ReviewPayload payload = new ReviewPayload(runId, userId, mistake, profile);
            ReviewReply reply = postJson("/agent/review-question", payload, ReviewReply.class);
            if (reply == null || reply.question() == null || reply.question().isBlank()) {
                throw new IllegalStateException("Agent bos tekrar sorusu dondurdu");
            }
            return reply.question();
        } finally {
            traces.unregister(runId);
        }
    }

    private <T> T postJson(String path, Object body, Class<T> responseType) {
        try {
            String json = mapper.writeValueAsString(body);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(agentBaseUrl + path))
                    .timeout(requestTimeout)
                    .header("Content-Type", "application/json; charset=utf-8")
                    .header("X-Internal-Token", internalToken)
                    .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw new IllegalStateException(
                        "Python agent servisi HTTP " + resp.statusCode() + " dondu: " + resp.body());
            }
            return mapper.readValue(resp.body(), responseType);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Python agent istegi kesildi", e);
        } catch (IOException e) {
            throw new IllegalStateException("Python agent servisine ulasilamadi (" + agentBaseUrl + "): " + e.getMessage(), e);
        }
    }

    private record RunPayload(
            String runId,
            long userId,
            long notebookId,
            long pageId,
            AgentMode mode,
            String imageBase64,
            List<AgentRequest.TextBlock> textBlocks,
            String pdfText,
            AgentRequest.LineBox lastLineBox,
            UserProfileView userProfile) {}

    private record ReviewPayload(
            String runId,
            long userId,
            MemoryHit mistake,
            UserProfileView userProfile) {}

    private record ReviewReply(String question) {}
}
