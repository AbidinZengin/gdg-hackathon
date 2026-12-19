package com.gdg.notebook.controller;

import com.gdg.notebook.service.DeletionService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {

    private final DeletionService deletionService;

    public DocumentController(DeletionService deletionService) {
        this.deletionService = deletionService;
    }

    /** PDF'i ve ondan olusan sayfalari (uzerlerindeki cizimlerle) kalici olarak siler. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        deletionService.deleteDocument(id);
    }
}
