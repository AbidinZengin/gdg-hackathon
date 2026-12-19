package com.gdg.notebook.dto;

import com.gdg.notebook.entity.Drawing;
import com.gdg.notebook.entity.DrawingType;

import java.util.Map;

public record DrawingDto(String id, long seq, DrawingType type, Map<String, Object> data,
                         int lineFrom, int lineTo, String deviceId) {
    public static DrawingDto of(Drawing d) {
        return new DrawingDto(d.getId(), d.getSeq(), d.getType(), d.getData(), d.getLineFrom(), d.getLineTo(), d.getDeviceId());
    }
}
