package com.gdg.notebook.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Hata/eksik. Kullanici genelinde tek kayit: (user, kind, concept).
 * severity = count x weight (weight: agent'in en son verdigi 1-3).
 * Tekrar: review_step 0..3 -> 1, 3, 7, 14 gun; 14 gun de dogruysa learnedAt dolar.
 */
@Entity
@Table(name = "mistakes",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "kind", "concept"}),
        indexes = @Index(columnList = "user_id, next_review_at"))
@Getter @Setter @NoArgsConstructor
public class Mistake {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private MistakeKind kind;

    @Column(nullable = false, length = 200)
    private String concept;

    @Column(columnDefinition = "text")
    private String rootCause;

    @Column(nullable = false)
    private int count = 1;

    @Column(nullable = false)
    private int weight = 1;

    @Column(nullable = false)
    private int severity = 1;

    @Column(nullable = false)
    private Instant firstSeen;

    @Column(nullable = false)
    private Instant lastSeen;

    @Column(nullable = false)
    private int reviewStep = 0;

    @Column(name = "next_review_at")
    private Instant nextReviewAt;

    @Column(columnDefinition = "text")
    private String reviewQuestion;

    private Instant notifiedAt;

    private Instant learnedAt;

    public Mistake(User user, MistakeKind kind, String concept, String rootCause, int weight) {
        this.user = user;
        this.kind = kind;
        this.concept = concept;
        this.rootCause = rootCause;
        this.weight = weight;
        this.severity = weight;
        this.firstSeen = Instant.now();
        this.lastSeen = this.firstSeen;
    }
}
