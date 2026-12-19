package com.gdg.notebook.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

/** Kalibrasyon: her karakterden 2 ornek. complete=true ise kullanici kalibre edilmis sayilir. */
public record SaveGlyphsRequest(@NotEmpty List<@Valid GlyphDto> glyphs, boolean complete) {}
