package com.gdg.notebook.controller;

import com.gdg.notebook.dto.*;
import com.gdg.notebook.service.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/notebooks")
public class NotebookController {

    private final LibraryService libraryService;
    private final PageService pageService;
    private final CheatSheetService cheatSheetService;
    private final DocumentService documentService;

    private final DeletionService deletionService;

    public NotebookController(LibraryService libraryService, PageService pageService,
                              CheatSheetService cheatSheetService, DocumentService documentService,
                              DeletionService deletionService) {
        this.libraryService = libraryService;
        this.pageService = pageService;
        this.cheatSheetService = cheatSheetService;
        this.documentService = documentService;
        this.deletionService = deletionService;
    }

    /** Defteri (sayfalar, cizimler, PDF'ler, cheat sheet) kalici olarak siler. Hata kayitlari kalir. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        deletionService.deleteNotebook(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public NotebookDto create(@Valid @RequestBody CreateNotebookRequest body) {
        return libraryService.createNotebook(body);
    }

    /** Yeniden adlandirma, aciklama ve tasima. */
    @PatchMapping("/{id}")
    public NotebookDto update(@PathVariable long id, @RequestBody UpdateNotebookRequest body) {
        return libraryService.updateNotebook(id, body);
    }

    @GetMapping("/{id}/pages")
    public List<PageSummaryDto> pages(@PathVariable long id) {
        return pageService.pagesOf(id);
    }

    @PostMapping("/{id}/pages")
    @ResponseStatus(HttpStatus.CREATED)
    public PageSummaryDto createPage(@PathVariable long id, @RequestBody(required = false) CreatePageRequest body) {
        return pageService.createBlankPage(id, body == null ? null : body.background());
    }

    @GetMapping("/{id}/cheatsheet")
    public List<CheatSheetItemDto> cheatSheet(@PathVariable long id) {
        return cheatSheetService.ofNotebook(id);
    }

    @GetMapping("/{id}/documents")
    public List<DocumentDto> documents(@PathVariable long id) {
        return documentService.documentsOf(id);
    }

    /** PDF yukleme. Sayfalar arka planda islenip deftere eklenir; bitince /topic/user/{userId}/memory bildirimi gelir. */
    @PostMapping(value = "/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.ACCEPTED)
    public DocumentDto upload(@PathVariable long id, @RequestParam long userId, @RequestParam("file") MultipartFile file) {
        return documentService.upload(userId, id, file);
    }
}
