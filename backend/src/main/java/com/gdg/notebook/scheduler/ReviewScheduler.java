package com.gdg.notebook.scheduler;

import com.gdg.notebook.agent.AgentOrchestrator;
import com.gdg.notebook.agent.MemoryHit;
import com.gdg.notebook.config.Topics;
import com.gdg.notebook.dto.MistakeDto;
import com.gdg.notebook.entity.Mistake;
import com.gdg.notebook.repository.MistakeRepository;
import com.gdg.notebook.service.TraceService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.UUID;

/**
 * Zamani gelen tekrarlari bulur (next_review_at <= simdi, bildirilmemis, ogrenilmemis).
 * Sorusu yoksa agent'a urettirir, /topic/user/{userId}/reviews ile kart olarak gonderir, notified_at'i doldurur.
 */
@Component
public class ReviewScheduler {

    private static final Logger log = LoggerFactory.getLogger(ReviewScheduler.class);

    private final MistakeRepository mistakes;
    private final AgentOrchestrator orchestrator;
    private final TraceService traces;
    private final SimpMessagingTemplate ws;

    public ReviewScheduler(MistakeRepository mistakes, AgentOrchestrator orchestrator, TraceService traces,
                           SimpMessagingTemplate ws) {
        this.mistakes = mistakes;
        this.orchestrator = orchestrator;
        this.traces = traces;
        this.ws = ws;
    }

    @Scheduled(fixedDelayString = "${app.review.poll-ms:60000}", initialDelay = 10000)
    public void dispatchDueReviews() {
        for (Mistake m : mistakes.findDueUnnotified(Instant.now())) {
            long userId = m.getUser().getId();
            try {
                if (m.getReviewQuestion() == null) {
                    var hit = new MemoryHit("MISTAKE_" + m.getKind(), m.getId(), m.getConcept(), m.getRootCause(), m.getCount(), null);
                    var trace = traces.sink(UUID.randomUUID().toString(), userId, null, "REVIEW", Topics.userTrace(userId));
                    m.setReviewQuestion(orchestrator.makeReviewQuestion(userId, hit, trace));
                }
                m.setNotifiedAt(Instant.now());
                mistakes.save(m);
                ws.convertAndSend(Topics.reviews(userId), MistakeDto.of(m));
            } catch (Exception e) {
                log.warn("Tekrar {} gonderilemedi: {}", m.getId(), e.getMessage());
            }
        }
    }
}
