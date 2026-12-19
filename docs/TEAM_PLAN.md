# Ekip Planı: Akıllı Çalışma Defteri

> Tek sayfalık ortak plan. Herkes önce bunu okusun. **Bölüm 4'teki sözleşmeler ilk 30 dakikada birlikte dondurulur.** Sonra herkes kendi katmanında, diğerlerini beklemeden sahte verilerle (mock) çalışır.

## 1. Ürün tek cümlede

Tablet ve bilgisayarda canlı senkronize çalışan bir el yazısı defteri. Agent hataları bulur, bir sonraki adımı önerir, çözümü adım adım gösterir. Her şeyi öğrencinin kişisel **cheat sheet**'ine ve **hata/eksik günlüğüne** kaydeder, sonra zamanı gelince öğrenciye tekrar sorar.

## 2. Kullanıcı senaryosu (aynı zamanda 5 dakikalık demo)

1. Ayşe tablette `d/dx sin(x²)` sorusunu çözüyor. Yazdıkları PC'de anında görünüyor.
2. Takılınca **Devam ettir**'e basıyor. Satırın sonunda silik bir öneri beliriyor, Ayşe Tab ile kabul ediyor.
3. **Kontrol et**'e basıyor. Turuncu not: *"İç fonksiyonun türevi eksik. Bu eksiği 2. kez yapıyorsun."*
4. **Adım adım çöz**'e basıyor. Mavi el yazısıyla her tıklamada bir adım yazılıyor.
5. Arka planda cheat sheet'e zincir kuralı ekleniyor. Hata, önem derecesi "yüksek" olarak kaydediliyor.
6. Ertesi gün **"Bugün tekrar et"** kartında `d/dx e^(3x²)` sorusu çıkıyor. Ayşe doğru çözüyor ve önem derecesi düşüyor.
7. Cheat sheet'te formüllerin altında **"Püf noktaların: iç türevi unutma"** bölümü var.

## 3. Kapsam

| Kapsamda | Koşullu | Kapsam dışı |
|---|---|---|
| Defter (kalem, silgi, geri al) ve tablet–PC senkronu | **Devam ettir**: 17:00'de çalışmıyorsa kesilir | Lasso seçim |
| Kontrol et, Adım adım çöz | | Klasör düzenleme ekranı |
| Otomatik cheat sheet ve "Püf noktaların" | | Metin kutusu |
| Hata/eksik günlüğü, önem derecesi | | Not alma paterni analizi |
| "Bugün tekrar et" kartı | | |
| Agent trace paneli, demo hesabı, seed veriler | | |

## 4. Ortak sözleşmeler (ilk 30 dakikada dondurulur)

### 4.1 Teknoloji yığını
- **Backend:** Java 21, Spring Boot 3 (Web, WebSocket/STOMP, Data JPA, Scheduling)
- **Veritabanı:** MySQL 8.4 (utf8mb4)
- **AI:** Anthropic Java SDK (`com.anthropic:anthropic-java`), model `claude-opus-5-5`
- **Matematik doğrulama:** Symja (Java CAS). Yedek plan: küçük bir SymPy servisi.
- **Frontend:** React + Vite, HTML5 Canvas, `@stomp/stompjs`, Caveat fontu
- **Deploy:** Docker Compose (nginx + backend + mysql) → `http://group5.gdgoncampusyu.com`

### 4.2 Agent modları
| Mod | Girdi | Çıktı |
|---|---|---|
| `CHECK` | Sayfa görüntüsü | Hata ve eksikler (satır numarası + açıklama + hafıza atfı). Doğru cevap verilmez. |
| `CONTINUE` | Sayfa görüntüsü + son satırın kutusu | Tek adımlık öneri (`suggestion`) |
| `SOLVE` | Sayfa görüntüsü | Adımlar (`steps[]`). Ekranda tıkladıkça birer birer açılır. |

### 4.3 REST uçları
| Metot | Yol | Açıklama |
|---|---|---|
| POST | `/api/auth/demo` | Demo hesabıyla giriş → `{userId, token}` |
| GET | `/api/courses` | Ders/klasör ağacı |
| GET | `/api/courses/{id}/cheatsheet` | Cheat sheet (formül, konsept, vurgu, püf noktası) |
| GET | `/api/courses/{id}/mistakes` | Hata/eksik günlüğü |
| POST | `/api/agent/run` | `{roomId, courseId, mode, imageBase64, lastLineBox?}` → `{runId}`. Sonuç WebSocket'ten gelir. |
| GET | `/api/reviews/today` | Bugünkü tekrar kartları |
| POST | `/api/reviews/{id}/answer` | `{imageBase64}` → agent `CHECK` ile değerlendirir |

