package com.gdg.notebook.service;

import com.gdg.notebook.dto.MistakeDto;
import com.gdg.notebook.entity.Mistake;
import com.gdg.notebook.repository.MistakeRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

/**
 * Hata tekrar sureci: review_step 0..3 -> 1, 3, 7, 14 gun.
 * 14 gunluk tekrar da dogruysa ogrenildi. Yanlis cevap 1 gune doner.
 * app.review.unit=MINUTES ise araliklar dakika olur (demo icin).
 */
@Service
public class ReviewService {

    private static final int[] INTERVALS = {1, 3, 7, 14};
    private static final ZoneId TR = ZoneId.of("Europe/Istanbul");

    private final MistakeRepository mistakes;
    private final boolean minutes;

    public ReviewService(MistakeRepository mistakes, @Value("${app.review.unit:DAYS}") String unit) {
        this.mistakes = mistakes;
        this.minutes = "MINUTES".equalsIgnoreCase(unit);
    }

    /** Hata (yeniden) yapildiginda: sayac artar, weight guncellenir, tekrar sureci bastan baslar. */
    public void registerOccurrence(Mistake m, String rootCause, int weight, boolean isNew) {
        if (!isNew) {
            m.setCount(m.getCount() + 1);
        }
        if (rootCause != null) m.setRootCause(rootCause);
        m.setWeight(clampWeight(weight));
        m.setSeverity(m.getCount() * m.getWeight());
        m.setLastSeen(Instant.now());
        m.setReviewStep(0);
        m.setNextReviewAt(dueAfter(0));
        m.setReviewQuestion(null);
        m.setNotifiedAt(null);
        m.setLearnedAt(null);
    }

    @Transactional(readOnly = true)
    public List<MistakeDto> mistakesOf(long userId) {
        return mistakes.findByUserIdOrderBySeverityDescLastSeenDesc(userId).stream().map(MistakeDto::of).toList();
    }

    /** "Bugun tekrar et": bugun sonuna kadar zamani gelenler, onem sirasina gore. */
    @Transactional(readOnly = true)
    public List<MistakeDto> today(long userId) {
        Instant endOfDay = LocalDate.now(TR).plusDays(1).atStartOfDay(TR).toInstant();
        return mistakes.findDueForUser(userId, endOfDay).stream().map(MistakeDto::of).toList();
    }

    @Transactional
    public MistakeDto answer(long mistakeId, boolean correct) {
        Mistake m = mistakes.findById(mistakeId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (m.getLearnedAt() != null) {
            return MistakeDto.of(m);
        }
        if (correct) {
            if (m.getReviewStep() >= INTERVALS.length - 1) {
                m.setLearnedAt(Instant.now());
                m.setNextReviewAt(null);
            } else {
                m.setReviewStep(m.getReviewStep() + 1);
                m.setNextReviewAt(dueAfter(m.getReviewStep()));
            }
        } else {
            m.setReviewStep(0);
            m.setNextReviewAt(dueAfter(0));
        }
        m.setReviewQuestion(null); // bir sonraki tekrar icin yeni soru uretilsin
        m.setNotifiedAt(null);
        return MistakeDto.of(m);
    }

    private Instant dueAfter(int step) {
        int n = INTERVALS[Math.max(0, Math.min(step, INTERVALS.length - 1))];
        return Instant.now().plus(minutes ? Duration.ofMinutes(n) : Duration.ofDays(n));
    }

    private static int clampWeight(int w) {
        return Math.max(1, Math.min(3, w));
    }
}
