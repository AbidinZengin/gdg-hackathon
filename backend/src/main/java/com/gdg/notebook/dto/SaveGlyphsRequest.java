package com.gdg.notebook.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 * Kalibrasyon: her karakterden 2 ornek. complete=true ise kullanici kalibre edilmis sayilir.
 * Kalibrasyonu bitirirken yeni ornek gondermek zorunlu degil (glyphs bos olabilir);
 * complete=false iken bos liste reddedilir.
 */
public record SaveGlyphsRequest(@NotNull List<@Valid GlyphDto> glyphs, boolean complete) {}
