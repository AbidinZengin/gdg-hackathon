package com.gdg.notebook.repository;

import com.gdg.notebook.entity.Annotation;
import com.gdg.notebook.entity.AnnotationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AnnotationRepository extends JpaRepository<Annotation, Long> {

    List<Annotation> findByPageIdAndStatusNotOrderByLineAscIdAsc(Long pageId, AnnotationStatus excluded);

    /** Bir hatanin yapildigi yerler. */
    List<Annotation> findByMistakeIdOrderByCreatedAtDesc(Long mistakeId);
}
