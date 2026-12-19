package com.gdg.notebook.persistence.repository;

import com.gdg.notebook.persistence.entity.Review;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    /** Zamani gelmis ve henuz bildirilmemis kartlar (scheduler icin). */
    @Query("""
            select r from Review r
            join fetch r.mistake m
            join fetch m.course c
            join fetch c.user
            where r.dueAt <= :now and r.notifiedAt is null
            """)
    List<Review> findDueUnnotified(@Param("now") Instant now);

    /** "Bugun tekrar et" listesi. */
    @Query("""
            select r from Review r
            join fetch r.mistake m
            join fetch m.course c
            where c.user.id = :userId and r.dueAt <= :until
            order by m.severity desc
            """)
    List<Review> findDueForUser(@Param("userId") Long userId, @Param("until") Instant until);

    boolean existsByMistakeId(Long mistakeId);

    java.util.Optional<Review> findFirstByMistakeId(Long mistakeId);
}
