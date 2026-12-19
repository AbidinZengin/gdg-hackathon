package com.gdg.notebook.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateNotebookRequest(@NotNull Long userId, Long folderId, @NotBlank String title, String description) {}
