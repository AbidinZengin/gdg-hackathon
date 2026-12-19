package com.gdg.notebook.controller;

import com.gdg.notebook.dto.CreateFolderRequest;
import com.gdg.notebook.dto.FolderDto;
import com.gdg.notebook.dto.UpdateFolderRequest;
import com.gdg.notebook.service.LibraryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/folders")
public class FolderController {

    private final LibraryService libraryService;

    public FolderController(LibraryService libraryService) {
        this.libraryService = libraryService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public FolderDto create(@Valid @RequestBody CreateFolderRequest body) {
        return libraryService.createFolder(body);
    }

    /** Yeniden adlandirma ve tasima. */
    @PatchMapping("/{id}")
    public FolderDto update(@PathVariable long id, @RequestBody UpdateFolderRequest body) {
        return libraryService.updateFolder(id, body);
    }
}
