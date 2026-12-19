package com.gdg.notebook.dto;

import com.gdg.notebook.entity.Glyph;

import java.util.Map;

public record GlyphDto(String ch, int sampleNo, Map<String, Object> data, double width, double height, double baseline) {
    public static GlyphDto of(Glyph g) {
        return new GlyphDto(g.getCh(), g.getSampleNo(), g.getData(), g.getWidth(), g.getHeight(), g.getBaseline());
    }
}
