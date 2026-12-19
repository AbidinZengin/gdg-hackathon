package com.gdg.notebook.agent;

import java.util.List;
import java.util.Map;

/**
 * AI paketinin hafizaya tek erisim noktasi. Backend (MemoryService) uygular.
 * AI tarafi bu arayuz disinda hicbir repository'ye dokunmaz.
 */
public interface MemoryPort {

    /** Once defterin icinde, sonra kullanicinin diger defterlerinde arar. Hatalar kullanici geneli. */
    List<MemoryHit> search(long userId, long notebookId, String query);

    MemoryHit upsertCheatSheet(long userId, long notebookId, CheatSheetDraft draft);

    /** Ayni (kullanici, tur, kavram) varsa count++ ve tekrar sureci bastan baslar; yoksa yeni kayit. */
    MemoryHit logMistake(long userId, MistakeDraft draft);

    /** Hataya tekrar sorusu yazar. */
    void setReviewQuestion(long mistakeId, String question);

    UserProfileView profile(long userId);

    /** Yazma tarzi profilini gunceller (gosterim tercihleri, alintilar, okuma karisikliklari). */
    void updateStyleProfile(long userId, Map<String, Object> styleProfile);
}
