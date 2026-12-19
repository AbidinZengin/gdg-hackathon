package com.gdg.notebook.persistence.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/** Agent'in otomatik doldurdugu cheat sheet kaydi (formul, konsept, vurgu, puf noktasi). */
@Entity
@Table(name = "cheatsheet_items", indexes = @Index(columnList = "course_id, kind"))
@Getter @Setter @NoArgsConstructor
public class CheatSheetItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "course_id")
    private Course course;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CheatSheetKind kind;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String content;

    @Column(length = 1000)
    private String latex;

    /** Kaydin cikarildigi sayfa (opsiyonel). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "source_page_id")
    private Page sourcePage;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    public CheatSheetItem(Course course, CheatSheetKind kind, String title, String content, String latex) {
        this.course = course;
        this.kind = kind;
        this.title = title;
        this.content = content;
        this.latex = latex;
    }
}
