package com.gdg.notebook.persistence.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.HashMap;
import java.util.Map;

/**
 * Kisisellestirme tercihleri. Kullanici ile 1-1, ayni birincil anahtari paylasir.
 * preferences ornegi: {"style":"puf_nokta","level":"orta","language":"tr"}
 */
@Entity
@Table(name = "profiles")
@Getter @Setter @NoArgsConstructor
public class Profile {

    @Id
    private Long userId;

    @MapsId
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "json")
    private Map<String, Object> preferences = new HashMap<>();

    public Profile(User user, Map<String, Object> preferences) {
        this.user = user;
        this.preferences = preferences;
    }
}
