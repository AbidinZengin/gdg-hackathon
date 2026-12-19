package com.gdg.notebook.dto;

import com.gdg.notebook.entity.DrawingType;

import java.util.Map;

/**
 * WebSocket uzerinden gelen/giden cizim islemi.
 * op: ADD (yeni oge), UPDATE (TEXT duzenleme), DELETE (silgi / geri al), RESTORE (geri alinan silme)
 */
public record DrawingMessage(String op, String id, DrawingType type, Map<String, Object> data, String deviceId) {}
