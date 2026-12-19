package com.gdg.notebook.persistence.repository;

import com.gdg.notebook.persistence.entity.Page;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PageRepository extends JpaRepository<Page, Long> {
    List<Page> findByCourseIdOrderByUpdatedAtDesc(Long courseId);
}
