package com.gdg.notebook.service;

import com.gdg.notebook.agent.*;
import com.gdg.notebook.entity.*;
import com.gdg.notebook.repository.*;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Hafiza: MemoryPort'un MySQL uygulamasi. AI paketi hafizaya yalnizca bu sinif uzerinden erisir. */
@Service
public class MemoryService implements MemoryPort {

    private static final int LIMIT = 8;

    private final CheatSheetItemRepository cheatSheet;
    private final MistakeRepository mistakes;
    private final PageRepository pages;
    private final UserService userService;
    private final LibraryService libraryService;
    private final ReviewService reviewService;

    public MemoryService(CheatSheetItemRepository cheatSheet, MistakeRepository mistakes, PageRepository pages,
                         UserService userService, LibraryService libraryService, ReviewService reviewService) {
        this.cheatSheet = cheatSheet;
        this.mistakes = mistakes;
        this.pages = pages;
        this.userService = userService;
        this.libraryService = libraryService;
        this.reviewService = reviewService;
    }

    @Override
    @Transactional(readOnly = true)
    public List<MemoryHit> search(long userId, long notebookId, String query) {
        String q = query == null ? "" : query.trim();
        List<MemoryHit> hits = new ArrayList<>();
        if (q.isEmpty()) {
            cheatSheet.findByNotebookIdOrderByKindAscUpdatedAtDesc(notebookId).stream().limit(LIMIT)
                    .forEach(c -> hits.add(toHit(c)));
            mistakes.findByUserIdOrderBySeverityDescLastSeenDesc(userId, PageRequest.of(0, LIMIT))
                    .forEach(m -> hits.add(toHit(m)));
            return hits;
        }
        // Once bu defter, bir sey yoksa kullanicinin diger defterleri
        List<CheatSheetItem> local = cheatSheet.searchInNotebook(notebookId, q);
        List<CheatSheetItem> items = !local.isEmpty() ? local : cheatSheet.searchInOtherNotebooks(userId, notebookId, q);
        items.stream().limit(LIMIT).forEach(c -> hits.add(toHit(c)));
        mistakes.search(userId, q).stream().limit(LIMIT).forEach(m -> hits.add(toHit(m)));
        return hits;
    }

    @Override
    @Transactional
    public MemoryHit upsertCheatSheet(long userId, long notebookId, CheatSheetDraft d) {
        CheatSheetItem item = cheatSheet
                .findFirstByNotebookIdAndKindAndTitleIgnoreCase(notebookId, d.kind(), d.title())
                .orElseGet(() -> new CheatSheetItem(userService.find(userId), libraryService.findNotebook(notebookId),
                        d.kind(), d.title(), null, null));
        item.setContent(d.content());
        item.setLatex(d.latex());
        if (d.sourcePageId() != null) {
            item.setSourcePage(pages.getReferenceById(d.sourcePageId()));
        }
        return toHit(cheatSheet.save(item));
    }

    @Override
    @Transactional
    public MemoryHit logMistake(long userId, MistakeDraft d) {
        var existing = mistakes.findByUserIdAndKindAndConceptIgnoreCase(userId, d.kind(), d.concept());
        Mistake m = existing.orElseGet(() ->
                new Mistake(userService.find(userId), d.kind(), d.concept(), d.rootCause(), d.weight()));
        reviewService.registerOccurrence(m, d.rootCause(), d.weight(), existing.isEmpty());
        return toHit(mistakes.save(m));
    }

    @Override
    @Transactional
    public void setReviewQuestion(long mistakeId, String question) {
        mistakes.findById(mistakeId).ifPresent(m -> m.setReviewQuestion(question));
    }

    @Override
    @Transactional(readOnly = true)
    public UserProfileView profile(long userId) {
        User u = userService.find(userId);
        List<MemoryHit> top = mistakes.findByUserIdOrderBySeverityDescLastSeenDesc(userId, PageRequest.of(0, 5))
                .stream().map(this::toHit).toList();
        return new UserProfileView(userId, u.getLanguage(), u.getLevel(), u.getFeedbackStyle(),
                u.getStyleProfile() == null ? Map.of() : new HashMap<>(u.getStyleProfile()),
                u.getCalibratedAt() != null, top);
    }

    @Override
    @Transactional
    public void updateStyleProfile(long userId, Map<String, Object> styleProfile) {
        userService.find(userId).setStyleProfile(new HashMap<>(styleProfile));
    }

    private MemoryHit toHit(CheatSheetItem c) {
        String content = c.getLatex() != null ? c.getLatex() + " | " + c.getContent() : c.getContent();
        return new MemoryHit("CHEATSHEET_" + c.getKind(), c.getId(), c.getTitle(), content, null, c.getNotebook().getTitle());
    }

    private MemoryHit toHit(Mistake m) {
        return new MemoryHit("MISTAKE_" + m.getKind(), m.getId(), m.getConcept(), m.getRootCause(), m.getCount(), null);
    }
}
