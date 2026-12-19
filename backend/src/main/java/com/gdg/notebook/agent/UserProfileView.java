package com.gdg.notebook.agent;

import java.util.List;
import java.util.Map;

/** Kisisel planin girdisi: tercihler, yazma tarzi ve en onemli gecmis hatalar. */
public record UserProfileView(
        long userId,
        String language,
        String level,
        String feedbackStyle,
        Map<String, Object> styleProfile,
        boolean calibrated,
        List<MemoryHit> topMistakes) {}
