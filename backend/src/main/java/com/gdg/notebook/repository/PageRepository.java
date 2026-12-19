package com.gdg.notebook.repository;

import com.gdg.notebook.entity.Page;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface PageRepository extends JpaRepository<Page, Long> {

    List<Page> findByNotebookIdOrderByPageNoAsc(Long notebookId);

    List<Page> findByDocumentId(Long documentId);

    @Query("select coalesce(max(p.pageNo), 0) from Page p where p.notebook.id = :notebookId")
    int maxPageNo(@Param("notebookId") Long notebookId);

    /** Sayfa numaralarini gecici olarak eksiye cevirir (tekillik kurali cakismasin diye). */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update Page p set p.pageNo = 0 - p.pageNo where p.notebook.id = :notebookId")
    void negatePageNumbers(@Param("notebookId") Long notebookId);

    /** Eksiye cevrilmis sayfalar, orijinal siralariyla. */
    @Query("select p from Page p where p.notebook.id = :notebookId order by p.pageNo desc")
    List<Page> findNegatedInOriginalOrder(@Param("notebookId") Long notebookId);
}
