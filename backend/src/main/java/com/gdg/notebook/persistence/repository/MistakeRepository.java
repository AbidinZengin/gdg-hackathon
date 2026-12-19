package com.gdg.notebook.persistence.repository;

import com.gdg.notebook.persistence.entity.Mistake;
import com.gdg.notebook.persistence.entity.MistakeKind;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MistakeRepository extends JpaRepository<Mistake, Long> {

    List<Mistake> findByCourseIdOrderBySeverityDescLastSeenDesc(Long courseId);

    Optional<Mistake> findByCourseIdAndKindAndConceptIgnoreCase(Long courseId, MistakeKind kind, String concept);

    @Query("""
            select m from Mistake m
            where m.course.id = :courseId
              and (lower(m.concept) like lower(concat('%', :q, '%'))
                or lower(m.rootCause) like lower(concat('%', :q, '%')))
            order by m.severity desc
            """)
    List<Mistake> search(@Param("courseId") Long courseId, @Param("q") String q);

    /** Kisisel plan icin: kullanicinin en onemli hatalari. */
    @Query("select m from Mistake m where m.course.user.id = :userId order by m.severity desc, m.lastSeen desc")
    List<Mistake> topForUser(@Param("userId") Long userId, org.springframework.data.domain.Pageable pageable);
}
