package com.gdg.notebook.api;

import com.gdg.notebook.api.dto.Dtos.ReviewAnswerRequest;
import com.gdg.notebook.api.dto.Dtos.ReviewDto;
import com.gdg.notebook.memory.ReviewPlanner;
import com.gdg.notebook.persistence.repository.ReviewRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {

    private static final ZoneId TR = ZoneId.of("Europe/Istanbul");

    private final ReviewRepository reviews;
    private final ReviewPlanner planner;

    public ReviewController(ReviewRepository reviews, ReviewPlanner planner) {
        this.reviews = reviews;
        this.planner = planner;
    }

    /** "Bugun tekrar et" karti: bugun sonuna kadar zamani gelenler, onem sirasina gore. */
    @GetMapping("/today")
    public List<ReviewDto> today(@RequestParam long userId) {
        Instant endOfDay = LocalDate.now(TR).plusDays(1).atStartOfDay(TR).toInstant();
        return reviews.findDueForUser(userId, endOfDay).stream().map(ReviewDto::of).toList();
    }

    /**
     * Cevap sonucu. Simdilik sonuc (CORRECT/WRONG) istemciden gelir; AI tarafi hazir olunca
     * frontend once /api/agent/run CHECK calistirip sonucu buraya yollar.
     */
    @PostMapping("/{id}/answer")
    @Transactional
    public ReviewDto answer(@PathVariable long id, @Valid @RequestBody ReviewAnswerRequest body) {
        var review = reviews.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        planner.applyAnswer(review, body.result());
        return ReviewDto.of(review);
    }
}
