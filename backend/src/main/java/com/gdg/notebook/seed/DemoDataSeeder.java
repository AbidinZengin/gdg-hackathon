package com.gdg.notebook.seed;

import com.gdg.notebook.memory.ReviewPlanner;
import com.gdg.notebook.persistence.entity.*;
import com.gdg.notebook.persistence.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

/**
 * Demo hesabi (Ayse) ve senaryo verisi. Sadece demo kullanicisi yoksa calisir (idempotent).
 * "Bu eksigi 2. kez yapiyorsun" uyarisinin ilk Check'te cikmasi buradaki zincir kurali kaydina bagli.
 */
@Component
public class DemoDataSeeder implements CommandLineRunner {

    public static final String DEMO_EMAIL = "demo@group5.local";
    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);

    private final UserRepository users;
    private final ProfileRepository profiles;
    private final CourseRepository courses;
    private final PageRepository pages;
    private final CheatSheetItemRepository cheatSheet;
    private final MistakeRepository mistakes;
    private final ReviewRepository reviews;
    private final ReviewPlanner planner;

    public DemoDataSeeder(UserRepository users, ProfileRepository profiles, CourseRepository courses, PageRepository pages,
                          CheatSheetItemRepository cheatSheet, MistakeRepository mistakes, ReviewRepository reviews,
                          ReviewPlanner planner) {
        this.users = users;
        this.profiles = profiles;
        this.courses = courses;
        this.pages = pages;
        this.cheatSheet = cheatSheet;
        this.mistakes = mistakes;
        this.reviews = reviews;
        this.planner = planner;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (users.findByEmail(DEMO_EMAIL).isPresent()) {
            return;
        }
        User ayse = users.save(new User("Ayşe (Demo)", DEMO_EMAIL));
        profiles.save(new Profile(ayse, Map.of("style", "puf_nokta", "level", "orta", "language", "tr")));

        Course mat = courses.save(new Course(ayse, "Matematik 1"));
        Course fiz = courses.save(new Course(ayse, "Fizik 2"));
        Course ing = courses.save(new Course(ayse, "İngilizce"));
        pages.save(new Page(mat, "Türev çalışması"));

        cheatSheet.save(new CheatSheetItem(mat, CheatSheetKind.FORMULA, "Kuvvet kuralı",
                "Üs başa iner, üs bir azalır.", "\\frac{d}{dx}x^n = n x^{n-1}"));
        cheatSheet.save(new CheatSheetItem(mat, CheatSheetKind.FORMULA, "Sinüsün türevi",
                "sin'in türevi cos'tur.", "\\frac{d}{dx}\\sin x = \\cos x"));
        cheatSheet.save(new CheatSheetItem(fiz, CheatSheetKind.FORMULA, "Coulomb yasası",
                "k = 8.99e9 N·m²/C², r: yükler arası uzaklık (m).", "F = k\\frac{q_1 q_2}{r^2}"));
        cheatSheet.save(new CheatSheetItem(fiz, CheatSheetKind.CONCEPT, "Elektrik alan",
                "Birim pozitif yüke etki eden kuvvet. Birimi N/C.", "\\vec{E} = \\vec{F}/q"));
        cheatSheet.save(new CheatSheetItem(ing, CheatSheetKind.CONCEPT, "derivative",
                "türev. Örnek: The derivative of sin x is cos x.", null));

        Mistake chain = mistakes.save(new Mistake(mat, MistakeKind.MISSING, "Zincir kuralı - iç türev",
                "Bileşke fonksiyonda iç fonksiyonun türevi ile çarpılmadı.", true));
        reviews.save(new Review(chain, null, planner.dueFor(1)));

        log.info("Demo verisi olusturuldu: {} (userId={})", DEMO_EMAIL, ayse.getId());
    }
}
