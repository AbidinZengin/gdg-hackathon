package com.gdg.notebook.dto;

import com.gdg.notebook.entity.CheatSheetItem;
import com.gdg.notebook.entity.CheatSheetKind;

import java.time.Instant;

public record CheatSheetItemDto(long id, CheatSheetKind kind, String title, String content, String latex,
                                Long sourcePageId, Instant updatedAt) {
    public static CheatSheetItemDto of(CheatSheetItem c) {
        return new CheatSheetItemDto(c.getId(), c.getKind(), c.getTitle(), c.getContent(), c.getLatex(),
                c.getSourcePage() == null ? null : c.getSourcePage().getId(), c.getUpdatedAt());
    }
}
