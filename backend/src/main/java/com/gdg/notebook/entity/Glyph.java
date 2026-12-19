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
 * Harf kalibrasyonu: kullanicinin bir karakteri nasil yazdigi. Her karakterden 2 ornek.
 * ch sutunu ikili (binary) karsilastirilir; "ı" ile "i" ayri karakterlerdir.
 */
@Entity
@Table(name = "glyphs",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "ch", "sample_no"}))
@Getter @Setter @NoArgsConstructor
public class Glyph {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "ch", nullable = false, columnDefinition = "varchar(8) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin")
    private String ch;

    @Column(name = "sample_no", nullable = false)
    private int sampleNo;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "json", nullable = false)
    private Map<String, Object> data = new HashMap<>();

    private double width;

    private double height;

    private double baseline;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public Glyph(User user, String ch, int sampleNo, Map<String, Object> data) {
        this.user = user;
        this.ch = ch;
        this.sampleNo = sampleNo;
        this.data = data;
    }
}
