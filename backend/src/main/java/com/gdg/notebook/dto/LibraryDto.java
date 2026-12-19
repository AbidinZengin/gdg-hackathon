package com.gdg.notebook.dto;

import java.util.List;

/** Sol panel: butun klasorler ve defterler (agac frontend'de parentId / folderId ile kurulur). */
public record LibraryDto(List<FolderDto> folders, List<NotebookDto> notebooks) {}
