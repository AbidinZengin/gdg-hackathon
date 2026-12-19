package com.gdg.notebook.service;

import com.gdg.notebook.dto.DocumentDto;
import com.gdg.notebook.entity.*;
import com.gdg.notebook.repository.DocumentRepository;
import com.gdg.notebook.repository.PageRepository;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;

import com.gdg.notebook.config.Topics;

/**
 * PDF yukleme: dosya diske yazilir, arka planda her sayfa icin metin cikarilir (PDFBox),
 * sayfa PNG'ye cevrilir ve deftere kind=PDF sayfa olarak eklenir.
 * Metni cikmayan (taranmis) sayfalarda pdfText bos kalir; bu sayfalar Check sirasinda agent tarafindan okunur.
 * Sinir: 20 MB, 100 sayfa.
 */
@Service
public class DocumentService {

    private static final Logger log = LoggerFactory.getLogger(DocumentService.class);
    private static final long MAX_BYTES = 20L * 1024 * 1024;
    private static final int MAX_PAGES = 100;
    private static final float RENDER_DPI = 110f;

    private final DocumentRepository documents;
    private final PageRepository pages;
    private final LibraryService libraryService;
    private final UserService userService;
    private final TransactionTemplate tx;
    private final ExecutorService executor;
    private final SimpMessagingTemplate ws;
    private final Path storageDir;

    public DocumentService(DocumentRepository documents, PageRepository pages, LibraryService libraryService,
                           UserService userService, TransactionTemplate tx, ExecutorService agentExecutor,
                           SimpMessagingTemplate ws, @Value("${app.storage.dir}") String storageDir) {
        this.documents = documents;
        this.pages = pages;
        this.libraryService = libraryService;
        this.userService = userService;
        this.tx = tx;
        this.executor = agentExecutor;
        this.ws = ws;
        this.storageDir = Path.of(storageDir);
    }

    public DocumentDto upload(long userId, long notebookId, MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dosya bos");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "En fazla 20 MB");
        }
        String name = file.getOriginalFilename() == null ? "belge.pdf" : file.getOriginalFilename();
        Path dir = storageDir.resolve("documents").resolve(UUID.randomUUID().toString());
        Path pdfPath = dir.resolve("original.pdf");
        try {
            Files.createDirectories(dir);
            file.transferTo(pdfPath);
            try (PDDocument pdf = Loader.loadPDF(pdfPath.toFile())) {
                if (pdf.getNumberOfPages() > MAX_PAGES) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "En fazla 100 sayfa");
                }
            }
        } catch (ResponseStatusException e) {
            deleteQuietly(dir);
            throw e;
        } catch (IOException e) {
            deleteQuietly(dir);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Gecerli bir PDF degil");
        }

        Document doc = tx.execute(s -> documents.save(new Document(
                userService.find(userId), libraryService.findNotebook(notebookId),
                name, pdfPath.toString(), file.getSize())));
        executor.submit(() -> process(doc.getId(), userId, notebookId, pdfPath, dir));
        return tx.execute(s -> DocumentDto.of(documents.findById(doc.getId()).orElseThrow()));
    }

    private void process(long documentId, long userId, long notebookId, Path pdfPath, Path dir) {
        setStatus(documentId, DocumentStatus.EXTRACTING);
        try (PDDocument pdf = Loader.loadPDF(pdfPath.toFile())) {
            int count = pdf.getNumberOfPages();
            PDFRenderer renderer = new PDFRenderer(pdf);
            PDFTextStripper stripper = new PDFTextStripper();
            for (int i = 0; i < count; i++) {
                stripper.setStartPage(i + 1);
                stripper.setEndPage(i + 1);
                String text = stripper.getText(pdf).trim();
                BufferedImage img = renderer.renderImageWithDPI(i, RENDER_DPI);
                Path png = dir.resolve("page-" + (i + 1) + ".png");
                ImageIO.write(img, "png", png.toFile());
                int pageNo = i + 1;
                tx.executeWithoutResult(s -> {
                    Document doc = documents.findById(documentId).orElseThrow();
                    Page p = new Page(doc.getNotebook(), pages.maxPageNo(notebookId) + 1, PageKind.PDF);
                    p.setBackground(PageBackground.PLAIN);
                    p.setDocument(doc);
                    p.setPdfPageNo(pageNo);
                    p.setPdfText(text.isEmpty() ? null : text);
                    p.setPdfImagePath(png.toString());
                    pages.save(p);
                });
            }
            tx.executeWithoutResult(s -> {
                Document doc = documents.findById(documentId).orElseThrow();
                doc.setPageCount(count);
                doc.setStatus(DocumentStatus.READY);
            });
        } catch (Exception e) {
            log.error("PDF {} islenemedi", documentId, e);
            setStatus(documentId, DocumentStatus.FAILED);
        }
        ws.convertAndSend(Topics.memory(userId), Map.of("notebookId", notebookId, "documentId", documentId, "changed", true));
    }

    public List<DocumentDto> documentsOf(long notebookId) {
        return tx.execute(s -> documents.findByNotebookIdOrderByCreatedAtDesc(notebookId).stream().map(DocumentDto::of).toList());
    }

    private void setStatus(long documentId, DocumentStatus status) {
        tx.executeWithoutResult(s -> documents.findById(documentId).ifPresent(d -> d.setStatus(status)));
    }

    private static void deleteQuietly(Path dir) {
        try (var files = Files.walk(dir)) {
            files.sorted((a, b) -> b.compareTo(a)).forEach(p -> p.toFile().delete());
        } catch (IOException ignored) {
            // temizlik basarisiz olsa da istek hatasi zaten donuyor
        }
    }
}
