package com.gdg.notebook.agent;

import java.util.List;

/**
 * Orkestratore giden istek.
 * imageBase64: sayfanin goruntusu (PDF arka plani + cizimler birlesik, kenarda satir numaralari).
 * textBlocks: TEXT turundeki ogeler; goruntuden okunmaz, metin olarak verilir.
 * pdfText: PDF sayfasiysa cikarilan metin.
 * lastLineBox: CONTINUE modunda onerinin yerlesecegi son satir.
 */
public record AgentRequest(
        String runId,
        long userId,
        long notebookId,
        long pageId,
        AgentMode mode,
        String imageBase64,
        List<TextBlock> textBlocks,
        String pdfText,
        LineBox lastLineBox
) {
    public record TextBlock(int line, String text) {}

    public record LineBox(double x, double y, double width, double height) {}
}
