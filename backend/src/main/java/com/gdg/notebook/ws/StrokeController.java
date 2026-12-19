package com.gdg.notebook.ws;

import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

import java.util.Map;

/** Tablet <-> PC canli senkron: gelen stroke'u odadaki herkese aynen yayinlar. */
@Controller
public class StrokeController {

    @MessageMapping("/room/{roomId}/stroke")
    @SendTo("/topic/room/{roomId}/strokes")
    public Map<String, Object> relay(@DestinationVariable String roomId, @Payload Map<String, Object> stroke) {
        return stroke;
    }
}
