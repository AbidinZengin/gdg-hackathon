package com.gdg.notebook.dto;

import com.gdg.notebook.agent.AgentMode;
import com.gdg.notebook.agent.AgentRequest;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record RunRequest(
        @NotNull Long userId,
        @NotNull Long pageId,
        @NotNull AgentMode mode,
        @NotBlank String imageBase64,
        AgentRequest.LineBox lastLineBox) {}
