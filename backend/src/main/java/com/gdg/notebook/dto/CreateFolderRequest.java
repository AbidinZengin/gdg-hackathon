package com.gdg.notebook.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateFolderRequest(@NotNull Long userId, Long parentId, @NotBlank String name) {}
