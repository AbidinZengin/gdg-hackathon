package com.gdg.notebook.controller;

import com.gdg.notebook.dto.AnnotationDto;
import com.gdg.notebook.entity.AnnotationStatus;
import com.gdg.notebook.service.AnnotationService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/annotations")
public class AnnotationController {

    private final AnnotationService annotationService;

    public AnnotationController(AnnotationService annotationService) {
        this.annotationService = annotationService;
    }

    /** Kullanici notu kapatti (silinmez). */
    @PostMapping("/{id}/dismiss")
    public AnnotationDto dismiss(@PathVariable long id) {
        return annotationService.setStatus(id, AnnotationStatus.DISMISSED);
    }

    /** "Devam ettir" onerisi kabul edildi. */
    @PostMapping("/{id}/accept")
    public AnnotationDto accept(@PathVariable long id) {
        return annotationService.setStatus(id, AnnotationStatus.ACCEPTED);
    }
}
