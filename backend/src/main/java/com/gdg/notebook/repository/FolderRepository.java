package com.gdg.notebook.repository;

import com.gdg.notebook.entity.Folder;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FolderRepository extends JpaRepository<Folder, Long> {
    List<Folder> findByUserIdOrderByNameAsc(Long userId);
}
