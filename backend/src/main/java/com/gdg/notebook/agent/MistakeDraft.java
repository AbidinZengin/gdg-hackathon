package com.gdg.notebook.agent;

import com.gdg.notebook.persistence.entity.MistakeKind;

/**
 * concept: kisa ve tekrar eden etiket (ayni hata ayni concept ile gelmeli ki count artsin).
 * assisted: SOLVE moduyla mi tamamlandi.
 */
public record MistakeDraft(MistakeKind kind, String concept, String rootCause, boolean foundational, boolean assisted) {}
