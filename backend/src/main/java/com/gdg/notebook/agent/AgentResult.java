package com.gdg.notebook.agent;

import java.util.List;

/**
 * Orkestratorun sonucu. Backend bunu kaydeder: reading -> Page.reading,
 * items/suggestion/steps -> Annotation. Frontend'e /topic/page/{pageId}/result ile gider.
 */
public record AgentResult(
        String runId,
        AgentMode mode,
        List<ReadingLine> reading,
        List<FeedbackItem> items,
        Suggestion suggestion,
        List<SolutionStep> steps
) {
    public enum FeedbackType { ERROR, MISSING, EXTRA, ALTERNATIVE }

    /** confidence 0..1. Dusuk guvenli satirlara hata yazilmaz. */
    public record ReadingLine(int line, String text, String latex, double confidence) {}

    /** mistakeId: ERROR/MISSING ise MemoryPort.logMistake'ten donen kayit. */
    public record FeedbackItem(FeedbackType type, int line, String text, String latex, Long mistakeId) {}

    public record Suggestion(int line, String text, String latex) {}

    public record SolutionStep(int index, int line, String latex, String reason) {}
}
