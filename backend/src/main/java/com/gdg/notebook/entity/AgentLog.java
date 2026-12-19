package com.gdg.notebook.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/**
 * Agent trace: bir calismanin her adimi bir satir, run_id ile gruplanir.
 * Yabanci anahtar yok; trace yazimi hizli olsun ve agent'i bloklamasin diye.
 */
@Entity
@Table(name = "agent_logs", indexes = @Index(columnList = "run_id, seq"))
@Getter @Setter @NoArgsConstructor
public class AgentLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "run_id", nullable = false, length = 36)
    private String runId;

    private Long userId;

    private Long pageId;

    /** CHECK, CONTINUE, SOLVE ya da tekrar sorusu uretimi. */
    @Column(length = 20)
    private String mode;

    private int seq;

    @Column(nullable = false, length = 60)
    private String tool;

    private long durationMs;

    @Column(length = 1000)
    private String summary;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private LogStatus status;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public AgentLog(String runId, Long userId, Long pageId, String mode, int seq, String tool,
                    long durationMs, String summary, LogStatus status) {
        this.runId = runId;
        this.userId = userId;
        this.pageId = pageId;
        this.mode = mode;
        this.seq = seq;
        this.tool = tool;
        this.durationMs = durationMs;
        this.summary = summary;
        this.status = status;
    }
}
