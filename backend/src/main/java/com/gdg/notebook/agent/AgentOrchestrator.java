package com.gdg.notebook.agent;

/** AI sorumlusunun uyguladigi ana arayuz. Backend yalnizca bunu cagirir. */
public interface AgentOrchestrator {

    AgentResult run(AgentRequest request, TraceSink trace);

    /** Zamani gelen bir hatadan yeni bir tekrar sorusu uretir. */
    String makeReviewQuestion(long userId, MemoryHit mistake, TraceSink trace);
}
