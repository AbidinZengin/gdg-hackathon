# Backend (Spring Boot + MySQL)

## Calistirma

```bash
cp ../.env.example ../.env          # degerleri doldur
docker compose up -d mysql          # repo kokunden
cd backend
DB_PASSWORD=<.env'deki> mvn spring-boot:run
```

Yerelde 3306 doluysa `.env` icine `DB_HOST_PORT=3317` yazip `DB_PORT=3317` ile calistirin.
Tamami Docker'da: `docker compose up -d --build`

## Paketler

| Paket | Sahibi | Icerik |
|---|---|---|
| `agent` | AI | `AgentOrchestrator`, `MemoryPort`, `TraceSink` sozlesmeleri + `MockAgentOrchestrator` |
| `memory` | Backend | `JpaMemoryPort` (MemoryPort'un MySQL uygulamasi), `ReviewPlanner` (Leitner) |
| `persistence` | Backend | Entity'ler ve repository'ler |
| `api` | Backend | REST uclari ve DTO'lar |
| `ws` | Backend | STOMP ayari, stroke yayini, `TraceService` |
| `scheduler` | Backend | Zamani gelen tekrar kartlarini gonderir |
| `seed` | Backend | Demo kullanicisi (Ayse) ve senaryo verisi |

## AI sorumlusu icin

`agent` paketinde `AgentOrchestrator`'u uygulayan bir `@Component` yazin ve `.env` icinde `APP_AGENT_MOCK=false` yapin.
Mock otomatik devre disi kalir. Hafizaya yalnizca `MemoryPort` uzerinden erisin.

## Hizli test

```bash
curl -X POST localhost:8080/api/auth/demo
curl "localhost:8080/api/courses?userId=1"
curl -X POST localhost:8080/api/agent/run -H 'Content-Type: application/json' \
  -d '{"userId":1,"courseId":1,"roomId":"demo","mode":"CHECK","imageBase64":"AAAA"}'
```
