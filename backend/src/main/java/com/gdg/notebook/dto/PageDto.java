package com.gdg.notebook.dto;

import com.gdg.notebook.entity.PageBackground;
import com.gdg.notebook.entity.PageKind;

import java.util.List;

/** Sayfa acilinca tek seferde gelen her sey: sayfa bilgisi, gorunen cizimler, gorunen agent notlari. */
public record PageDto(long id, long notebookId, int pageNo, PageKind kind, PageBackground background,
                      String backgroundUrl, List<DrawingDto> drawings, List<AnnotationDto> annotations) {}
