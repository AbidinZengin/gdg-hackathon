package com.gdg.notebook.service;

import com.gdg.notebook.dto.*;
import com.gdg.notebook.entity.Folder;
import com.gdg.notebook.entity.Notebook;
import com.gdg.notebook.entity.User;
import com.gdg.notebook.repository.FolderRepository;
import com.gdg.notebook.repository.NotebookRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Klasorler (ic ice) ve defterler: sol panel. */
@Service
public class LibraryService {

    private final FolderRepository folders;
    private final NotebookRepository notebooks;
    private final UserService userService;

    public LibraryService(FolderRepository folders, NotebookRepository notebooks, UserService userService) {
        this.folders = folders;
        this.notebooks = notebooks;
        this.userService = userService;
    }

    @Transactional(readOnly = true)
    public LibraryDto library(long userId) {
        return new LibraryDto(
                folders.findByUserIdOrderByNameAsc(userId).stream().map(FolderDto::of).toList(),
                notebooks.findByUserIdOrderByTitleAsc(userId).stream().map(NotebookDto::of).toList());
    }

    @Transactional
    public FolderDto createFolder(CreateFolderRequest req) {
        User user = userService.find(req.userId());
        Folder parent = req.parentId() == null ? null : ownedFolder(req.parentId(), user.getId());
        return FolderDto.of(folders.save(new Folder(user, parent, req.name().trim())));
    }

    @Transactional
    public FolderDto updateFolder(long folderId, UpdateFolderRequest req) {
        Folder f = findFolder(folderId);
        if (req.name() != null && !req.name().isBlank()) {
            f.setName(req.name().trim());
        }
        if (Boolean.TRUE.equals(req.moveToRoot())) {
            f.setParent(null);
        } else if (req.parentId() != null) {
            Folder target = ownedFolder(req.parentId(), f.getUser().getId());
            if (createsCycle(f, target)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Klasor kendi alt klasorune tasinamaz");
            }
            f.setParent(target);
        }
        return FolderDto.of(f);
    }

    @Transactional
    public NotebookDto createNotebook(CreateNotebookRequest req) {
        User user = userService.find(req.userId());
        Folder folder = req.folderId() == null ? null : ownedFolder(req.folderId(), user.getId());
        Notebook n = new Notebook(user, folder, req.title().trim());
        n.setDescription(req.description());
        return NotebookDto.of(notebooks.save(n));
    }

    @Transactional
    public NotebookDto updateNotebook(long notebookId, UpdateNotebookRequest req) {
        Notebook n = findNotebook(notebookId);
        if (req.title() != null && !req.title().isBlank()) n.setTitle(req.title().trim());
        if (req.description() != null) n.setDescription(req.description());
        if (Boolean.TRUE.equals(req.moveToRoot())) {
            n.setFolder(null);
        } else if (req.folderId() != null) {
            n.setFolder(ownedFolder(req.folderId(), n.getUser().getId()));
        }
        return NotebookDto.of(notebooks.save(n));
    }

    public Notebook findNotebook(long notebookId) {
        return notebooks.findById(notebookId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "notebook"));
    }

    private Folder findFolder(long folderId) {
        return folders.findById(folderId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "folder"));
    }

    private Folder ownedFolder(long folderId, long userId) {
        Folder f = findFolder(folderId);
        if (!f.getUser().getId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "folder");
        }
        return f;
    }

    /** target, f'nin kendisi ya da alt klasoru mu? */
    private boolean createsCycle(Folder f, Folder target) {
        for (Folder cur = target; cur != null; cur = cur.getParent()) {
            if (cur.getId().equals(f.getId())) return true;
        }
        return false;
    }
}
