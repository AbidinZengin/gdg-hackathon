# Mimari: Akıllı Not Defteri

Hedef: Fikri daraltmadan, **büyüyebilen** bir iskelet kurmak. 8 saatte her katmandan bir dilim çalışsın, yeni özellikler sonradan "eklenti" olarak takılabilsin.

## 0. Temel fikir: Her şey bir olay (event)

Uygulamanın omurgası, append-only bir **olay günlüğü**. Kalem darbesi, silme, checkpoint, ipucu isteği, verilen cevap, zamanı gelen tekrar: Hepsi tek bir tabloya olay olarak yazılır.

Bu üç şey sağlar:
- **"Not alma paterni"** zaten kaydedilmiş olur. Duraksama, silme, aynı satırı yeniden yazma gibi sinyaller ham veriden hesaplanır. Görüntüye değil **sürece** bakarız, Goodnotes'tan farkımız da bu.
- **Checkpoint sonrası bağlam:** Agent'a "son checkpoint'ten beri ne oldu" sorusunun cevabı tek bir sorguyla verilir.
- **Ölçeklenme:** Yeni bir özellik eklemek, yeni bir olay tipi ya da yeni bir tüketici eklemek demek. Mevcut kod değişmez.

## 1. Genel akış

```
 [Tablet: Kalem/Canvas]        [PC: Panel]
        |  stroke, checkpoint        ^  ipucu, hata, tekrar kartı
        v                            |
   ------------- WebSocket (oturum kodu / QR) -------------
                          |
                   [FastAPI Backend]
                          |
     +--------------------+----------------------+
     |                    |                      |
 [Event Store]     [Agent Orkestratörü]    [Zamanlayıcı]
  Postgres JSONB    Claude + tool loop      tekrar zamanı gelince
     ^                    |                  soru üret, gönder
     |        +-----------+------------+
     |        |           |            |
     |   read_handwriting verify_*    memory tools
     |   (vision)         (sympy vb.)  (profil, hata, tekrar)
     +--------------------------------------------+
```

## 2. Mimari kararlar (ADR)

| # | Karar | Seçim | Neden |
|---|---|---|---|
| A1 | Backend dili | **Python + FastAPI** | Matematik doğrulamada sympy Python'da. Anthropic SDK'sı, async desteği ve WebSocket bir arada. |
| A2 | Veritabanı | **PostgreSQL** (JSONB olay tablosu ve birkaç ilişkisel tablo) | Olay günlüğü esnek kalıyor, profil ve tekrar tabloları sorgulanabiliyor. Docker ile tek komutla ayağa kalkıyor. |
| A3 | Tablet–PC entegrasyonu | **Aynı web uygulaması ve WebSocket "oda"sı.** PC'de QR gösterilir, tablet okutup aynı oturuma katılır. | Native uygulama yazmak gerekmiyor. iPad Safari ve Android Chrome kalem basıncını (Pointer Events) destekliyor. Canvas ve `ws://` HTTP üzerinde çalışıyor. |
| A4 | Agent döngüsü | **Claude Messages API ile kendi döngümüz** (manuel tool loop) | Her tool çağrısını loglamak, ipucu seviyesini kodla sınırlamak ve demoda adımları göstermek istiyoruz. Bu kontrol, döngüyü kendimiz yazınca mümkün. Jüriye her satırını açıklayabiliriz. Managed Agents bir alternatif olabilirdi, ama kendi VM'imizde çalışacak ve beta durumunda. |
| A5 | Model | `claude-opus-5-5`, adaptive thinking | Görsel (el yazısı) okuma ve tool kullanımı için. Maliyet ve hız sonra ölçülüp ayarlanır. |
| A6 | Doğrulama | **Checker eklenti arayüzü:** `Checker.verify(steps) -> [StepResult]` | MVP'de `MathChecker` (sympy) var. `CodeChecker` (test çalıştırma) ve `TextChecker` (LLM rubriği) sonradan aynı arayüze takılır. **Ölçeklenmenin anahtarı bu.** |
| A7 | Pedagojik koruma | **Kademeli ipucu.** Model önce yeri gösterir, sonra kavramı, en son çözümü. Son cevap ancak N ipucundan sonra ve öğrenci isterse verilir. Bu sınır kodda uygulanır, prompt'a bırakılmaz. | Türkiye'deki PNAS deneyinde korumasız AI sınav sonucunu %17 düşürdü, korumalı tutor ise zarar vermedi. |
| A8 | Aralıklı tekrar | **Leitner kutuları** (5 kutu: 1, 2, 4, 7, 15 gün) | Basit ve açıklanabilir. Sonradan FSRS'e geçmek için yalnızca `schedule()` fonksiyonu değişir. Demo için "dakika modu" var. |
| A9 | Deploy | **Docker Compose:** nginx + api + db. `restart: always`, sırlar `.env` içinde. | Tek komutla kurulum ve sunucu yeniden başlarsa servisler kendiliğinden ayağa kalkar. Bunlar altyapı puanını etkiliyor. |
| A10 | Frontend | **React + Vite**, canvas için `perfect-freehand` | Hafif. Stroke verisine doğrudan erişiyoruz. tldraw lisans filigranı nedeniyle tercih edilmedi. |

