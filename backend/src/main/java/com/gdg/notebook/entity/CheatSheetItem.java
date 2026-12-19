package com.gdg.notebook.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/** Defter bazinda cheat sheet kaydi: formul, vurgu ya da konsept. */
@Entity
@Table(name = "cheatsheet_items", indexes = @Index(columnList = "notebook_id, kind"))
@Getter @Setter @NoArgsConstructor
public class CheatSheetItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "notebook_id")
    private Notebook notebook;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private CheatSheetKind kind;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String content;

    @Column(length = 1000)
    private String latex;

    /** Bilginin cikarildigi sayfa (el yazisi ya da PDF sayfasi). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "source_page_id")
    private Page sourcePage;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    public CheatSheetItem(User user, Notebook notebook, CheatSheetKind kind, String title, String content, String latex) {
        this.user = user;
        this.notebook = notebook;
        this.kind = kind;
        this.title = title;
        this.content = content;
        this.latex = latex;
    }
}
