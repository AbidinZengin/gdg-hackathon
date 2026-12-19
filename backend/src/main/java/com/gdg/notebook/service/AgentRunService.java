package com.gdg.notebook.service;

import com.gdg.notebook.agent.*;
import com.gdg.notebook.config.Topics;
import com.gdg.notebook.dto.AnnotationDto;
import com.gdg.notebook.dto.RunRequest;
import com.gdg.notebook.entity.Drawing;
import com.gdg.notebook.entity.DrawingType;
import com.gdg.notebook.entity.Page;
import com.gdg.notebook.repository.DrawingRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;

/**
 * Agent calismasini baslatir: runId hemen doner, agent arka planda yurur.
 * Sonuc kaydedilir (okuma + notlar) ve /topic/page/{pageId}/result ile yayinlanir.
 */
@Service
public class AgentRunService {

    private static final Logger log = LoggerFactory.getLogger(AgentRunService.class);

    private final AgentOrchestrator orchestrator;
    private final TraceService traces;
    private final PageService pageService;
    private final DrawingRepository drawings;
    private final AnnotationService annotationService;
    private final SimpMessagingTemplate ws;
    private final TransactionTemplate tx;
    private final ExecutorService executor;

    public AgentRunService(AgentOrchestrator orchestrator, TraceService traces, PageService pageService,
                           DrawingRepository drawings, AnnotationService annotationService,
                           SimpMessagingTemplate ws, TransactionTemplate tx, ExecutorService agentExecutor) {
        this.orchestrator = orchestrator;
        this.traces = traces;
        this.pageService = pageService;
        this.drawings = drawings;
        this.annotationService = annotationService;
        this.ws = ws;
        this.tx = tx;
        this.executor = agentExecutor;
    }

    public String start(RunRequest body) {
        String runId = UUID.randomUUID().toString();
        AgentRequest req = tx.execute(s -> {
            Page page = pageService.find(body.pageId());
            List<AgentRequest.TextBlock> texts = drawings.findByPageIdAndDeletedAtIsNullOrderBySeqAsc(page.getId()).stream()
                    .filter(d -> d.getType() == DrawingType.TEXT)
                    .map(d -> new AgentRequest.TextBlock(d.getLineFrom(), textOf(d)))
                    .toList();
            return new AgentRequest(runId, body.userId(), page.getNotebook().getId(), page.getId(), body.mode(),
                    stripDataUrl(body.imageBase64()), texts, page.getPdfText(), body.lastLineBox());
        });
        TraceSink trace = traces.sink(runId, body.userId(), body.pageId(), body.mode().name(), Topics.trace(body.pageId()));
        executor.submit(() -> execute(req, trace));
        return runId;
    }

    private void execute(AgentRequest req, TraceSink trace) {
        long t0 = System.currentTimeMillis();
        try {
            AgentResult result = orchestrator.run(req, trace);
            List<AnnotationDto> saved = annotationService.saveResult(req.pageId(), result);
            ws.convertAndSend(Topics.result(req.pageId()), Map.of(
                    "runId", req.runId(), "mode", req.mode().name(), "annotations", saved));
            ws.convertAndSend(Topics.memory(req.userId()), Map.of("notebookId", req.notebookId(), "changed", true));
            trace.ok("done", System.currentTimeMillis() - t0, "Tamamlandi");
        } catch (Exception e) {
            log.error("Agent run {} failed", req.runId(), e);
            trace.emit("error", System.currentTimeMillis() - t0, String.valueOf(e.getMessage()), false);
            ws.convertAndSend(Topics.result(req.pageId()),
                    Map.of("runId", req.runId(), "error", "Agent calisamadi, tekrar dene."));
        }
    }

    private static String textOf(Drawing d) {
        Object t = d.getData().get("text");
        return t == null ? "" : t.toString();
    }

    private static String stripDataUrl(String s) {
        int comma = s.indexOf(',');
        return s.startsWith("data:") && comma > 0 ? s.substring(comma + 1) : s;
    }
}
