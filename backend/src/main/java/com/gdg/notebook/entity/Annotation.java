package com.gdg.notebook.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/** Agent'in sayfaya yazdigi not. Kullanici kapatirsa silinmez, DISMISSED olur. */
@Entity
@Table(name = "annotations", indexes = {
        @Index(columnList = "page_id, status"),
        @Index(columnList = "mistake_id")})
@Getter @Setter @NoArgsConstructor
public class Annotation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "page_id")
    private Page page;

    @Column(nullable = false, length = 36)
    private String runId;

    /** Hata/eksik notuysa ilgili hata; "nerede yapildi" bilgisi buradan gelir. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "mistake_id")
    private Mistake mistake;

    /** Sanal satir numarasi. */
    @Column(nullable = false)
    private int line;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private AnnotationType type;

    @Column(columnDefinition = "text", nullable = false)
    private String text;

    @Column(length = 1000)
    private String latex;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private AnnotationStatus status = AnnotationStatus.VISIBLE;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public Annotation(Page page, String runId, Mistake mistake, int line, AnnotationType type, String text, String latex) {
        this.page = page;
        this.runId = runId;
        this.mistake = mistake;
        this.line = line;
        this.type = type;
        this.text = text;
        this.latex = latex;
    }
}
