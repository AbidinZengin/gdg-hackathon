# Python Agent Service (Claude Haiku 5.5 + SymPy)

Bu servis, Spring Boot backend'in `AgentOrchestrator` arayuzunun gercek yapay zeka uygulamasidir (`HttpAgentOrchestrator` uzerinden `http://agent:8001` ile konusur).

## Mimari

- **Tek model:** `claude-haiku-5-5` (resmi `anthropic` Python SDK).
- **3 ajan rolu:**
  1. `Note Reader` (`agent/agents/note_reader.py`): El yazisi goruntusunu satir sirasi, LaTeX ve guven puaniyla (`ReadingLine`) okur; ogrencinin hatasini duzeltmez.
  2. `Solution Checker` (`agent/agents/solution_checker.py`): `CHECK`, `CONTINUE`, `SOLVE` modlarinda gercek cok adimli tool-calling dongusunu yurutur. `ToolPolicy` kuralini kodda uygular (`CHECK` modunda tam cozum alani Claude'a hic sunulmaz) ve dusuk guvenli satirlara hata yazmaz.
  3. `Learning Coach` (`agent/agents/learning_coach.py`): Sadece talep edildiginde (`ReviewScheduler`) gecmis hatadan yeni tekrar sorusu uretir.
- **Araclar (Tools):**
  - `verify_math` (`agent/tools/math_tools.py`): SymPy ile guvenli (`eval` kullanmayan) turev, integral, cebirsel denklik, denklem ve aritmetik dogrulamasi.
  - `search_memory`, `log_mistake`, `save_cheatsheet`, `update_style_profile` (`agent/tools/memory_tools.py`): Spring Boot `/internal/agent/*` koprusu uzerinden gercek MySQL `MemoryPort` ve canli `TraceSink` (WebSocket `/topic/page/{pageId}/trace`).

## Yerelde Calistirma

```powershell
# Kutuphaneleri kur
python -m pip install -r requirements.txt

# Agent HTTP servisini baslat (port 8001)
uvicorn agent.server:app --host 127.0.0.1 --port 8001
```

Spring Boot tarafinda gercek agenti acmak icin `.env` dosyasinda:
```env
APP_AGENT_MOCK=false
APP_AGENT_URL=http://localhost:8001
```

## Hizli CLI Testleri

```powershell
# 1) Note Reader MVP (gercek el yazisi fotografiyla)
python -m agent.cli read-note ornek_not.png

# 2) CHECK akisi (metin veya gorsel ile)
python -m agent.cli run --mode CHECK --text "1: d/dx sin(x^2)" --text "2: = cos(x^2)"

# 3) SymPy dogrulama testi (API cagrisi yapmaz)
python -m agent.cli verify-math derivative "sin(x^2)" "cos(x^2)"

# 4) Birim testleri (API cagrisi yapmaz)
python -m unittest discover -s agent/tests -v
```
