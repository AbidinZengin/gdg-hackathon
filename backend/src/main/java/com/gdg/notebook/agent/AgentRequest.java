package com.gdg.notebook.agent;

/**
 * Orkestratore giden istek.
 * imageBase64: canvas'in PNG goruntusu (data: oneki olmadan).
 * lastLineBox: CONTINUE modunda hayalet yazinin yerlesecegi son satirin kutusu (opsiyonel).
 */
public record AgentRequest(
        String runId,
        long userId,
        long courseId,
        String roomId,
        AgentMode mode,
        String imageBase64,
        LineBox lastLineBox
) {
    public record LineBox(double x, double y, double width, double height) {}
}
