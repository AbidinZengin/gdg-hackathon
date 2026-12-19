package com.gdg.notebook.memory;

import com.gdg.notebook.persistence.entity.Mistake;
import com.gdg.notebook.persistence.entity.Review;
import com.gdg.notebook.persistence.entity.ReviewResult;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/** Leitner kutulari: 1, 2, 4, 7, 15 (gun veya demo icin dakika). */
@Component
public class ReviewPlanner {

    private static final int[] INTERVALS = {1, 2, 4, 7, 15};
    public static final int MAX_BOX = INTERVALS.length;

    private final boolean minutes;

    public ReviewPlanner(@Value("${app.review.unit:DAYS}") String unit) {
        this.minutes = "MINUTES".equalsIgnoreCase(unit);
    }

    public Instant dueFor(int box) {
        int n = INTERVALS[Math.max(1, Math.min(box, MAX_BOX)) - 1];
        return Instant.now().plus(minutes ? Duration.ofMinutes(n) : Duration.ofDays(n));
    }

    /** Cevaba gore kutuyu ilerletir/sifirlar ve hatanin onem derecesini gunceller. */
    public void applyAnswer(Review review, ReviewResult result) {
        int box = result == ReviewResult.CORRECT ? Math.min(review.getBox() + 1, MAX_BOX) : 1;
        review.setBox(box);
        review.setLastResult(result);
        review.setDueAt(dueFor(box));
        review.setNotifiedAt(null);
        review.setQuestion(null); // bir sonraki sefer yeni soru uretilsin

        Mistake m = review.getMistake();
        int base = m.getCount() * (m.isFoundational() ? 2 : 1);
        m.setSeverity(Math.max(0, base - (box - 1)));
    }
}
