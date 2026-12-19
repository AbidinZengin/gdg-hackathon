package com.gdg.notebook.seed;

import com.gdg.notebook.entity.*;
import com.gdg.notebook.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/**
 * Demo hesabi (Ayse) ve senaryo verisi. Sadece demo kullanicisi yoksa calisir.
 * "Bu eksigi 2. kez yapiyorsun" uyarisinin ilk Check'te cikmasi buradaki zincir kurali kaydina bagli.
 * Harf kalibrasyonu burada YOK: gercek el yazisi olmali, ekipten biri yazip seed'e ekleyecek.
 */
@Component
public class DemoDataSeeder implements CommandLineRunner {

    public static final String DEMO_EMAIL = "demo@group5.local";
    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    private final UserRepository users;
    private final FolderRepository folders;
    private final NotebookRepository notebooks;
    private final PageRepository pages;
    private final CheatSheetItemRepository cheatSheet;
    private final MistakeRepository mistakes;

    public DemoDataSeeder(UserRepository users, FolderRepository folders, NotebookRepository notebooks,
                          PageRepository pages, CheatSheetItemRepository cheatSheet, MistakeRepository mistakes) {
        this.users = users;
        this.folders = folders;
        this.notebooks = notebooks;
        this.pages = pages;
        this.cheatSheet = cheatSheet;
        this.mistakes = mistakes;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (users.findByEmail(DEMO_EMAIL).isPresent()) {
            return;
        }
        User ayse = new User("Ayşe (Demo)", DEMO_EMAIL);
        ayse.setLanguage("tr");
        users.save(ayse);

        Folder okul = folders.save(new Folder(ayse, null, "Okul"));
        Folder mat = folders.save(new Folder(ayse, okul, "Matematik 1"));

        Notebook turev = notebooks.save(new Notebook(ayse, mat, "Türev çalışması"));
        notebooks.save(new Notebook(ayse, null, "Hızlı notlar"));
        pages.save(new Page(turev, 1, PageKind.BLANK));

        cheatSheet.save(new CheatSheetItem(ayse, turev, CheatSheetKind.FORMULA, "Kuvvet kuralı",
                "Üs başa iner, üs bir azalır.", "\\frac{d}{dx}x^n = n x^{n-1}"));
        cheatSheet.save(new CheatSheetItem(ayse, turev, CheatSheetKind.FORMULA, "Sinüsün türevi",
                "sin'in türevi cos'tur.", "\\frac{d}{dx}\\sin x = \\cos x"));

        Mistake chain = new Mistake(ayse, MistakeKind.MISSING, "Zincir kuralı - iç türev",
                "Bileşke fonksiyonda iç fonksiyonun türevi ile çarpılmadı.", 2);
        chain.setNextReviewAt(Instant.now().plusSeconds(24 * 3600));
        mistakes.save(chain);

        log.info("Demo verisi olusturuldu: {} (userId={})", DEMO_EMAIL, ayse.getId());
    }
}
