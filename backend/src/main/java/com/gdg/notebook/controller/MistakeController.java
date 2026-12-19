package com.gdg.notebook.controller;

import com.gdg.notebook.dto.MistakeDto;
import com.gdg.notebook.dto.ReviewAnswerRequest;
import com.gdg.notebook.service.ReviewService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/mistakes")
public class MistakeController {

    private final ReviewService reviewService;

    public MistakeController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    /** Tekrar sorusunun sonucu: dogru -> bir sonraki araliga, yanlis -> 1 gune. */
    @PostMapping("/{id}/review")
    public MistakeDto review(@PathVariable long id, @Valid @RequestBody ReviewAnswerRequest body) {
        return reviewService.answer(id, body.correct());
    }
}
