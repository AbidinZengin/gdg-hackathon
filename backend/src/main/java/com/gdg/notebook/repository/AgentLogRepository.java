package com.gdg.notebook.repository;

import com.gdg.notebook.entity.AgentLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AgentLogRepository extends JpaRepository<AgentLog, Long> {
    List<AgentLog> findByRunIdOrderBySeqAsc(String runId);
}