### 4.4 WebSocket (STOMP) konuları
| Konu | Yön | İçerik |
|---|---|---|
| `/app/room/{roomId}/stroke` → `/topic/room/{roomId}/strokes` | İstemci → herkes | `{points[], color, width, tool}` |
| `/topic/room/{roomId}/trace` | Sunucu → istemci | `{runId, tool, durationMs, summary, status}` |
| `/topic/room/{roomId}/result` | Sunucu → istemci | `AgentResult` (4.5) |
| `/topic/user/{userId}/memory` | Sunucu → istemci | Cheat sheet veya hata günlüğü değişti (sol panel yenilenir) |

### 4.5 `AgentResult` JSON
```json
{
  "runId": "uuid",
  "mode": "CHECK | CONTINUE | SOLVE",
  "items": [
    { "type": "ERROR | MISSING | EXTRA | ALTERNATIVE",
      "line": 3,
      "text": "İç fonksiyonun türevi eksik",
      "memoryRef": { "kind": "MISTAKE", "id": 12, "count": 2 } }
  ],
  "suggestion": { "text": "= cos(x²) · 2x", "latex": "=\\cos(x^2)\\cdot 2x" },
  "steps": [ { "index": 1, "latex": "...", "reason": "Dış fonksiyonun türevi" } ]
}
```

### 4.6 Veritabanı tabloları
```
users          (id, name, email)
profiles       (user_id, preferences JSON)           -- özet / püf nokta / örnek soru, seviye
courses        (id, user_id, name)
pages          (id, course_id, strokes JSON, updated_at)
cheatsheet_items (id, course_id, kind, title, content, latex, source_page_id, updated_at)
               -- kind: FORMULA | CONCEPT | HIGHLIGHT | TIP
mistakes       (id, course_id, kind, concept, root_cause, count, severity, assisted, last_seen)
               -- kind: ERROR | MISSING ; assisted = SOLVE ile mi bitirildi
reviews        (id, mistake_id, question, box, due_at, last_result)
agent_logs     (id, run_id, tool, duration_ms, summary, status, created_at)
```

### 4.7 AI ↔ Backend Java arayüzleri (paketler arasındaki tek bağlantı)
```java
// Backend sahibi uygular, AI sahibi kullanır (o zamana kadar mock ile)
interface MemoryPort {
  List<MemoryHit> search(long courseId, String query);
  void upsertCheatSheet(long courseId, CheatSheetItem item);
  Mistake logMistake(long courseId, MistakeDraft draft);   // aynı kavramsa count++
  void scheduleReview(long mistakeId, String question);
  UserProfile profile(long userId);
}
interface TraceSink { void emit(String runId, String tool, long ms, String summary); }

// AI sahibi uygular, backend sahibi çağırır
interface AgentOrchestrator {
  AgentResult run(AgentRequest req, TraceSink trace);       // CHECK | CONTINUE | SOLVE
  ReviewQuestion makeReviewQuestion(Mistake m, TraceSink trace);
}
```

## 5. Roller

### Kişi A: AI orkestrasyonu (`agent` paketi)
**Sorumluluk:** Uygulamanın beyni. Check, Devam ve Çöz modlarındaki bütün kararlar burada verilir.
- `AgentOrchestrator`: Claude tool döngüsü (manuel döngü, her tool çağrısında `TraceSink.emit`)
- `PersonalizationRouter`: profil + hata geçmişi + ders → kişisel plan (ton, seviye, format)
- `ToolPolicy`: moda ve plana göre Claude'a hangi tool'ların sunulacağı. Örneğin CHECK modunda çözüm alanı yok. Kural kodda uygulanır.
- Tool'lar: `read_handwriting` (vision), `search_memory`, `verify_math` (Symja), `save_to_memory`
- Prompt'lar ve yapılandırılmış çıktı → `AgentResult`
- Tekrar sorusu üretimi (`makeReviewQuestion`)
- **İlk iş (ilk 45 dk):** 5 el yazısı fotoğrafla okuma testi ve 10 türev adımıyla Symja testi
- **Bitti sayılır:** Mock `MemoryPort` ile 3 mod da gerçek Claude çağrısıyla doğru `AgentResult` döndürüyor.

