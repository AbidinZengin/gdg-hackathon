package com.gdg.notebook.repository;

import com.gdg.notebook.entity.Notebook;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface NotebookRepository extends JpaRepository<Notebook, Long> {
    List<Notebook> findByUserIdOrderByTitleAsc(Long userId);

    List<Notebook> findByFolderIdIn(Collection<Long> folderIds);
}
