package com.gdg.notebook.repository;

import com.gdg.notebook.entity.Mistake;
import com.gdg.notebook.entity.MistakeKind;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface MistakeRepository extends JpaRepository<Mistake, Long> {

    Optional<Mistake> findByUserIdAndKindAndConceptIgnoreCase(Long userId, MistakeKind kind, String concept);

    List<Mistake> findByUserIdOrderBySeverityDescLastSeenDesc(Long userId);

    List<Mistake> findByUserIdOrderBySeverityDescLastSeenDesc(Long userId, Pageable pageable);

    @Query("""
            select m from Mistake m
            where m.user.id = :userId
              and (lower(m.concept) like lower(concat('%', :q, '%'))
                or lower(m.rootCause) like lower(concat('%', :q, '%')))
            order by m.severity desc
            """)
    List<Mistake> search(@Param("userId") Long userId, @Param("q") String q);

    /** Zamani gelmis, henuz bildirilmemis ve ogrenilmemis tekrarlar (scheduler). */
    @Query("""
            select m from Mistake m join fetch m.user
            where m.nextReviewAt <= :now and m.notifiedAt is null and m.learnedAt is null
            """)
    List<Mistake> findDueUnnotified(@Param("now") Instant now);

    /** "Bugun tekrar et" listesi. */
    @Query("""
            select m from Mistake m
            where m.user.id = :userId and m.learnedAt is null and m.nextReviewAt <= :until
            order by m.severity desc
            """)
    List<Mistake> findDueForUser(@Param("userId") Long userId, @Param("until") Instant until);
}
