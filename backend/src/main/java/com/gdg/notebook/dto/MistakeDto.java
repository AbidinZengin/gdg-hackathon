package com.gdg.notebook.dto;

import com.gdg.notebook.entity.Mistake;
import com.gdg.notebook.entity.MistakeKind;

import java.time.Instant;

public record MistakeDto(long id, MistakeKind kind, String concept, String rootCause, int count, int weight,
                         int severity, Instant lastSeen, int reviewStep, Instant nextReviewAt,
                         String reviewQuestion, Instant learnedAt) {
    public static MistakeDto of(Mistake m) {
        return new MistakeDto(m.getId(), m.getKind(), m.getConcept(), m.getRootCause(), m.getCount(), m.getWeight(),
                m.getSeverity(), m.getLastSeen(), m.getReviewStep(), m.getNextReviewAt(),
                m.getReviewQuestion(), m.getLearnedAt());
    }
}
