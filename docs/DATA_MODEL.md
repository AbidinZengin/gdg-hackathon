# Veri Modeli

> Ekipte birlikte alınan kararlar. Bu doküman entity'lerin tek kaynağıdır; değişiklik önce burada konuşulur.
> Veritabanı: MySQL 8.4, `utf8mb4`. Tablolar Hibernate `ddl-auto: update` ile entity'lerden oluşur.

## Genel bakış (11 entity)

```
User ─┬─ Folder ── (parent_id ile iç içe)
      │    └── Notebook
      ├─ Notebook (folder_id boş = ana sayfada)
      │    ├── Page (BLANK | PDF) ── Drawing (PEN | HIGHLIGHTER | TEXT)
      │    │                     └── Annotation (agent notları)
      │    └── Document (PDF dosyası) ── Page.document_id
      ├─ Glyph (harf kalibrasyonu)
      ├─ CheatSheetItem (defter bazında)
      ├─ Mistake (kullanıcı genelinde, tekrar durumu dahil)
      └─ AgentLog (trace)
```

`?` = boş olabilir.

## Tablolar

### User
| Alan | Açıklama |
|---|---|
| id, name, email | Kimlik |
| language, level, feedback_style | Cevap dili, seviye, cevap tarzı |
| style_profile (JSON) | Yazma tarzı: gösterim tercihleri, kısaltmalar, kendi cümlelerinden alıntılar, okuma karışıklıkları (ör. "2 ↔ z") |
| calibrated_at? | Harf kalibrasyonunun tamamlandığı an. Boşsa cevaplar Caveat fontuyla yazılır. |
| created_at | |

### Folder
| Alan | Açıklama |
|---|---|
| id, user_id, name | |
| parent_id? | Boşsa en üst seviye. İç içe olabilir; döngü backend'de engellenir. |
| created_at | |

### Notebook
| Alan | Açıklama |
|---|---|
| id, user_id | |
| folder_id? | Boşsa defter ana sayfada durur |
| title | Serbest ad ("KPSS hazırlık", "Türev çalışması") |
| description? | Agent'e bağlam olarak verilir |
| created_at, updated_at | |

### Page
| Alan | Açıklama |
|---|---|
| id, notebook_id, page_no | |
| kind | `BLANK` (boş defter sayfası) veya `PDF` (arka planında PDF sayfası) |
| background | `LINED`, `GRID`, `PLAIN` (BLANK sayfalar için) |
| document_id?, pdf_page_no?, pdf_text?, pdf_image_path? | PDF sayfasıysa: hangi dosyanın kaçıncı sayfası, çıkarılan metin, arka plan görüntüsü |
| reading (JSON) | Agent'in son okuması, satır satır: `[{line, text, latex, confidence}]` |
| read_at? | Son okuma zamanı |
| created_at, updated_at | |

- Sayfa boyutu sabittir (mantıksal birim, ör. 1000 × 1414). Bütün sayfalarda **sistem genelinde sabit bir sanal satır ızgarası** vardır; çizgili sayfada çizgilerle örtüşür, PDF sayfasında görünmez. Agent notları satır numarasıyla yerleşir.

### Drawing
| Alan | Açıklama |
|---|---|
| id | İstemcinin ürettiği UUID (senkronda aynı öğenin iki kez eklenmesini önler) |
| page_id, seq | Sayfa ve çizim sırası |
| type | `PEN`, `HIGHLIGHTER`, `TEXT` (klavyeyle yazılan metin kutusu) |
| data (JSON) | PEN/HIGHLIGHTER: `{color, width, opacity, points: [[x, y, basınç], …]}` · TEXT: `{x, y, width, text, fontSize, color}` |
| line_from, line_to | Kapladığı sanal satırlar |
| device_id | Hangi cihazın eklediği (geri al için) |
| deleted_at? | Silgi satırı silmez, bu alanı doldurur |
| created_at | |

- **Geri al / ileri al:** Her cihazda ayrı, frontend'de tutulan işlem stack'i (çizim ekleme, silme, metin düzenleme). Geri al: ekleme → `deleted_at` dolar, silme → `deleted_at` temizlenir. Stack sayfa yenilenince sıfırlanır.
- Seçili alet (renk, kalınlık) veri değildir; tarayıcının `localStorage`'ında tutulur.
- Agent, TEXT türündeki öğeleri görüntüden okumaz; metinleri doğrudan alır.

### Document
| Alan | Açıklama |
|---|---|
| id, user_id, notebook_id | PDF mevcut bir deftere eklenir |
| filename, storage_path | Dosya diskte (Docker volume), veritabanında yalnızca yolu |
| page_count, size_bytes | Sınır: 20 MB, 100 sayfa |
| status | `UPLOADED → EXTRACTING → READY / FAILED` |
| created_at | |

- **Yükleme akışı:** Her PDF sayfası için PDFBox ile metin çıkarılır (metin yoksa sayfa Claude ile okunur), sayfa PNG'ye çevrilir ve deftere `kind = PDF` olan yeni bir Page eklenir. Kullanıcı bu sayfaların üzerine kalemle yazabilir.

### Glyph
| Alan | Açıklama |
|---|---|
| id, user_id | |
| ch | Karakter (harf, rakam, sembol). İkili (binary) karşılaştırma: `ı` ile `i` ayrı. |
| sample_no | 1 veya 2 (her karakterden 2 örnek) |
| data (JSON) | Karakterin çizimi |
| width, height, baseline | Taban çizgisi ve boyut normalizasyonu için |
| created_at | |

