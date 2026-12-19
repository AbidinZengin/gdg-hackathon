package com.gdg.notebook.dto;

import jakarta.validation.constraints.NotNull;

/** correct: tekrar sorusu dogru mu cevaplandi (agent CHECK ile degerlendirir). */
public record ReviewAnswerRequest(@NotNull Boolean correct) {}
