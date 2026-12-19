package com.gdg.notebook.repository;

import com.gdg.notebook.entity.CheatSheetItem;
import com.gdg.notebook.entity.CheatSheetKind;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface CheatSheetItemRepository extends JpaRepository<CheatSheetItem, Long> {

    List<CheatSheetItem> findByNotebookIdOrderByKindAscUpdatedAtDesc(Long notebookId);

    Optional<CheatSheetItem> findFirstByNotebookIdAndKindAndTitleIgnoreCase(Long notebookId, CheatSheetKind kind, String title);

    @Query("""
            select c from CheatSheetItem c
            where c.notebook.id = :notebookId
              and (lower(c.title) like lower(concat('%', :q, '%'))
                or lower(c.content) like lower(concat('%', :q, '%'))
                or lower(c.latex) like lower(concat('%', :q, '%')))
            order by c.updatedAt desc
            """)
    List<CheatSheetItem> searchInNotebook(@Param("notebookId") Long notebookId, @Param("q") String q);

    @Query("""
            select c from CheatSheetItem c
            where c.user.id = :userId and c.notebook.id <> :excludeNotebookId
              and (lower(c.title) like lower(concat('%', :q, '%'))
                or lower(c.content) like lower(concat('%', :q, '%'))
                or lower(c.latex) like lower(concat('%', :q, '%')))
            order by c.updatedAt desc
            """)
    List<CheatSheetItem> searchInOtherNotebooks(@Param("userId") Long userId,
                                                @Param("excludeNotebookId") Long excludeNotebookId,
                                                @Param("q") String q);

    /** Defter silinirken kayitlari da silinir. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from CheatSheetItem c where c.notebook.id = :notebookId")
    void deleteByNotebookId(@Param("notebookId") Long notebookId);

    /** Sayfa silinirken kaynak bagi kopar (kayit kalir). */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update CheatSheetItem c set c.sourcePage = null where c.sourcePage.id in :pageIds")
    void clearSourcePages(@Param("pageIds") Collection<Long> pageIds);
}
