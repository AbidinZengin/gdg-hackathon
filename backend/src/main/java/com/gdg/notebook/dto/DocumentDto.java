package com.gdg.notebook.dto;

import com.gdg.notebook.entity.Document;
import com.gdg.notebook.entity.DocumentStatus;

public record DocumentDto(long id, long notebookId, String filename, int pageCount, long sizeBytes, DocumentStatus status) {
    public static DocumentDto of(Document d) {
        return new DocumentDto(d.getId(), d.getNotebook().getId(), d.getFilename(), d.getPageCount(), d.getSizeBytes(), d.getStatus());
    }
}
