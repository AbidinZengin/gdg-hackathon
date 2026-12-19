package com.gdg.notebook.dto;

/** name dolu ise yeniden adlandirir; moveToRoot=true ise en uste, parentId dolu ise o klasore tasir. */
public record UpdateFolderRequest(String name, Long parentId, Boolean moveToRoot) {}
