package com.gdg.notebook.persistence.repository;

import com.gdg.notebook.persistence.entity.AgentLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AgentLogRepository extends JpaRepository<AgentLog, Long> {
    List<AgentLog> findByRunIdOrderByCreatedAtAsc(String runId);
}
