package com.gdg.notebook.persistence.repository;

import com.gdg.notebook.persistence.entity.CheatSheetItem;
import com.gdg.notebook.persistence.entity.CheatSheetKind;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CheatSheetItemRepository extends JpaRepository<CheatSheetItem, Long> {

    List<CheatSheetItem> findByCourseIdOrderByKindAscUpdatedAtDesc(Long courseId);

    Optional<CheatSheetItem> findFirstByCourseIdAndKindAndTitleIgnoreCase(Long courseId, CheatSheetKind kind, String title);

    /** Basit hafiza aramasi (hackathon icin LIKE yeterli). */
    @Query("""
            select c from CheatSheetItem c
            where c.course.id = :courseId
              and (lower(c.title) like lower(concat('%', :q, '%'))
                or lower(c.content) like lower(concat('%', :q, '%'))
                or lower(c.latex) like lower(concat('%', :q, '%')))
            order by c.updatedAt desc
            """)
    List<CheatSheetItem> search(@Param("courseId") Long courseId, @Param("q") String q);
}
