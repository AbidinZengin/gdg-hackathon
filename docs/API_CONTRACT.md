# Frontend API Sözleşmesi

> Backend'in bugünkü davranışı (`backend/data-model` dalı). Veri modeli: [DATA_MODEL.md](DATA_MODEL.md).
> Değişiklik gerekiyorsa önce backend sorumlusuyla konuşulur.

## Genel
| | |
|---|---|
| REST taban adresi | `/api` (yerelde `http://localhost:8080/api`) |
| WebSocket (STOMP) | `/ws` (yerelde `ws://localhost:8080/ws`), istemci: `@stomp/stompjs` |
| Format | JSON, UTF-8. Tarihler ISO-8601 (UTC). |
| Kimlik | Yalnızca demo girişi var; dönen `userId` ilgili isteklerde gönderilir. |
| CORS | Yerelde `http://localhost:5173` izinli (`APP_CORS_ALLOWED_ORIGINS`). |
| Hatalar | `400` geçersiz istek, `403` başkasının klasörü, `404` bulunamadı, `413` dosya çok büyük. Gövde: `{"status": 400, "error": "...", "path": "..."}` |

## Sayfa geometrisi (frontend aynı değerleri kullanmalı)
| Sabit | Değer |
|---|---|
| Sayfa boyutu (mantıksal birim) | `1000 × 1414` |
| Sanal satır yüksekliği | `40` → satır sayısı 36 |
| Satır numarası | `floor(y / 40) + 1` (1'den başlar) |

- Bütün koordinatlar (çizim noktaları, metin kutusu konumu) **mantıksal birimde** gönderilir. Ekran boyutuna ölçekleme frontend'in işidir.
- Agent notları `line` alanıyla gelir; not o satırın hizasına, sayfa kenarına yazılır.

---

## 1. Giriş ve kullanıcı

### `POST /api/auth/demo`
Demo hesabıyla giriş.
```json
{ "userId": 1, "name": "Ayşe (Demo)" }
```

### `GET /api/users/{userId}`
```json
{ "id": 1, "name": "Ayşe (Demo)", "language": "tr", "level": "orta", "feedbackStyle": null, "calibratedAt": null }
```
`calibratedAt` boşsa agent notları Caveat fontuyla çizilir.

### `PUT /api/users/{userId}/preferences`
Gönderilmeyen alan değişmez.
```json
{ "language": "tr", "level": "orta", "feedbackStyle": "puf_nokta" }
```
Cevap: `GET /api/users/{userId}` ile aynı.

---

## 2. Kütüphane (klasör + defter)

### `GET /api/users/{userId}/library`
Sol panel. Ağaç frontend'de kurulur: klasörler `parentId` ile, defterler `folderId` ile bağlanır. `null` = en üst seviye / ana sayfa.
```json
{
  "folders": [
    { "id": 1, "parentId": null, "name": "Okul" },
    { "id": 2, "parentId": 1, "name": "Matematik 1" }
  ],
  "notebooks": [
    { "id": 1, "folderId": 2, "title": "Türev çalışması", "description": null, "updatedAt": "2026-12-19T12:21:01Z" },
    { "id": 2, "folderId": null, "title": "Hızlı notlar", "description": null, "updatedAt": "2026-12-19T12:21:01Z" }
  ]
}
```

### `POST /api/folders` → `201`
```json
{ "userId": 1, "parentId": 2, "name": "Türev alt" }
```
Cevap: `{ "id": 3, "parentId": 2, "name": "Türev alt" }`

### `PATCH /api/folders/{id}`
Yeniden adlandırma ve/veya taşıma. Klasörü kendi alt klasörüne taşımak `400` döner.
```json
{ "name": "Yeni ad" }
{ "parentId": 5 }
{ "moveToRoot": true }
```

### `DELETE /api/folders/{id}` → `204`
**Kalıcı silme.** Klasörün içindeki her şey de silinir: alt klasörler, defterler, sayfalar, çizimler, agent notları, cheat sheet kayıtları, PDF'ler (dosyalarıyla). **Hata kayıtları (Mistake) kalır**: kullanıcı geneli oldukları için sayaçları ve tekrar planları değişmez. Arayüzde onay sorusu çıkarılmalı. Bulunamazsa `404`. Cevap gövdesi yok.

### `POST /api/notebooks` → `201`
```json
{ "userId": 1, "folderId": 3, "title": "KPSS hazırlık", "description": "Ekim sınavı" }
```
`folderId` boşsa defter ana sayfada durur. Cevap: notebook nesnesi (yukarıdaki formatta).

### `PATCH /api/notebooks/{id}`
```json
{ "title": "Yeni ad", "description": "..." }
{ "folderId": 2 }
{ "moveToRoot": true }
```

### `DELETE /api/notebooks/{id}` → `204`
**Kalıcı silme.** Defterin sayfaları, çizimleri, agent notları, PDF'leri (dosyalarıyla) ve cheat sheet kayıtları silinir. **Hata kayıtları (Mistake) kalır.** Arayüzde onay sorusu çıkarılmalı. Bulunamazsa `404`.

---

## 3. Sayfalar

### `GET /api/notebooks/{id}/pages`
```json
[
  { "id": 1, "pageNo": 1, "kind": "BLANK", "background": "LINED", "pdfPageNo": null },
  { "id": 2, "pageNo": 2, "kind": "PDF", "background": "PLAIN", "pdfPageNo": 1 }
]
```
`background`: `LINED`, `GRID`, `PLAIN`.

### `POST /api/notebooks/{id}/pages` → `201`
Boş sayfa ekler (defterin sonuna). Gövde isteğe bağlı.
```json
{ "background": "GRID" }
```

### `DELETE /api/pages/{id}` → `204`
**Kalıcı silme.** Sayfa, üzerindeki çizimler ve agent notları silinir. Sonraki sayfaların numaraları kayar (hep 1..N): 2. sayfa silinirse eski 3. sayfa 2 olur. Silmeden sonra sayfa listesini yeniden yükle. Bu sayfayı kaynak gösteren cheat sheet kayıtları kalır, sadece kaynak bağı kopar. Bulunamazsa `404`.

### `GET /api/pages/{id}`
Sayfa açılınca tek istekte her şey: görünen çizimler ve görünen agent notları.
```json
{
  "id": 1, "notebookId": 1, "pageNo": 1, "kind": "BLANK", "background": "LINED",
  "backgroundUrl": null,
  "drawings": [
    { "id": "d-1", "seq": 1, "type": "PEN", "lineFrom": 3, "lineTo": 4, "deviceId": "tablet",
      "data": { "color": "#000", "width": 2, "opacity": 1, "points": [[100, 85, 0.5], [140, 120, 0.6]] } },
    { "id": "t-1", "seq": 2, "type": "TEXT", "lineFrom": 6, "lineTo": 6, "deviceId": "pc",
      "data": { "x": 50, "y": 200, "width": 300, "text": "f(x)=sin(x^2)", "fontSize": 24, "color": "#000" } }
  ],
  "annotations": [
    { "id": 1, "runId": "…", "line": 2, "type": "MISSING", "text": "İç fonksiyonun türevi eksik.", "latex": null,
      "status": "VISIBLE", "mistakeId": 1 }
  ]
}
```
- `kind = PDF` ise `backgroundUrl` doludur (`/api/pages/{id}/background`, PNG). Çizimler bu görüntünün üstüne çizilir.
- `DISMISSED` notlar bu listede gelmez.

### `GET /api/pages/{id}/background`
PDF sayfasının arka plan görüntüsü (`image/png`).

---

## 4. Çizim senkronu (WebSocket)

Aynı sayfayı açan bütün cihazlar (tablet, PC) aynı konuya abone olur.

| Yön | Hedef | İçerik |
|---|---|---|
| İstemci → sunucu | `SEND /app/page/{pageId}/drawing` | `DrawingMessage` |
| Sunucu → istemciler | `SUBSCRIBE /topic/page/{pageId}/drawings` | Uygulanan `DrawingMessage` (gönderen cihaz dahil) |

### `DrawingMessage`
```json
{ "op": "ADD", "id": "c1f3-…-uuid", "type": "PEN", "deviceId": "tablet-7f2",
  "data": { "color": "#1a1a1a", "width": 2.5, "opacity": 1, "points": [[120, 340, 0.4], [122, 338, 0.5]] } }
```
| `op` | Ne yapar | Gerekli alanlar |
|---|---|---|
| `ADD` | Yeni öğe. Aynı `id` ikinci kez gelirse yok sayılır. | `id`, `type`, `data`, `deviceId` |
| `UPDATE` | TEXT düzenleme | `id`, `data` |
| `DELETE` | Silgi ya da "eklemeyi geri al" | `id` |
| `RESTORE` | "Silmeyi geri al" | `id` |

- `id`: istemcinin ürettiği UUID (`crypto.randomUUID()`).
- `type`: `PEN`, `HIGHLIGHTER` (ör. `opacity: 0.35`), `TEXT`.
- `data`: PEN/HIGHLIGHTER → `{ color, width, opacity, points: [[x, y, basınç], …] }` · TEXT → `{ x, y, width, text, fontSize, color }`
- Çizim **kalem kaldırılınca** tek mesaj olarak gönderilir.
- `deviceId`: cihaz başına bir kez üretilip `localStorage`'da tutulur.

**Geri al / ileri al (frontend):** Her cihaz kendi işlem stack'ini tutar.
| Kullanıcı işlemi | Stack'e giren | Geri alınca gönderilen |
|---|---|---|
| Çizim / metin ekleme | `ADD id` | `DELETE id` |
| Silgiyle silme | `DELETE id` | `RESTORE id` |

Sayfa yenilenince stack sıfırlanır. Seçili alet (renk, kalınlık) `localStorage`'da tutulur, backend'e gitmez.

---

## 5. Agent: Kontrol et / Devam ettir / Adım adım çöz

### `POST /api/agent/run` → `202`
```json
{
  "userId": 1,
  "pageId": 1,
  "mode": "CHECK",
  "imageBase64": "data:image/png;base64,iVBORw0…",
  "lastLineBox": { "x": 80, "y": 120, "width": 600, "height": 40 }
}
```
Cevap hemen döner: `{ "runId": "3bdf87d7-…" }`. Sonuç WebSocket'ten gelir.

| `mode` | Ne zaman | Sonuçta gelen notlar |
|---|---|---|
| `CHECK` | "Kontrol et" | `ERROR`, `MISSING`, `EXTRA`, `ALTERNATIVE` |
| `CONTINUE` | "Devam ettir" (`lastLineBox` gönderilir) | `SUGGESTION` |
| `SOLVE` | "Adım adım çöz" | `STEP` (her adım ayrı not) |

**`imageBase64` nasıl hazırlanır:**
1. Sayfa `1000 × 1414` mantıksal boyutta bir canvas'a çizilir: PDF sayfasıysa önce arka plan görüntüsü, sonra çizimler.
2. Sol kenara sanal satır numaraları basılır (1, 2, 3, … her 40 birimde bir).
3. Metin kutuları görüntüye çizilmek zorunda değil; backend bunları agent'a metin olarak ayrıca verir.
4. `canvas.toDataURL("image/png")`

### Abone olunacak konular
| Konu | İçerik |
|---|---|
| `/topic/page/{pageId}/trace` | Agent Trace paneli: `{ "runId", "seq", "tool", "durationMs", "summary", "status": "OK" \| "ERROR" }`. Son adım `tool: "done"` ya da `tool: "error"`. |
| `/topic/page/{pageId}/result` | Başarılı: `{ "runId", "mode", "annotations": [AnnotationDto, …] }` · Hata: `{ "runId", "error": "Agent calisamadi, tekrar dene." }` |
| `/topic/user/{userId}/memory` | Cheat sheet / hata günlüğü / PDF değişti: `{ "notebookId", "changed": true }` → sol paneli yeniden yükle |

### `GET /api/agent/runs/{runId}/trace`
Bir çalışmanın bütün adımları (Trace panelini sonradan açmak için).
```json
[ { "seq": 1, "tool": "read_handwriting", "durationMs": 820, "summary": "6 satır okundu", "status": "OK", "createdAt": "…" } ]
```

### Notlar (`AnnotationDto`)
```json
{ "id": 2, "runId": "…", "line": 2, "type": "SUGGESTION", "text": "= cos(x²) · 2x", "latex": "=\\cos(x^2)\\cdot 2x",
  "status": "VISIBLE", "mistakeId": null }
```
| Uç | Ne zaman |
|---|---|
| `POST /api/annotations/{id}/dismiss` | Kullanıcı notu kapattı (silinmez, bir daha listelenmez) |
| `POST /api/annotations/{id}/accept` | "Devam ettir" önerisi Tab ile kabul edildi |

Renkler: `ERROR` kırmızı, `MISSING` turuncu, `EXTRA` mor, `ALTERNATIVE` mavi, `SUGGESTION` silik (hayalet yazı), `STEP` mavi el yazısı (tıkladıkça birer birer açılır).

---

## 6. Cheat sheet

### `GET /api/notebooks/{id}/cheatsheet`
```json
[ { "id": 1, "kind": "FORMULA", "title": "Kuvvet kuralı", "content": "Üs başa iner, üs bir azalır.",
    "latex": "\\frac{d}{dx}x^n = n x^{n-1}", "sourcePageId": null, "updatedAt": "…" } ]
```
`kind`: `FORMULA`, `HIGHLIGHT`, `CONCEPT`. Kayıtları agent ekler.

---

## 7. Hatalar ve tekrar

### `GET /api/users/{userId}/mistakes`
Hata/eksik günlüğü, önem sırasıyla.
```json
[ { "id": 1, "kind": "MISSING", "concept": "Zincir kuralı - iç türev", "rootCause": "…",
    "count": 2, "weight": 2, "severity": 4, "lastSeen": "…",
    "reviewStep": 0, "nextReviewAt": "…", "reviewQuestion": null, "learnedAt": null } ]
```

### `GET /api/users/{userId}/reviews/today`
"Bugün tekrar et" kartı: bugün sonuna kadar zamanı gelen, öğrenilmemiş hatalar (aynı format).

### `SUBSCRIBE /topic/user/{userId}/reviews`
Zamanı gelen tekrar canlı olarak kart halinde gelir (aynı format, `reviewQuestion` dolu).

### `POST /api/mistakes/{id}/review`
Tekrar sorusunun sonucu.
```json
{ "correct": true }
```
Doğru → sonraki aralık (1 → 3 → 7 → 14 gün → öğrenildi). Yanlış → 1 güne döner. Cevap: güncel mistake.

> Cevabın doğru olup olmadığına agent karar verir: frontend öğrencinin cevabını `CHECK` ile kontrol ettirir, sonuca göre bu ucu çağırır.

---

## 8. PDF

### `POST /api/notebooks/{id}/documents?userId=1` → `202`
`multipart/form-data`, alan adı `file`. Sınır: 20 MB, 100 sayfa.
```json
{ "id": 1, "notebookId": 1, "filename": "fizik.pdf", "pageCount": 0, "sizeBytes": 904, "status": "UPLOADED" }
```
Sayfalar arka planda işlenip defterin sonuna `kind = PDF` olarak eklenir. Bitince `/topic/user/{userId}/memory` bildirimi gelir; sayfa listesini yeniden yükle.

### `DELETE /api/documents/{id}` → `204`
**Kalıcı silme.** PDF dosyası diskten silinir ve ondan oluşan **sayfalar da silinir** (üzerlerine yazılan çizimler ve agent notlarıyla birlikte). Defterin kalan sayfalarının numaraları 1..N olacak şekilde yeniden dizilir; sayfa listesini yeniden yükle. Bulunamazsa `404`.

### `GET /api/notebooks/{id}/documents`
`status`: `UPLOADED`, `EXTRACTING`, `READY`, `FAILED`.

---

## 9. Harf kalibrasyonu

### `GET /api/users/{userId}/glyphs`
```json
[ { "ch": "a", "sampleNo": 1, "data": { "points": [[…]] }, "width": 18, "height": 22, "baseline": 20 } ]
```

### `PUT /api/users/{userId}/glyphs`
Her karakterden 2 örnek (`sampleNo` 1 ve 2). Aynı karakter/örnek tekrar gelirse eskisinin yerine geçer. Son partide `complete: true` gönderilince kullanıcı kalibre edilmiş sayılır.
```json
{ "complete": false,
  "glyphs": [ { "ch": "ı", "sampleNo": 1, "data": { "points": [[…]] }, "width": 10, "height": 20, "baseline": 18 } ] }
```
`ı` ile `i` ayrı karakterlerdir.

---

## Henüz olmayanlar
Tek tek cheat sheet kaydı silme/düzenleme ve hata kaydı (Mistake) silme uçları yok; bunlar için karar verilmedi.

---

## Örnek akış: sayfa açma
```js
const { userId } = await post("/api/auth/demo");
const library = await get(`/api/users/${userId}/library`);
const page = await get(`/api/pages/${pageId}`);          // çizimler + notlar

stomp.subscribe(`/topic/page/${pageId}/drawings`, applyDrawing);
stomp.subscribe(`/topic/page/${pageId}/trace`, addTraceRow);
stomp.subscribe(`/topic/page/${pageId}/result`, showAnnotations);
stomp.subscribe(`/topic/user/${userId}/memory`, reloadSidebar);
stomp.subscribe(`/topic/user/${userId}/reviews`, showReviewCard);

// kalem kaldırılınca
stomp.publish({ destination: `/app/page/${pageId}/drawing`,
                body: JSON.stringify({ op: "ADD", id: crypto.randomUUID(), type: "PEN", deviceId, data }) });
```
