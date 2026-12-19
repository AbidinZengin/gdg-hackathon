package com.gdg.notebook.scheduler;

import com.gdg.notebook.agent.AgentOrchestrator;
import com.gdg.notebook.agent.MemoryHit;
import com.gdg.notebook.api.dto.Dtos.ReviewDto;
import com.gdg.notebook.persistence.entity.Mistake;
import com.gdg.notebook.persistence.entity.Review;
import com.gdg.notebook.persistence.repository.ReviewRepository;
import com.gdg.notebook.ws.Topics;
import com.gdg.notebook.ws.TraceService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.UUID;

/**
 * Zamani gelen tekrar kartlarini bulur. Sorusu yoksa agent'a urettirir, sonra kullaniciya
 * /topic/user/{userId}/reviews uzerinden kart olarak yollar.
 */
@Component
public class ReviewScheduler {

    private static final Logger log = LoggerFactory.getLogger(ReviewScheduler.class);

    private final ReviewRepository reviews;
    private final AgentOrchestrator orchestrator;
    private final TraceService traces;
    private final SimpMessagingTemplate ws;

    public ReviewScheduler(ReviewRepository reviews, AgentOrchestrator orchestrator, TraceService traces,
                           SimpMessagingTemplate ws) {
        this.reviews = reviews;
        this.orchestrator = orchestrator;
        this.traces = traces;
        this.ws = ws;
    }

    @Scheduled(fixedDelayString = "${app.review.poll-ms:30000}", initialDelay = 10000)
    public void dispatchDueReviews() {
        for (Review r : reviews.findDueUnnotified(Instant.now())) {
            Mistake m = r.getMistake();
            long userId = m.getCourse().getUser().getId();
            try {
                if (r.getQuestion() == null) {
                    var hit = new MemoryHit("MISTAKE_" + m.getKind(), m.getId(), m.getConcept(), m.getRootCause(), m.getCount());
                    var trace = traces.sinkFor("/topic/user/" + userId + "/trace");
                    r.setQuestion(orchestrator.makeReviewQuestion(hit, trace));
                }
                r.setNotifiedAt(Instant.now());
                reviews.save(r);
                ws.convertAndSend(Topics.reviews(userId), ReviewDto.of(r));
            } catch (Exception e) {
                log.warn("Review {} could not be dispatched: {}", r.getId(), e.getMessage());
            }
        }
    }
}
