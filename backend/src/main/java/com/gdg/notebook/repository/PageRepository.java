package com.gdg.notebook.repository;

import com.gdg.notebook.entity.Page;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface PageRepository extends JpaRepository<Page, Long> {

    List<Page> findByNotebookIdOrderByPageNoAsc(Long notebookId);

    @Query("select coalesce(max(p.pageNo), 0) from Page p where p.notebook.id = :notebookId")
    int maxPageNo(@Param("notebookId") Long notebookId);
}