- Kalibrasyon **isteğe bağlı**. Demo hesabı kalibre edilmiş gelir (ekipten biri bir kez yazar, seed verisine aktarılır).
- Kalibrasyon kontrolü: boş, kutudan taşan ya da beklenen karakter olarak okunamayan kutular yeniden yazdırılır.
- Yazarken: örnekler arasından rastgele seçim, boyut/eğim/konuma küçük varyasyon. Kalibre edilmemiş karakter Caveat fontuyla yazılır.
- Okurken: kalibrasyon tablosu agent'a referans olarak gönderilir.

### Annotation
| Alan | Açıklama |
|---|---|
| id, page_id, run_id | Hangi sayfa, hangi agent çalışması |
| mistake_id? | Hata/eksik notuysa ilgili Mistake. Bir hatanın "nerede yapıldığı" bu bağdan gelir. |
| line | Sanal satır numarası |
| type | `ERROR`, `MISSING`, `EXTRA`, `ALTERNATIVE`, `SUGGESTION` (Devam ettir), `STEP` (Adım adım çöz) |
| text, latex? | |
| status | `VISIBLE`, `DISMISSED` (kullanıcı kapattı; silinmez), `ACCEPTED` (öneri Tab ile kabul edildi) |
| created_at | |

### CheatSheetItem
| Alan | Açıklama |
|---|---|
| id, user_id, notebook_id | Defter bazında |
| kind | `FORMULA`, `HIGHLIGHT`, `CONCEPT` |
| title, content, latex? | |
| source_page_id? | Bilginin çıkarıldığı sayfa (el yazısı ya da PDF sayfası) |
| created_at, updated_at | |

- Kişiselleştirilmiş görünüm (özet, püf nokta, örnek soru, öncelik) saklanmaz; istendiğinde bu kayıtlardan anlık üretilir.

### Mistake
| Alan | Açıklama |
|---|---|
| id, user_id | **Kullanıcı genelinde tek kayıt.** Tekillik: `(user_id, kind, concept)` |
| kind | `ERROR` veya `MISSING` |
| concept, root_cause | Hatanın kısa etiketi ve sebebi |
| count | Kaçıncı kez yapıldığı |
| weight | Agent'in verdiği 1–3 değeri; **en son verilen** geçerlidir |
| severity | `count × weight` |
| first_seen, last_seen | |
| review_step | 0–3 (aralıklar: 1, 3, 7, 14 gün) |
| next_review_at? | Bir sonraki tekrar zamanı. Öğrenildiyse boş. |
| review_question? | Agent'in ürettiği tekrar sorusu |
| notified_at? | Kullanıcıya bildirildiği an |
| learned_at? | 14 günlük tekrar da doğruysa dolar |

- **Hata yapıldığında:** `count++`, `weight` güncellenir, `severity` yeniden hesaplanır, `review_step = 0`, `next_review_at = +1 gün`, `learned_at` temizlenir. Sayfaya `mistake_id`'li bir Annotation yazılır.
- **Tekrar akışı:**
  ```
  hata → 1 gün → 3 gün → 7 gün → 14 gün → öğrenildi
            ↑_______ yanlış cevap: 1 güne döner _______|
  ```
- **Bildirim:** Tablo yok. Scheduler her dakika `next_review_at <= şimdi` ve `notified_at` boş olan kayıtları bulur, soru yoksa agent'a ürettirir, WebSocket ile kart olarak gönderir, `notified_at`'i doldurur. Uygulama kapalıysa "Bugün tekrar et" listesi aynı sorguyla gelir. E-posta/telefon bildirimi kapsam dışı.

### AgentLog
| Alan | Açıklama |
|---|---|
| id, run_id | Bir agent çalışmasının adımları `run_id` ile gruplanır |
| user_id, page_id? | Yabancı anahtar yok (trace yazımı hızlı ve agent'i bloklamasın diye) |
| mode | `CHECK`, `CONTINUE`, `SOLVE` veya tekrar sorusu üretimi |
| seq, tool, duration_ms, summary, status | Trace paneli |
| created_at | |

## Okuma ve hata payı
- Agent her satırı güven puanıyla döndürür:
  - **Yüksek:** normal değerlendirilir.
  - **Orta:** öğrenciye sorulur ("`x²` olarak okudum, doğru mu?"); onay gelmeden o satıra hata denmez.
  - **Düşük:** "okunamadı" notu düşülür, **hata işaretlenmez**.
- Öğrencinin düzelttiği okuma hataları `User.style_profile` içine kaydedilir ve sonraki okumalarda ipucu olarak verilir.

## Yazma tarzı
- Agent belirli aralıklarla öğrencinin yazdıklarından (`Page.reading` ve TEXT öğeleri) `style_profile` çıkarır: gösterim tercihleri, adım sıklığı, cümle tarzı, 5–10 kısa alıntı.
- Cevaplar ve cheat sheet kayıtları bu profile ve alıntılara göre, öğrencinin kendi ifadesiyle yazılır.

## Kapsam dışı
- Yapay zekâ ile el yazısı üretimi
- E-posta/telefon bildirimi

## Henüz karar verilmemiş
- Gerçek kullanıcı girişi mi, yalnızca demo hesabı mı?
- Redis kullanılacak mı? (Öneri: hayır; tek backend kopyasında Spring'in bellek içi broker'ı yeterli.)
