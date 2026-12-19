package com.gdg.notebook.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Defter sayfasi. Boyut ve sanal satir izgarasi sistem genelinde sabittir.
 * kind = PDF ise arka planda bir PDF sayfasi vardir (document + pdfPageNo).
 */
@Entity
@Table(name = "pages",
        uniqueConstraints = @UniqueConstraint(columnNames = {"notebook_id", "page_no"}))
@Getter @Setter @NoArgsConstructor
public class Page {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "notebook_id")
    private Notebook notebook;

    @Column(name = "page_no", nullable = false)
    private int pageNo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private PageKind kind = PageKind.BLANK;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private PageBackground background = PageBackground.LINED;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "document_id")
    private Document document;

    private Integer pdfPageNo;

    @Column(columnDefinition = "mediumtext")
    private String pdfText;

    @Column(length = 500)
    private String pdfImagePath;

    /** Agent'in son okumasi: [{line, text, latex, confidence}] */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "json")
    private List<Map<String, Object>> reading = new ArrayList<>();

    private Instant readAt;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    public Page(Notebook notebook, int pageNo, PageKind kind) {
        this.notebook = notebook;
        this.pageNo = pageNo;
        this.kind = kind;
    }
}
