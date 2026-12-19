package com.gdg.notebook.service;

import com.gdg.notebook.config.PageGeometry;
import com.gdg.notebook.dto.DrawingMessage;
import com.gdg.notebook.entity.Drawing;
import com.gdg.notebook.entity.DrawingType;
import com.gdg.notebook.entity.Page;
import com.gdg.notebook.repository.DrawingRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Cizim islemleri (WebSocket'ten gelir). Islem uygulanir ve odaya yayinlanacak mesaj doner.
 * ADD ayni id ile ikinci kez gelirse yok sayilir (senkronda cift ekleme olmasin diye).
 */
@Service
public class DrawingService {

    private final DrawingRepository drawings;
    private final PageService pageService;

    public DrawingService(DrawingRepository drawings, PageService pageService) {
        this.drawings = drawings;
        this.pageService = pageService;
    }

    @Transactional
    public Optional<DrawingMessage> apply(long pageId, DrawingMessage msg) {
        if (msg == null || msg.op() == null || msg.id() == null) {
            return Optional.empty();
        }
        switch (msg.op()) {
            case "ADD" -> {
                if (drawings.existsById(msg.id()) || msg.type() == null || msg.data() == null) {
                    return Optional.empty();
                }
                Page page = pageService.find(pageId);
                int[] lines = lineRange(msg.type(), msg.data());
                drawings.save(new Drawing(msg.id(), page, drawings.maxSeq(pageId) + 1, msg.type(), msg.data(),
                        lines[0], lines[1], msg.deviceId() == null ? "unknown" : msg.deviceId()));
            }
            case "UPDATE" -> {
                Drawing d = drawings.findById(msg.id()).orElse(null);
                if (d == null || msg.data() == null) return Optional.empty();
                d.setData(msg.data());
                int[] lines = lineRange(d.getType(), msg.data());
                d.setLineFrom(lines[0]);
                d.setLineTo(lines[1]);
            }
            case "DELETE" -> drawings.findById(msg.id()).ifPresent(d -> d.setDeletedAt(Instant.now()));
            case "RESTORE" -> drawings.findById(msg.id()).ifPresent(d -> d.setDeletedAt(null));
            default -> {
                return Optional.empty();
            }
        }
        return Optional.of(msg);
    }

    /** Ogenin kapladigi sanal satirlar. */
    static int[] lineRange(DrawingType type, Map<String, Object> data) {
        double minY = Double.MAX_VALUE, maxY = 0;
        if (type == DrawingType.TEXT) {
            double y = num(data.get("y"));
            double size = data.containsKey("fontSize") ? num(data.get("fontSize")) : PageGeometry.LINE_HEIGHT;
            minY = y;
            maxY = y + size;
        } else if (data.get("points") instanceof List<?> points) {
            for (Object p : points) {
                if (p instanceof List<?> xy && xy.size() >= 2) {
                    double y = num(xy.get(1));
                    minY = Math.min(minY, y);
                    maxY = Math.max(maxY, y);
                }
            }
        }
        if (minY == Double.MAX_VALUE) {
            return new int[]{1, 1};
        }
        return new int[]{PageGeometry.lineOf(minY), PageGeometry.lineOf(maxY)};
    }

    private static double num(Object o) {
        return o instanceof Number n ? n.doubleValue() : 0;
    }
}
