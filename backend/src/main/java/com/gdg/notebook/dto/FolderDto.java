package com.gdg.notebook.dto;

import com.gdg.notebook.entity.Folder;

public record FolderDto(long id, Long parentId, String name) {
    public static FolderDto of(Folder f) {
        return new FolderDto(f.getId(), f.getParent() == null ? null : f.getParent().getId(), f.getName());
    }
}
