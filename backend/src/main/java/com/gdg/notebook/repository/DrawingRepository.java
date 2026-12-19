package com.gdg.notebook.repository;

import com.gdg.notebook.entity.Drawing;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface DrawingRepository extends JpaRepository<Drawing, String> {

    /** Sayfada gorunen (silinmemis) ogeler, cizim sirasiyla. */
    List<Drawing> findByPageIdAndDeletedAtIsNullOrderBySeqAsc(Long pageId);

    @Query("select coalesce(max(d.seq), 0) from Drawing d where d.page.id = :pageId")
    long maxSeq(@Param("pageId") Long pageId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from Drawing d where d.page.id in :pageIds")
    void deleteByPageIds(@Param("pageIds") Collection<Long> pageIds);
}