## 3. Veri modeli (ilk sürüm)

```sql
sessions   (id, code, student_id, subject, created_at)
events     (id, session_id, type, payload JSONB, ts)        -- append-only
           -- type: stroke | erase | checkpoint | hint_request | hint_given
           --       | step_result | answer | review_due | review_answer
mistakes   (id, student_id, session_id, step_latex, error_type, concept, note, ts)
           -- error_type: concept | procedure | careless | notation
reviews    (id, student_id, mistake_id, question, box, due_at, last_result)
profiles   (student_id, concept_stats JSONB, pattern_stats JSONB)
```

## 4. Agent araçları (tools)

| Tool | Ne yapar | Tür |
|---|---|---|
| `get_context(session_id, since_checkpoint)` | Son checkpoint'ten bu yana gelen olaylar ve süreç sinyalleri (duraksama, silme) | DB |
| `read_handwriting(image_id)` | Bölgenin görselini satır satır LaTeX ve metne çevirir | Vision |
| `verify_steps(steps, domain)` | İlgili Checker ile her adımı doğrular | Deterministik |
| `get_profile(student_id)` | Geçmiş hata tipleri ve zayıf kavramlar | DB |
| `log_mistake(...)` | Hatayı sınıflandırılmış olarak kaydeder | DB |
| `give_hint(level, text)` | İpucunu panele gönderir. Seviye sınırını kod denetler. | WS |
| `create_review(mistake_id, question)` | Hatadan yeni bir soru üretir ve Leitner kutusuna koyar | DB |

Akış: `checkpoint` olayı gelir → orkestratör `get_context` → `read_handwriting` → `verify_steps` → hata varsa `log_mistake` ve `create_review` → istenirse `give_hint`.

## 5. Önce yapılacak araştırmalar (ilk 45 dakika, paralel)

