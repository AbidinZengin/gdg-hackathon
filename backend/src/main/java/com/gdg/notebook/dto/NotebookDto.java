package com.gdg.notebook.dto;

import com.gdg.notebook.entity.Notebook;

import java.time.Instant;

public record NotebookDto(long id, Long folderId, String title, String description, Instant updatedAt) {
    public static NotebookDto of(Notebook n) {
        return new NotebookDto(n.getId(), n.getFolder() == null ? null : n.getFolder().getId(),
                n.getTitle(), n.getDescription(), n.getUpdatedAt());
    }
}
