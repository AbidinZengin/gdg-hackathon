package com.gdg.notebook.agent;

import com.gdg.notebook.persistence.entity.CheatSheetKind;

public record CheatSheetDraft(CheatSheetKind kind, String title, String content, String latex, Long sourcePageId) {}
