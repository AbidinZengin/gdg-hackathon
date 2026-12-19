package com.gdg.notebook.service;

import com.gdg.notebook.entity.Document;
import com.gdg.notebook.entity.Folder;
import com.gdg.notebook.entity.Notebook;
import com.gdg.notebook.entity.Page;
import com.gdg.notebook.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/**
 * Kalici silme. Kararlar:
 * - Klasor silinince icindeki her sey (alt klasorler, defterler, sayfalar, cizimler, PDF'ler) silinir.
 * - Defter silinince cheat sheet kayitlari da silinir; Mistake (hata) kayitlari KALIR (kullanici geneli),
 *   yalniz silinen sayfalardaki notlarla bagi kopar.
 * - Sayfa silinince sonraki sayfalarin numaralari kaydirilir (hep 1..N).
 * - PDF silinince ondan olusan sayfalar da (uzerlerindeki cizimlerle) silinir.
 * Diskteki PDF dosyalari veritabani islemi basariyla bitince silinir.
 */
@Service
public class DeletionService {

    private static final Logger log = LoggerFactory.getLogger(DeletionService.class);

    private final FolderRepository folders;
    private final NotebookRepository notebooks;
    private final PageRepository pages;
    private final DocumentRepository documents;
    private final DrawingRepository drawings;
    private final AnnotationRepository annotations;
    private final CheatSheetItemRepository cheatSheet;
    private final Path documentsDir;

    public DeletionService(FolderRepository folders, NotebookRepository notebooks, PageRepository pages,
                           DocumentRepository documents, DrawingRepository drawings,
                           AnnotationRepository annotations, CheatSheetItemRepository cheatSheet,
                           @Value("${app.storage.dir}") String storageDir) {
        this.folders = folders;
        this.notebooks = notebooks;
        this.pages = pages;
        this.documents = documents;
        this.drawings = drawings;
        this.annotations = annotations;
        this.cheatSheet = cheatSheet;
        this.documentsDir = Path.of(storageDir).resolve("documents").toAbsolutePath().normalize();
    }

    @Transactional
    public void deleteFolder(long folderId) {
        Folder root = folders.findById(folderId).orElseThrow(() -> notFound("folder"));
        List<Folder> all = folders.findByUserIdOrderByNameAsc(root.getUser().getId());

        // Kok klasor ve butun alt klasorleri, derinlik bilgisiyle
        Map<Long, Integer> depth = new LinkedHashMap<>();
        depth.put(root.getId(), 0);
        boolean grew = true;
        while (grew) {
            grew = false;
            for (Folder f : all) {
                if (!depth.containsKey(f.getId()) && f.getParent() != null && depth.containsKey(f.getParent().getId())) {
                    depth.put(f.getId(), depth.get(f.getParent().getId()) + 1);
                    grew = true;
                }
            }
        }

        for (Notebook n : notebooks.findByFolderIdIn(depth.keySet())) {
            removeNotebookContents(n);
            notebooks.deleteById(n.getId());
        }
        notebooks.flush();

        // En derin klasorden basla: alt klasor, ust klasorden once silinir
        depth.entrySet().stream()
                .sorted((a, b) -> Integer.compare(b.getValue(), a.getValue()))
                .forEach(e -> {
                    folders.deleteById(e.getKey());
                    folders.flush();
                });
    }

    @Transactional
    public void deleteNotebook(long notebookId) {
        Notebook n = notebooks.findById(notebookId).orElseThrow(() -> notFound("notebook"));
        removeNotebookContents(n);
        notebooks.deleteById(notebookId);
    }

    @Transactional
    public void deletePage(long pageId) {
        Page page = pages.findById(pageId).orElseThrow(() -> notFound("page"));
        long notebookId = page.getNotebook().getId();
        removePages(List.of(page));
        renumber(notebookId);
    }

    @Transactional
    public void deleteDocument(long documentId) {
        Document doc = documents.findById(documentId).orElseThrow(() -> notFound("document"));
        long notebookId = doc.getNotebook().getId();
        removePages(pages.findByDocumentId(documentId));
        documents.deleteById(documentId);
        deleteFilesAfterCommit(doc);
        renumber(notebookId);
    }

    /** Defterin sayfalari, PDF'leri ve cheat sheet kayitlari. Defterin kendisi cagirani siler. */
    private void removeNotebookContents(Notebook n) {
        long id = n.getId();
        cheatSheet.deleteByNotebookId(id);
        removePages(pages.findByNotebookIdOrderByPageNoAsc(id));
        for (Document d : documents.findByNotebookId(id)) {
            documents.deleteById(d.getId());
            deleteFilesAfterCommit(d);
        }
        documents.flush();
    }

    /** Sayfalarin cizimlerini ve agent notlarini siler; cheat sheet kaynak baglarini koparir. */
    private void removePages(List<Page> toRemove) {
        if (toRemove.isEmpty()) return;
        List<Long> ids = toRemove.stream().map(Page::getId).toList();
        annotations.deleteByPageIds(ids);
        drawings.deleteByPageIds(ids);
        cheatSheet.clearSourcePages(ids);
        pages.deleteAllByIdInBatch(ids);
        pages.flush();
    }

    /** Sayfa numaralarini 1..N olarak yeniden dizer (tekillik kurali cakismasin diye iki adimda). */
    private void renumber(long notebookId) {
        pages.negatePageNumbers(notebookId);
        int no = 1;
        for (Page p : pages.findNegatedInOriginalOrder(notebookId)) {
            p.setPageNo(no++);
        }
        pages.flush();
    }

    private void deleteFilesAfterCommit(Document doc) {
        Path dir = Path.of(doc.getStoragePath()).toAbsolutePath().normalize().getParent();
        if (dir == null || !dir.startsWith(documentsDir) || dir.equals(documentsDir)) {
            log.warn("Beklenmeyen dosya yolu, silinmedi: {}", doc.getStoragePath());
            return;
        }
        Runnable cleanup = () -> deleteTree(dir);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    cleanup.run();
                }
            });
        } else {
            cleanup.run();
        }
    }

    private static void deleteTree(Path dir) {
        if (!Files.exists(dir)) return;
        try (var files = Files.walk(dir)) {
            files.sorted(Comparator.reverseOrder()).forEach(p -> p.toFile().delete());
        } catch (IOException e) {
            log.warn("Dosyalar silinemedi: {} ({})", dir, e.getMessage());
        }
    }

    private static ResponseStatusException notFound(String what) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, what);
    }
}
