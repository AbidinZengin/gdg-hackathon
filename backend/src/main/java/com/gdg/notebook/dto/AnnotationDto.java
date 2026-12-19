package com.gdg.notebook.dto;

import com.gdg.notebook.entity.Annotation;
import com.gdg.notebook.entity.AnnotationStatus;
import com.gdg.notebook.entity.AnnotationType;

public record AnnotationDto(long id, String runId, int line, AnnotationType type, String text, String latex,
                            AnnotationStatus status, Long mistakeId) {
    public static AnnotationDto of(Annotation a) {
        return new AnnotationDto(a.getId(), a.getRunId(), a.getLine(), a.getType(), a.getText(), a.getLatex(),
                a.getStatus(), a.getMistake() == null ? null : a.getMistake().getId());
    }
}
