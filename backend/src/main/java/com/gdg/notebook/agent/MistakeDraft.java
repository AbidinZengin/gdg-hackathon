package com.gdg.notebook.agent;

import com.gdg.notebook.entity.MistakeKind;

/**
 * concept: kisa ve tekrar eden etiket (ayni hata ayni concept ile gelmeli ki count artsin).
 * weight: agent'in verdigi 1-3 onem degeri (en son verilen gecerli olur).
 */
public record MistakeDraft(MistakeKind kind, String concept, String rootCause, int weight) {}
