package com.gdg.notebook.repository;

import com.gdg.notebook.entity.Glyph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface GlyphRepository extends JpaRepository<Glyph, Long> {

    List<Glyph> findByUserIdOrderByChAscSampleNoAsc(Long userId);

    @Modifying
    @Query("delete from Glyph g where g.user.id = :userId and g.ch = :ch and g.sampleNo = :sampleNo")
    void deleteSample(@Param("userId") Long userId, @Param("ch") String ch, @Param("sampleNo") int sampleNo);
}
