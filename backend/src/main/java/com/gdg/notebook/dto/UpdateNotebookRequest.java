package com.gdg.notebook.dto;

/** title/description dolu ise gunceller; moveToRoot=true ise ana sayfaya, folderId dolu ise o klasore tasir. */
public record UpdateNotebookRequest(String title, String description, Long folderId, Boolean moveToRoot) {}
