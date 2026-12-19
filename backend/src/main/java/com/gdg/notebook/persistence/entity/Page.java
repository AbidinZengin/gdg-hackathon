package com.gdg.notebook.persistence.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Defter sayfasi. Stroke'lar ham JSON olarak saklanir: [{points:[[x,y,p],...], color, width, tool}, ...] */
@Entity
@Table(name = "pages", indexes = @Index(columnList = "course_id"))
@Getter @Setter @NoArgsConstructor
public class Page {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "course_id")
    private Course course;

    @Column(length = 200)
    private String title;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "json")
    private List<Map<String, Object>> strokes = new ArrayList<>();

    @UpdateTimestamp
    private Instant updatedAt;

    public Page(Course course, String title) {
        this.course = course;
        this.title = title;
    }
}
