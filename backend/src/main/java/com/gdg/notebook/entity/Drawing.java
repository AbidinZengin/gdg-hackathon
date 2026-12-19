package com.gdg.notebook.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

/**
 * Sayfadaki bir oge: kalem cizgisi, fosforlu kalem ya da metin kutusu.
 * id istemcide uretilir (UUID). Silgi satiri silmez, deletedAt doldurur.
 * data: PEN/HIGHLIGHTER -> {color, width, opacity, points:[[x,y,basinc],...]}
 *       TEXT            -> {x, y, width, text, fontSize, color}
 */
@Entity
@Table(name = "drawings", indexes = @Index(columnList = "page_id, seq"))
@Getter @Setter @NoArgsConstructor
public class Drawing {

    @Id
    @Column(length = 36)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "page_id")
    private Page page;

    @Column(nullable = false)
    private long seq;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 15)
    private DrawingType type;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "json", nullable = false)
    private Map<String, Object> data = new HashMap<>();

    /** Kapladigi sanal satirlar. */
    private int lineFrom;

    private int lineTo;

    /** Ekleyen cihaz (geri al icin). */
    @Column(nullable = false, length = 64)
    private String deviceId;

    private Instant deletedAt;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public Drawing(String id, Page page, long seq, DrawingType type, Map<String, Object> data,
                   int lineFrom, int lineTo, String deviceId) {
        this.id = id;
        this.page = page;
        this.seq = seq;
        this.type = type;
        this.data = data;
        this.lineFrom = lineFrom;
        this.lineTo = lineTo;
        this.deviceId = deviceId;
    }
}
