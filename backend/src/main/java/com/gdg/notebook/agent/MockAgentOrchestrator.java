package com.gdg.notebook.agent;

import com.gdg.notebook.entity.MistakeKind;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * SADECE GELISTIRME ICIN. Gercek LLM cagirmaz; uctan uca akisi (WS, trace, hafiza) test etmeye yarar.
 * Butun metinler [MOCK] ile baslar. Canlida app.agent.mock=false olmali ve AI paketi gercek
 * AgentOrchestrator bean'ini saglamali.
 */
@Component
@ConditionalOnProperty(name = "app.agent.mock", havingValue = "true", matchIfMissing = true)
public class MockAgentOrchestrator implements AgentOrchestrator {

    private final MemoryPort memory;

    public MockAgentOrchestrator(MemoryPort memory) {
        this.memory = memory;
    }

    @Override
    public AgentResult run(AgentRequest req, TraceSink trace) {
        trace.ok("read_handwriting", 0, "[MOCK] gorsel okunmadi");
        List<AgentResult.ReadingLine> reading = List.of(
                new AgentResult.ReadingLine(1, "[MOCK] d/dx sin(x^2)", "\\frac{d}{dx}\\sin(x^2)", 0.9));

        List<MemoryHit> hits = memory.search(req.userId(), req.notebookId(), "zincir");
        trace.ok("search_memory", 0, "[MOCK] " + hits.size() + " kayit bulundu");

        return switch (req.mode()) {
            case CHECK -> {
                MemoryHit m = memory.logMistake(req.userId(), new MistakeDraft(
                        MistakeKind.MISSING, "Zincir kuralı - iç türev", "[MOCK] ic fonksiyonun turevi yazilmadi", 2));
                trace.ok("save_to_memory", 0, "[MOCK] hata kaydedildi, count=" + m.count());
                yield new AgentResult(req.runId(), req.mode(), reading, List.of(
                        new AgentResult.FeedbackItem(AgentResult.FeedbackType.MISSING, 2,
                                "[MOCK] Ic fonksiyonun turevi eksik. Bu eksigi " + m.count() + ". kez yapiyorsun.",
                                null, m.id())),
                        null, List.of());
            }
            case CONTINUE -> new AgentResult(req.runId(), req.mode(), reading, List.of(),
                    new AgentResult.Suggestion(2, "[MOCK] = cos(x^2) * 2x", "=\\cos(x^2)\\cdot 2x"), List.of());
            case SOLVE -> new AgentResult(req.runId(), req.mode(), reading, List.of(), null, List.of(
                    new AgentResult.SolutionStep(1, 2, "\\cos(x^2)", "[MOCK] Dis fonksiyonun turevi"),
                    new AgentResult.SolutionStep(2, 3, "\\cos(x^2)\\cdot 2x", "[MOCK] Ic fonksiyonun turevi ile carp")));
        };
    }

    @Override
    public String makeReviewQuestion(long userId, MemoryHit mistake, TraceSink trace) {
        trace.ok("make_review_question", 0, "[MOCK] soru uretildi");
        return "[MOCK] Tekrar sorusu: " + mistake.title();
    }
}
