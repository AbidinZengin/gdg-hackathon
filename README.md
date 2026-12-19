# <Proje Adı>

> GDG On Campus Yaşar Üniversitesi – **GDG Agentic Hackathon** | Tema: Eğitim

| | |
|---|---|
| **Takım** | Group X |
| **Canlı uygulama** | http://groupX.gdgoncampusyu.com |
| **Repo** | https://github.com/<kullanici>/<repo> (public) |
| **Demo hesabı** | `kullanici: demo@example.com` / `şifre: <demo-sifre>` |

## Takım

| İsim | Rol |
|---|---|
| | |
| | |
| | |

## 1. Problem

Hangi eğitim problemini çözüyoruz? Kim yaşıyor? Bugün nasıl çözülüyor ve neden yetersiz? (3-5 cümle)

## 2. Çözüm

Ürünün tek cümlelik özeti ve kullanıcının uçtan uca akışı (adım adım).

## 3. Neden Agent?

Bu işi neden tek bir prompt veya klasik web uygulaması yapamaz? Agent'ın otonom yürüttüğü somut iş nedir?

- **Çok adımlı karar/aksiyon:** …
- **Tool-calling:** …
- **Bellek / RAG:** …

## 4. Mimari

```
UI  ->  API / Agent Orkestratörü  ->  Tools (arama, değerlendirme, ...)
                  |                          |
                  +----->  DB / Vektör Depo <-+
                  |
                  +----->  LLM API
```

Kısa açıklama: hangi bileşen ne yapar, agent döngüsü nerede çalışır.

### Agent araçları (tools)

| Tool | Ne yapar | Girdi → Çıktı |
|---|---|---|
| `tool_adi` | … | … |

## 5. Teknoloji Yığını

| Katman | Teknoloji |
|---|---|
| Frontend | |
| Backend | |
| Veritabanı | |
| LLM | |
| Deploy | VM + (Docker / systemd / nginx) |

## 6. Kullanılan Hazır Şablon, Kütüphane ve Araçlar (Kural 2)

- Starter/boilerplate: …
- Önemli kütüphaneler: …
- AI/MCP araçları: Claude Code, …

## 7. Yerelde Çalıştırma

```bash
git clone https://github.com/<kullanici>/<repo>.git
cd <repo>
cp .env.example .env     # değerleri doldurun
# kurulum ve çalıştırma komutları
```

## 8. Deploy

Canlı sunucuda nasıl ayağa kalkıyor (komutlar, servis yönetimi, portlar).

## 9. Güvenlik

- Gizli bilgiler yalnızca `.env` içinde, repoda yok.
- (Girdi doğrulama, rate limit, kimlik doğrulama vb.)

## 10. Sınırlar ve Gelecek Çalışma

8 saatte yapılanlar ve bilinçli olarak dışarıda bırakılanlar.
