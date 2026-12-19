package com.gdg.notebook.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/** Yuklenen PDF. Dosya diskte durur, burada yalnizca yolu tutulur. Sinir: 20 MB, 100 sayfa. */
@Entity
@Table(name = "documents", indexes = @Index(columnList = "notebook_id"))
@Getter @Setter @NoArgsConstructor
public class Document {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "notebook_id")
    private Notebook notebook;

    @Column(nullable = false, length = 255)
    private String filename;

    @Column(nullable = false, length = 500)
    private String storagePath;

    private int pageCount;

    private long sizeBytes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private DocumentStatus status = DocumentStatus.UPLOADED;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public Document(User user, Notebook notebook, String filename, String storagePath, long sizeBytes) {
        this.user = user;
        this.notebook = notebook;
        this.filename = filename;
        this.storagePath = storagePath;
        this.sizeBytes = sizeBytes;
    }
}