### Kişi B: Backend ve veritabanı (`api`, `ws`, `persistence`, `scheduler` paketleri)
**Sorumluluk:** Veri, iletişim ve sunucu.
- Spring Boot iskeleti, MySQL, JPA entity'leri (4.6), seed verisi (demo kullanıcısı Ayşe: 3 ders, 2–3 cheat sheet kaydı, 1 adet "iç türevi unutma" hatası)
- REST uçları (4.3), STOMP odası ve yayınları (4.4)
- `MemoryPort` gerçek uygulaması (arama, upsert, `count++`, önem hesabı: `count × temel kavram ağırlığı`)
- `TraceSink` → `agent_logs` tablosu + `/trace` yayını
- `@Scheduled` tekrar işi: zamanı gelen `reviews` kayıtları için `makeReviewQuestion` çağrılır. Leitner kutuları: 1, 2, 4, 7 gün. Demo için "dakika modu".
- Docker Compose, nginx, `.env`, VM'e deploy, güvenlik duvarı (yalnızca 22 ve 80 açık)
- **Bitti sayılır:** Mock bir agent ile uçtan uca akış canlı sunucuda çalışıyor.

### Kişi C: Frontend (`frontend/`)
**Sorumluluk:** Kullanıcının gördüğü her şey.
- Giriş ekranı: "Demo hesabıyla başla"
- Defter: çizgili/kareli canvas, kalem (Pointer Events, basınç), silgi, geri al, "Örnek çözüm yükle"
- STOMP ile stroke senkronu ve oda linki/QR
- Üç buton: **Kontrol et / Devam ettir / Adım adım çöz**
- Sonuçların çizimi: renkli notlar satır hizasında, sayfa kenarında, Caveat fontuyla. Hayalet öneri ve Tab ile kabul. Adımların tıklayınca birer birer açılması.
- Sol panel: ders → Cheat sheet / Hatalarım (canlı güncellenir)
- Agent trace çekmecesi, "Bugün tekrar et" kartı
- **Bitti sayılır:** Mock `AgentResult` JSON'u ile bütün ekranlar çalışıyor, tablet ve PC'de test edildi.

## 6. Zaman çizelgesi

| Zaman | Kişi A (AI) | Kişi B (Backend/DB) | Kişi C (Frontend) |
|---|---|---|---|
| İlk 30 dk | **Birlikte:** Bölüm 4'teki sözleşmeleri dondurun | | |
| +1:30 | Okuma ve Symja testi, CHECK modu (mock hafıza) | İskelet, DB, seed, REST, STOMP | Canvas, araçlar, senkron |
| +3:00 | **Entegrasyon 1:** gerçek agent ile CHECK uçtan uca + **ilk deploy** | | |
| +4:30 | SOLVE, router, policy | MemoryPort, scheduler, trace | Sonuç çizimi, sol panel, trace |
| +5:30 | **Entegrasyon 2:** hafıza atfı ("2. kez") ve tekrar kartı canlıda çalışıyor | | |
| 17:00 | CONTINUE (koşullu) | Deploy sağlamlaştırma | Cila, tablet testi |
| 18:00 | **Demo provası** (senaryo, Bölüm 2) | | |
| 18:30 | Yeni özellik eklenmez. Canlı link, README ve public repo kontrolü. | | |
| 19:00 | Teslim formu | | |

## 7. Çalışma kuralları
- Herkes kendi dalında çalışır: `ai/*`, `backend/*`, `frontend/*`. `main`'e küçük ve sık birleştirme yapılır.
- `.env` asla commit edilmez. Yeni değişkenler `.env.example`'a eklenir.
- Sözleşmeyi (Bölüm 4) değiştirmek gerekiyorsa önce diğer ikisine haber verilir.
- Sahte AI yanıtı sadece mock olarak, geliştirme sırasında kullanılır. Canlıda her yanıt gerçek Claude çağrısından gelir.
- Takılan kişi 15 dakika içinde sesini yükseltir.

## 8. Jüri sorularına hazır cevaplar
- **"Neden agent?"** Tool seçimini Claude yapıyor (İngilizce bir sayfada doğrulama tool'unu çağırmıyor), hafıza okunup yazılıyor, döngü kendini besliyor. Trace panelinde hepsi görünüyor.
- **"Model çözümü yine de verirse?"** CHECK modunda çözüm alanı Claude'a hiç sunulmuyor (`ToolPolicy`). Bu kural kodda.
- **"Eğitim etkisi?"** Korumasız AI kullanımı Türkiye'deki bir deneyde sınav sonucunu %17 düşürdü (PNAS 2025). Biz yardımı dozluyoruz ve yardım alınan konuyu sonra tekrar soruyoruz.
