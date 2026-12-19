package com.gdg.notebook.service;

import com.gdg.notebook.agent.AgentResult;
import com.gdg.notebook.dto.AnnotationDto;
import com.gdg.notebook.entity.*;
import com.gdg.notebook.repository.AnnotationRepository;
import com.gdg.notebook.repository.MistakeRepository;
import com.gdg.notebook.repository.PageRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Agent sonucunu sayfaya kaydeder (okuma + notlar) ve notlarin durumunu yonetir. */
@Service
public class AnnotationService {

    private final AnnotationRepository annotations;
    private final PageRepository pages;
    private final MistakeRepository mistakes;

    public AnnotationService(AnnotationRepository annotations, PageRepository pages, MistakeRepository mistakes) {
        this.annotations = annotations;
        this.pages = pages;
        this.mistakes = mistakes;
    }

    /** reading -> Page.reading, items/suggestion/steps -> Annotation. Kaydedilen notlari doner. */
    @Transactional
    public List<AnnotationDto> saveResult(long pageId, AgentResult r) {
        Page page = pages.findById(pageId).orElseThrow();
        if (r.reading() != null && !r.reading().isEmpty()) {
            List<Map<String, Object>> lines = new ArrayList<>();
            for (AgentResult.ReadingLine l : r.reading()) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("line", l.line());
                m.put("text", l.text());
                m.put("latex", l.latex());
                m.put("confidence", l.confidence());
                lines.add(m);
            }
            page.setReading(lines);
            page.setReadAt(Instant.now());
        }

        List<Annotation> saved = new ArrayList<>();
        if (r.items() != null) {
            for (AgentResult.FeedbackItem i : r.items()) {
                Mistake m = i.mistakeId() == null ? null : mistakes.getReferenceById(i.mistakeId());
                saved.add(new Annotation(page, r.runId(), m, i.line(), AnnotationType.valueOf(i.type().name()), i.text(), i.latex()));
            }
        }
        if (r.suggestion() != null) {
            var s = r.suggestion();
            saved.add(new Annotation(page, r.runId(), null, s.line(), AnnotationType.SUGGESTION, s.text(), s.latex()));
        }
        if (r.steps() != null) {
            for (AgentResult.SolutionStep s : r.steps()) {
                saved.add(new Annotation(page, r.runId(), null, s.line(), AnnotationType.STEP, s.reason(), s.latex()));
            }
        }
        return annotations.saveAll(saved).stream().map(AnnotationDto::of).toList();
    }

    @Transactional
    public AnnotationDto setStatus(long annotationId, AnnotationStatus status) {
        Annotation a = annotations.findById(annotationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "annotation"));
        a.setStatus(status);
        return AnnotationDto.of(a);
    }
}
