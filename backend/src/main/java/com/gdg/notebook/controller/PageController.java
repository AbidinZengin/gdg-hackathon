package com.gdg.notebook.controller;

import com.gdg.notebook.dto.PageDto;
import com.gdg.notebook.service.PageService;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/pages")
public class PageController {

    private final PageService pageService;

    public PageController(PageService pageService) {
        this.pageService = pageService;
    }

    /** Sayfa + gorunen cizimler + gorunen agent notlari. */
    @GetMapping("/{id}")
    public PageDto open(@PathVariable long id) {
        return pageService.open(id);
    }

    /** PDF sayfasinin arka plan goruntusu. */
    @GetMapping("/{id}/background")
    public ResponseEntity<Resource> background(@PathVariable long id) {
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG)
                .body(new FileSystemResource(pageService.backgroundFile(id)));
    }
}
