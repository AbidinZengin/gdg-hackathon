package com.gdg.notebook.persistence.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Ders = sol paneldeki klasor (ornek: "Matematik 1"). Cheat sheet ve hatalar derse baglidir. */
@Entity
@Table(name = "courses", indexes = @Index(columnList = "user_id"))
@Getter @Setter @NoArgsConstructor
public class Course {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false, length = 100)
    private String name;

    public Course(User user, String name) {
        this.user = user;
        this.name = name;
    }
}
