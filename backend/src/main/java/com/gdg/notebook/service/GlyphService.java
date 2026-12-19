package com.gdg.notebook.service;

import com.gdg.notebook.dto.GlyphDto;
import com.gdg.notebook.dto.SaveGlyphsRequest;
import com.gdg.notebook.entity.Glyph;
import com.gdg.notebook.entity.User;
import com.gdg.notebook.repository.GlyphRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

/** Harf kalibrasyonu: her karakterden 2 ornek. Ayni karakter/ornek tekrar gelirse eskisinin yerine gecer. */
@Service
public class GlyphService {

    private final GlyphRepository glyphs;
    private final UserService userService;

    public GlyphService(GlyphRepository glyphs, UserService userService) {
        this.glyphs = glyphs;
        this.userService = userService;
    }

    @Transactional(readOnly = true)
    public List<GlyphDto> glyphsOf(long userId) {
        return glyphs.findByUserIdOrderByChAscSampleNoAsc(userId).stream().map(GlyphDto::of).toList();
    }

    @Transactional
    public List<GlyphDto> save(long userId, SaveGlyphsRequest req) {
        User user = userService.find(userId);
        if (req.glyphs().isEmpty() && !req.complete()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Kaydedilecek ornek yok");
        }
        for (GlyphDto g : req.glyphs()) {
            if (g.ch() == null || g.ch().isEmpty() || g.sampleNo() < 1 || g.sampleNo() > 2 || g.data() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Gecersiz glyph: " + g.ch());
            }
            glyphs.deleteSample(userId, g.ch(), g.sampleNo());
            glyphs.flush();
            Glyph entity = new Glyph(user, g.ch(), g.sampleNo(), g.data());
            entity.setWidth(g.width());
            entity.setHeight(g.height());
            entity.setBaseline(g.baseline());
            glyphs.save(entity);
        }
        if (req.complete()) {
            user.setCalibratedAt(Instant.now());
        }
        return glyphsOf(userId);
    }
}
