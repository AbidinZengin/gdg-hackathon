package com.gdg.notebook.persistence.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/** Leitner tekrar karti. box 1..5; dogru cevap kutuyu ilerletir, yanlis 1'e dondurur. */
@Entity
@Table(name = "reviews", indexes = @Index(columnList = "due_at"))
@Getter @Setter @NoArgsConstructor
public class Review {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "mistake_id")
    private Mistake mistake;

    /** Agent'in urettigi soru. null ise scheduler zamani gelince urettirir. */
    @Column(columnDefinition = "text")
    private String question;

    @Column(nullable = false)
    private int box = 1;

    @Column(name = "due_at", nullable = false)
    private Instant dueAt;

    /** Kullaniciya bildirildigi an (ayni karti tekrar tekrar gondermemek icin). */
    private Instant notifiedAt;

    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private ReviewResult lastResult;

    public Review(Mistake mistake, String question, Instant dueAt) {
        this.mistake = mistake;
        this.question = question;
        this.dueAt = dueAt;
    }
}
