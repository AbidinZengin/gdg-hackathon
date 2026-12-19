package com.gdg.notebook.agent;

import java.util.List;

/**
 * AI paketinin hafizaya tek erisim noktasi. Backend (JpaMemoryPort) uygular.
 * AI tarafi bu arayuz disinda hicbir repository'ye dokunmaz.
 */
public interface MemoryPort {

    List<MemoryHit> search(long courseId, String query);

    MemoryHit upsertCheatSheet(long courseId, CheatSheetDraft draft);

    /** Ayni (ders, tur, kavram) varsa count++ ve onem yeniden hesaplanir; yoksa yeni kayit + tekrar karti. */
    MemoryHit logMistake(long courseId, MistakeDraft draft);

    /** Hataya tekrar sorusu ekler/gunceller. */
    void scheduleReview(long mistakeId, String question);

    UserProfileView profile(long userId);
}
