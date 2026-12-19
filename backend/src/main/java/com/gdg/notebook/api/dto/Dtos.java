package com.gdg.notebook.api.dto;

import com.gdg.notebook.agent.AgentMode;
import com.gdg.notebook.agent.AgentRequest;
import com.gdg.notebook.persistence.entity.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/** REST istek/cevap kayitlari. Entity'ler disari acilmaz, sadece bunlar. */
public final class Dtos {
    private Dtos() {}

    public record DemoLoginResponse(long userId, String name) {}

    public record CourseDto(long id, String name) {
        public static CourseDto of(Course c) { return new CourseDto(c.getId(), c.getName()); }
    }

    public record CheatSheetItemDto(long id, CheatSheetKind kind, String title, String content, String latex, Instant updatedAt) {
        public static CheatSheetItemDto of(CheatSheetItem c) {
            return new CheatSheetItemDto(c.getId(), c.getKind(), c.getTitle(), c.getContent(), c.getLatex(), c.getUpdatedAt());
        }
    }

    public record MistakeDto(long id, MistakeKind kind, String concept, String rootCause, int count,
                             int severity, boolean assisted, Instant lastSeen) {
        public static MistakeDto of(Mistake m) {
            return new MistakeDto(m.getId(), m.getKind(), m.getConcept(), m.getRootCause(), m.getCount(),
                    m.getSeverity(), m.isAssisted(), m.getLastSeen());
        }
    }

    public record ReviewDto(long id, long mistakeId, String concept, String courseName, String question, int box, Instant dueAt) {
        public static ReviewDto of(Review r) {
            Mistake m = r.getMistake();
            return new ReviewDto(r.getId(), m.getId(), m.getConcept(), m.getCourse().getName(),
                    r.getQuestion(), r.getBox(), r.getDueAt());
        }
    }

    public record PageDto(long id, long courseId, String title, List<Map<String, Object>> strokes, Instant updatedAt) {
        public static PageDto of(Page p) {
            return new PageDto(p.getId(), p.getCourse().getId(), p.getTitle(), p.getStrokes(), p.getUpdatedAt());
        }
    }

    public record CreatePageRequest(String title) {}

    public record SaveStrokesRequest(@NotNull List<Map<String, Object>> strokes) {}

    public record RunRequest(
            @NotNull Long userId,
            @NotNull Long courseId,
            @NotBlank String roomId,
            @NotNull AgentMode mode,
            @NotBlank String imageBase64,
            AgentRequest.LineBox lastLineBox) {}

    public record RunResponse(String runId) {}

    public record ReviewAnswerRequest(@NotNull ReviewResult result) {}

    public record TraceDto(String tool, long durationMs, String summary, LogStatus status, Instant createdAt) {
        public static TraceDto of(AgentLog l) {
            return new TraceDto(l.getTool(), l.getDurationMs(), l.getSummary(), l.getStatus(), l.getCreatedAt());
        }
    }
}
