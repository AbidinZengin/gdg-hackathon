package com.gdg.notebook.agent;

import java.util.List;

/** Frontend'e /topic/room/{roomId}/result uzerinden giden sonuc. TEAM_PLAN 4.5 ile birebir. */
public record AgentResult(
        String runId,
        AgentMode mode,
        List<FeedbackItem> items,
        Suggestion suggestion,
        List<SolutionStep> steps
) {
    public enum FeedbackType { ERROR, MISSING, EXTRA, ALTERNATIVE }

    public record FeedbackItem(FeedbackType type, Integer line, String text, MemoryRef memoryRef) {}

    /** kind: MISTAKE veya CHEATSHEET; count: hata kacinci kez yapildi. */
    public record MemoryRef(String kind, Long id, Integer count) {}

    public record Suggestion(String text, String latex) {}

    public record SolutionStep(int index, String latex, String reason) {}
}
