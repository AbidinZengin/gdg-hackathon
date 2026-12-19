package com.gdg.notebook.persistence.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/** Agent trace: her tool cagrisi bir satir. Trace paneli ve jüri icin. */
@Entity
@Table(name = "agent_logs", indexes = @Index(columnList = "run_id"))
@Getter @Setter @NoArgsConstructor
public class AgentLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "run_id", nullable = false, length = 36)
    private String runId;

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

    public AgentLog(String runId, String tool, long durationMs, String summary, LogStatus status) {
        this.runId = runId;
        this.tool = tool;
        this.durationMs = durationMs;
        this.summary = summary;
        this.status = status;
    }
}
