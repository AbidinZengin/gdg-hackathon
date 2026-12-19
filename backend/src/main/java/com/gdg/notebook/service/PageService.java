package com.gdg.notebook.service;

import com.gdg.notebook.dto.*;
import com.gdg.notebook.entity.*;
import com.gdg.notebook.repository.AnnotationRepository;
import com.gdg.notebook.repository.DrawingRepository;
import com.gdg.notebook.repository.PageRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

@Service
public class PageService {

    private final PageRepository pages;
    private final DrawingRepository drawings;
    private final AnnotationRepository annotations;
    private final LibraryService libraryService;

    public PageService(PageRepository pages, DrawingRepository drawings, AnnotationRepository annotations,
                       LibraryService libraryService) {
        this.pages = pages;
        this.drawings = drawings;
        this.annotations = annotations;
        this.libraryService = libraryService;
    }

    public Page find(long pageId) {
        return pages.findById(pageId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "page"));
    }

    @Transactional(readOnly = true)
    public List<PageSummaryDto> pagesOf(long notebookId) {
        return pages.findByNotebookIdOrderByPageNoAsc(notebookId).stream().map(PageSummaryDto::of).toList();
    }

    @Transactional
    public PageSummaryDto createBlankPage(long notebookId, PageBackground background) {
        Notebook n = libraryService.findNotebook(notebookId);
        Page p = new Page(n, pages.maxPageNo(notebookId) + 1, PageKind.BLANK);
        if (background != null) p.setBackground(background);
        return PageSummaryDto.of(pages.save(p));
    }

    /** Sayfa acilinca: sayfa bilgisi + gorunen cizimler + gorunen agent notlari. */
    @Transactional(readOnly = true)
    public PageDto open(long pageId) {
        Page p = find(pageId);
        String bg = p.getKind() == PageKind.PDF ? "/api/pages/" + p.getId() + "/background" : null;
        return new PageDto(p.getId(), p.getNotebook().getId(), p.getPageNo(), p.getKind(), p.getBackground(), bg,
                drawings.findByPageIdAndDeletedAtIsNullOrderBySeqAsc(pageId).stream().map(DrawingDto::of).toList(),
                annotations.findByPageIdAndStatusNotOrderByLineAscIdAsc(pageId, AnnotationStatus.DISMISSED)
                        .stream().map(AnnotationDto::of).toList());
    }

    /** PDF sayfasinin arka plan goruntusu. */
    @Transactional(readOnly = true)
    public Path backgroundFile(long pageId) {
        Page p = find(pageId);
        if (p.getPdfImagePath() == null || !Files.exists(Path.of(p.getPdfImagePath()))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "background");
        }
        return Path.of(p.getPdfImagePath());
    }
}
