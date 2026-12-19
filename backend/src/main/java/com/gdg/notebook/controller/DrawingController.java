package com.gdg.notebook.controller;

import com.gdg.notebook.config.Topics;
import com.gdg.notebook.dto.DrawingMessage;
import com.gdg.notebook.service.DrawingService;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.util.concurrent.ConcurrentHashMap;

/**
 * Tablet <-> PC canli senkron. Istemci /app/page/{pageId}/drawing'e islem yollar;
 * islem kaydedilir ve ayni sayfayi acan butun cihazlara /topic/page/{pageId}/drawings ile yayinlanir.
 */
@Controller
public class DrawingController {

    private final DrawingService drawingService;
    private final SimpMessagingTemplate ws;

    public DrawingController(DrawingService drawingService, SimpMessagingTemplate ws) {
        this.drawingService = drawingService;
        this.ws = ws;
    }

    /** Sayfa basina kilit: tablet ve PC ayni anda yazsa da islemler sirayla uygulanir (seq ve cift ekleme guvenli). */
    private final ConcurrentHashMap<Long, Object> pageLocks = new ConcurrentHashMap<>();

    @MessageMapping("/page/{pageId}/drawing")
    public void drawing(@DestinationVariable long pageId, @Payload DrawingMessage msg) {
        synchronized (pageLocks.computeIfAbsent(pageId, id -> new Object())) {
            drawingService.apply(pageId, msg).ifPresent(m -> ws.convertAndSend(Topics.drawings(pageId), m));
        }
    }
}
