package com.gdg.notebook.memory;

import com.gdg.notebook.agent.*;
import com.gdg.notebook.persistence.entity.*;
import com.gdg.notebook.persistence.repository.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

/** MemoryPort'un gercek (MySQL) uygulamasi. Backend sorumlusunun ana isi. */
@Service
public class JpaMemoryPort implements MemoryPort {

    private final CourseRepository courses;
    private final CheatSheetItemRepository cheatSheet;
    private final MistakeRepository mistakes;
    private final ReviewRepository reviews;
    private final ProfileRepository profiles;
    private final PageRepository pages;
    private final ReviewPlanner planner;

    public JpaMemoryPort(CourseRepository courses, CheatSheetItemRepository cheatSheet, MistakeRepository mistakes,
                         ReviewRepository reviews, ProfileRepository profiles, PageRepository pages,
                         ReviewPlanner planner) {
        this.courses = courses;
        this.cheatSheet = cheatSheet;
        this.mistakes = mistakes;
        this.reviews = reviews;
        this.profiles = profiles;
        this.pages = pages;
        this.planner = planner;
    }

    @Override
    @Transactional(readOnly = true)
    public List<MemoryHit> search(long courseId, String query) {
        String q = query == null ? "" : query.trim();
        List<MemoryHit> hits = new ArrayList<>();
        List<CheatSheetItem> items = q.isEmpty()
                ? cheatSheet.findByCourseIdOrderByKindAscUpdatedAtDesc(courseId)
                : cheatSheet.search(courseId, q);
        items.stream().limit(8).forEach(c -> hits.add(toHit(c)));
        List<Mistake> ms = q.isEmpty()
                ? mistakes.findByCourseIdOrderBySeverityDescLastSeenDesc(courseId)
                : mistakes.search(courseId, q);
        ms.stream().limit(8).forEach(m -> hits.add(toHit(m)));
        return hits;
    }

    @Override
    @Transactional
    public MemoryHit upsertCheatSheet(long courseId, CheatSheetDraft d) {
        CheatSheetItem item = cheatSheet
                .findFirstByCourseIdAndKindAndTitleIgnoreCase(courseId, d.kind(), d.title())
                .orElseGet(() -> new CheatSheetItem(course(courseId), d.kind(), d.title(), null, null));
        item.setContent(d.content());
        item.setLatex(d.latex());
        if (d.sourcePageId() != null) {
            item.setSourcePage(pages.getReferenceById(d.sourcePageId()));
        }
        return toHit(cheatSheet.save(item));
    }

    @Override
    @Transactional
    public MemoryHit logMistake(long courseId, MistakeDraft d) {
        Mistake m = mistakes.findByCourseIdAndKindAndConceptIgnoreCase(courseId, d.kind(), d.concept())
                .map(existing -> {
                    existing.registerRepeat(d.rootCause(), d.assisted());
                    return existing;
                })
                .orElseGet(() -> {
                    Mistake created = new Mistake(course(courseId), d.kind(), d.concept(), d.rootCause(), d.foundational());
                    created.setAssisted(d.assisted());
                    return created;
                });
        m = mistakes.save(m);
        if (!reviews.existsByMistakeId(m.getId())) {
            // Soru null: scheduler zamani gelince agent'a urettirir.
            reviews.save(new Review(m, null, planner.dueFor(1)));
        }
        return toHit(m);
    }

    @Override
    @Transactional
    public void scheduleReview(long mistakeId, String question) {
        Mistake m = mistakes.findById(mistakeId).orElseThrow(() -> new NoSuchElementException("mistake " + mistakeId));
        Review r = reviews.findFirstByMistakeId(mistakeId)
                .orElseGet(() -> new Review(m, null, planner.dueFor(1)));
        r.setQuestion(question);
        reviews.save(r);
    }

    @Override
    @Transactional(readOnly = true)
    public UserProfileView profile(long userId) {
        Map<String, Object> prefs = profiles.findById(userId).map(Profile::getPreferences).orElse(Map.of());
        List<MemoryHit> top = mistakes.topForUser(userId, PageRequest.of(0, 5)).stream().map(this::toHit).toList();
        return new UserProfileView(userId, prefs, top);
    }

    private Course course(long id) {
        return courses.findById(id).orElseThrow(() -> new NoSuchElementException("course " + id));
    }

    private MemoryHit toHit(CheatSheetItem c) {
        String content = c.getLatex() != null ? c.getLatex() + " | " + c.getContent() : c.getContent();
        return new MemoryHit("CHEATSHEET_" + c.getKind(), c.getId(), c.getTitle(), content, null);
    }

    private MemoryHit toHit(Mistake m) {
        return new MemoryHit("MISTAKE_" + m.getKind(), m.getId(), m.getConcept(), m.getRootCause(), m.getCount());
    }
}
