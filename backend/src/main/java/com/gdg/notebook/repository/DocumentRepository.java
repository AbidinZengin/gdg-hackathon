package com.gdg.notebook.repository;

import com.gdg.notebook.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface DocumentRepository extends JpaRepository<Document, Long> {
    List<Document> findByNotebookIdOrderByCreatedAtDesc(Long notebookId);

    List<Document> findByNotebookId(Long notebookId);
}
