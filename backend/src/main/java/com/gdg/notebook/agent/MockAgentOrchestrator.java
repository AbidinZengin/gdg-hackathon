package com.gdg.notebook.agent;

import com.gdg.notebook.persistence.entity.MistakeKind;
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
        String id = req.runId();
        trace.ok(id, "read_handwriting", 0, "[MOCK] gorsel okunmadi");

        List<MemoryHit> hits = memory.search(req.courseId(), "zincir");
        trace.ok(id, "search_memory", 0, "[MOCK] " + hits.size() + " kayit bulundu");

        return switch (req.mode()) {
            case CHECK -> {
                MemoryHit logged = memory.logMistake(req.courseId(), new MistakeDraft(
                        MistakeKind.MISSING, "Zincir kuralı - iç türev", "[MOCK] ic fonksiyonun turevi yazilmadi", true, false));
                trace.ok(id, "save_to_memory", 0, "[MOCK] hata kaydedildi, count=" + logged.count());
                yield new AgentResult(id, req.mode(), List.of(
                        new AgentResult.FeedbackItem(AgentResult.FeedbackType.MISSING, 3,
                                "[MOCK] Ic fonksiyonun turevi eksik.",
                                new AgentResult.MemoryRef("MISTAKE", logged.id(), logged.count()))),
                        null, List.of());
            }
            case CONTINUE -> new AgentResult(id, req.mode(), List.of(),
                    new AgentResult.Suggestion("[MOCK] = cos(x^2) * 2x", "=\\cos(x^2)\\cdot 2x"), List.of());
            case SOLVE -> new AgentResult(id, req.mode(), List.of(), null, List.of(
                    new AgentResult.SolutionStep(1, "\\cos(x^2)", "[MOCK] Dis fonksiyonun turevi"),
                    new AgentResult.SolutionStep(2, "\\cos(x^2)\\cdot 2x", "[MOCK] Ic fonksiyonun turevi ile carp")));
        };
    }

    @Override
    public String makeReviewQuestion(MemoryHit mistake, TraceSink trace) {
        return "[MOCK] Tekrar sorusu: " + mistake.title();
    }
}
