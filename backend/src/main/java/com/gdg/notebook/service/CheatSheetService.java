package com.gdg.notebook.service;

import com.gdg.notebook.dto.CheatSheetItemDto;
import com.gdg.notebook.repository.CheatSheetItemRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class CheatSheetService {

    private final CheatSheetItemRepository cheatSheet;

    public CheatSheetService(CheatSheetItemRepository cheatSheet) {
        this.cheatSheet = cheatSheet;
    }

    @Transactional(readOnly = true)
    public List<CheatSheetItemDto> ofNotebook(long notebookId) {
        return cheatSheet.findByNotebookIdOrderByKindAscUpdatedAtDesc(notebookId).stream().map(CheatSheetItemDto::of).toList();
    }
}
