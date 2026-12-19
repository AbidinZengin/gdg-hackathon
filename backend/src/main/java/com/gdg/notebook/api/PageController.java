package com.gdg.notebook.api;

import com.gdg.notebook.api.dto.Dtos.PageDto;
import com.gdg.notebook.api.dto.Dtos.SaveStrokesRequest;
import com.gdg.notebook.persistence.repository.PageRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/pages")
public class PageController {

    private final PageRepository pages;

    public PageController(PageRepository pages) {
        this.pages = pages;
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public PageDto get(@PathVariable long id) {
        return pages.findById(id).map(PageDto::of).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    /** Sayfanin tum stroke'larini kaydeder (frontend Check oncesi ve aralikli cagirir). */
    @PutMapping("/{id}/strokes")
    @Transactional
    public PageDto saveStrokes(@PathVariable long id, @Valid @RequestBody SaveStrokesRequest body) {
        var page = pages.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        page.setStrokes(body.strokes());
        return PageDto.of(pages.save(page));
    }
}