| # | Soru | Nasıl test edilir | Karar kriteri |
|---|---|---|---|
| R1 | Model Türkçe el yazısı matematiği ne kadar doğru okuyor? | 10 örnek çözüm fotoğrafı, çıktı LaTeX elle kontrol edilir | 10 örnekten en az 8'i doğruysa devam. Değilse öğrenciye "okunanı onayla" adımı eklenir. |
| R2 | sympy, türev ve integral adımlarının denkliğini kontrol edebiliyor mu? | `simplify(a - b) == 0` ile 10 adım çifti denenir | Çalışmayan adım tipleri için LLM tabanlı doğrulamaya düşülür (ve bu loglanır). |
| R3 | Sponsor LLM anahtarı hangi sağlayıcının, hangi modelleri kapsıyor, limiti ne? | Organizasyondan öğrenilir, tek bir test çağrısı yapılır | A5 kararı buna göre kesinleşir. |
| R4 | Tabletin tarayıcısında kalem basıncı ve WebSocket HTTP üzerinden çalışıyor mu? | Kalem destekli bir tablette basit bir canvas sayfası denenir | Çalışmıyorsa tabletten fotoğraf yükleme yoluna geçilir. |
| R5 | "Not alma paterni" olarak hangi sinyaller ölçülecek? | Ekip 10 dakika tartışır | En fazla 3 sinyal seçilir: duraksama süresi, silme sayısı, aynı satırı yeniden yazma. |
| R6 | Bir checkpoint ne kadar sürede yanıtlanmalı? | R1 testi sırasında süre ölçülür | Hedef 8 saniyenin altı. Aşılırsa adımlar akış (stream) olarak gösterilir. |

## 6. Üç kişilik iş bölümü

İlk 30 dakikada **sözleşme** birlikte yazılır: olay JSON şeması, WebSocket mesaj tipleri ve tool girdi/çıktıları. Sonra herkes kendi katmanında, sözleşmeye karşı çalışır. Diğer katman hazır olana kadar sahte veriyle (mock) ilerlenir.

### Kişi 1: Frontend ve cihaz
- Canvas: kalem, basınç, silgi, geri al. Stroke olaylarının yakalanıp WebSocket'e gönderilmesi.
- Checkpoint ve "ipucu iste" butonları.
- PC paneli: oturum QR kodu, canlı ipucu akışı, hata defteri, tekrar kartları, süreç sinyalleri grafiği.
- Araştırma: R4.

### Kişi 2: Agent ve AI
- Orkestratör döngüsü, tool tanımları, sistem prompt'u.
- `read_handwriting` (vision), `MathChecker` (sympy), Checker arayüzü.
- İpucu merdiveni (A7), hatadan soru üretme.
- Araştırma: R1, R2, R6.

### Kişi 3: Backend, veri ve deploy
- FastAPI, WebSocket oda yönetimi, Postgres şeması, olay deposu.
- Süreç sinyallerinin hesaplanması (duraksama, silme, yeniden yazma).
- Zamanlayıcı (Leitner), tekrar zamanı gelen soruların gönderilmesi.
- Docker Compose, nginx, VM'e deploy, `.env`, README.
- Araştırma: R3, R5.

## 7. Zaman planı

| Saat | Hedef |
|---|---|
| +0:30 | Sözleşme hazır, repo iskeleti kuruldu, araştırmalar başladı |
| +1:15 | Araştırma kararları alındı (R1–R6) |
| +2:30 | **İlk uçtan uca akış:** tablette yaz → checkpoint → agent → panelde sonuç (sahte checker ile bile olsa) |
| +3:00 | **Sunucuya ilk deploy.** Son saate bırakılmaz. |
| 17:00 | Özellikler tamamlandı: hata defteri, tekrar soruları, süreç sinyalleri |
| 18:00 | Son deploy, demo senaryosu ve test hesabı hazır |
| 18:30 | Yeni özellik eklenmez. Canlı link, README ve repo görünürlüğü kontrol edilir. |
| 19:00 | Code freeze, teslim formu |

## 8. Ölçeklenme yol haritası (8 saat sonrası, jüriye anlatmak için)
- Yeni alanlar: `CodeChecker`, `ChemChecker`, `TextChecker` (yalnızca yeni bir Checker eklenir).
- Dersi veren hocaya sınıf geneli hata haritası (aynı olay günlüğünden yeni bir görünüm).
- Leitner'dan FSRS'e geçiş (yalnızca `schedule()` değişir).
- Çoklu cihaz ve ortak çalışma: aynı odaya birden fazla öğrenci katılabilir.
