package com.gdg.notebook.repository;

import com.gdg.notebook.entity.Annotation;
import com.gdg.notebook.entity.AnnotationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface AnnotationRepository extends JpaRepository<Annotation, Long> {

    List<Annotation> findByPageIdAndStatusNotOrderByLineAscIdAsc(Long pageId, AnnotationStatus excluded);

    /** Bir hatanin yapildigi yerler. */
    List<Annotation> findByMistakeIdOrderByCreatedAtDesc(Long mistakeId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from Annotation a where a.page.id in :pageIds")
    void deleteByPageIds(@Param("pageIds") Collection<Long> pageIds);
}
