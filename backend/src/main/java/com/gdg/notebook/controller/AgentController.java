package com.gdg.notebook.controller;

import com.gdg.notebook.dto.RunRequest;
import com.gdg.notebook.dto.RunResponse;
import com.gdg.notebook.dto.TraceDto;
import com.gdg.notebook.service.AgentRunService;
import com.gdg.notebook.service.TraceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/agent")
public class AgentController {

    private final AgentRunService agentRunService;
    private final TraceService traceService;

    public AgentController(AgentRunService agentRunService, TraceService traceService) {
        this.agentRunService = agentRunService;
        this.traceService = traceService;
    }

    /** Hemen runId doner; sonuc WebSocket'ten gelir. */
    @PostMapping("/run")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public RunResponse run(@Valid @RequestBody RunRequest body) {
        return new RunResponse(agentRunService.start(body));
    }

    @GetMapping("/runs/{runId}/trace")
    public List<TraceDto> trace(@PathVariable String runId) {
        return traceService.traceOf(runId);
    }
}
