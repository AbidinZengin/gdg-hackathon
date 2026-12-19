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

@Entity
@Table(name = "users")
@Getter @Setter @NoArgsConstructor
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, unique = true, length = 190)
    private String email;

    /** Cevap dili. */
    @Column(length = 10)
    private String language;

    /** Aciklama seviyesi. */
    @Column(length = 20)
    private String level;

    /** Cevap tarzi. */
    @Column(length = 30)
    private String feedbackStyle;

    /** Yazma tarzi: gosterim tercihleri, kisaltmalar, alintilar, okuma karisikliklari. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "json")
    private Map<String, Object> styleProfile = new HashMap<>();

    /** Harf kalibrasyonunun tamamlandigi an. Bossa cevaplar Caveat fontuyla yazilir. */
    private Instant calibratedAt;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public User(String name, String email) {
        this.name = name;
        this.email = email;
    }
}
