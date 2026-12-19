package com.gdg.notebook.agent;

import java.util.List;
import java.util.Map;

/** PersonalizationRouter'in girdisi: tercihler + en onemli gecmis hatalar. */
public record UserProfileView(long userId, Map<String, Object> preferences, List<MemoryHit> topMistakes) {}
