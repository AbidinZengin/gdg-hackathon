package com.gdg.notebook.persistence.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Hata/eksik gunlugu. Ayni ders + tur + kavram tek satirdir; tekrar edince count artar.
 * severity = count x (foundational ? 2 : 1)  -> tekrar planinin onceligi.
 */
@Entity
@Table(name = "mistakes",
        uniqueConstraints = @UniqueConstraint(columnNames = {"course_id", "kind", "concept"}),
        indexes = @Index(columnList = "course_id, severity"))
@Getter @Setter @NoArgsConstructor
public class Mistake {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "course_id")
    private Course course;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MistakeKind kind;

    /** Kisa kavram etiketi, ornek: "Zincir kurali - ic turev". */
    @Column(nullable = false, length = 200)
    private String concept;

    @Column(columnDefinition = "text")
    private String rootCause;

    @Column(nullable = false)
    private int count = 1;

    /** Temel kavram mi? (onem derecesini ikiye katlar) */
    @Column(nullable = false)
    private boolean foundational;

    @Column(nullable = false)
    private int severity = 1;

    /** Son seferde "Adim adim coz" yardimiyla mi tamamlandi? */
    @Column(nullable = false)
    private boolean assisted;

    @Column(nullable = false)
    private Instant firstSeen;

    @Column(nullable = false)
    private Instant lastSeen;

    public Mistake(Course course, MistakeKind kind, String concept, String rootCause, boolean foundational) {
        this.course = course;
        this.kind = kind;
        this.concept = concept;
        this.rootCause = rootCause;
        this.foundational = foundational;
        this.firstSeen = Instant.now();
        this.lastSeen = this.firstSeen;
        recomputeSeverity();
    }

    public void registerRepeat(String rootCause, boolean assisted) {
        this.count++;
        this.rootCause = rootCause;
        this.assisted = assisted;
        this.lastSeen = Instant.now();
        recomputeSeverity();
    }

    public void recomputeSeverity() {
        this.severity = count * (foundational ? 2 : 1);
    }
}
