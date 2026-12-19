package com.gdg.notebook.persistence.repository;

import com.gdg.notebook.persistence.entity.Course;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CourseRepository extends JpaRepository<Course, Long> {
    List<Course> findByUserIdOrderByNameAsc(Long userId);
}
