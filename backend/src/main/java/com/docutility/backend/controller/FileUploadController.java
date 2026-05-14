package com.docutility.backend.controller;

import com.docutility.backend.entity.FileTask;
import com.docutility.backend.repository.FileTaskRepository;
import com.docutility.backend.service.StorageService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/upload")
public class FileUploadController {

    @Autowired
    private StorageService storageService;

    @Autowired
    private FileTaskRepository fileTaskRepository;

    @Autowired
    private com.docutility.backend.service.ProcessingOrchestrator processingOrchestrator;

    @Autowired
    private com.docutility.backend.service.PdfProcessor pdfProcessor;

    @PostMapping
    public ResponseEntity<?> handleFileUpload(
            @RequestParam("file") MultipartFile file,
            @RequestParam("taskType") String taskType,
            @RequestParam(value = "targetFormat",     required = false) String targetFormat,
            @RequestParam(value = "width",             required = false) Integer width,
            @RequestParam(value = "height",            required = false) Integer height,
            @RequestParam(value = "quality",           required = false) Float quality,
            @RequestParam(value = "cropX",             required = false) Integer cropX,
            @RequestParam(value = "cropY",             required = false) Integer cropY,
            @RequestParam(value = "cropWidth",         required = false) Integer cropWidth,
            @RequestParam(value = "cropHeight",        required = false) Integer cropHeight,
            @RequestParam(value = "pagesToDelete",     required = false) String pagesToDelete,
            @RequestParam(value = "pageOrder",         required = false) String pageOrder,
            @RequestParam(value = "pageRotations",     required = false) String pageRotations,
            @RequestParam(value = "watermarkText",     required = false) String watermarkText,
            @RequestParam(value = "watermarkOpacity",  required = false) Float watermarkOpacity,
            @RequestParam(value = "watermarkPosition", required = false) String watermarkPosition,
            @RequestParam(value = "splitFromPage",     required = false) Integer splitFromPage,
            @RequestParam(value = "splitToPage",       required = false) Integer splitToPage) {
        try {
            // Store file temporarily
            String storedPath = storageService.store(file, "temp");

            // Create tracking task
            FileTask task = new FileTask();
            task.setId(UUID.randomUUID().toString());
            task.setOriginalFileName(file.getOriginalFilename());
            task.setOriginalFilePath(storedPath);
            task.setOriginalFileSize(file.getSize());
            task.setTaskType(taskType);
            task.setStatus("PENDING");
            task.setCreatedAt(LocalDateTime.now());

            // Store additional parameters
            if (targetFormat  != null) task.setTargetFormat(targetFormat);
            if (width         != null) task.setWidth(width);
            if (height        != null) task.setHeight(height);
            if (quality       != null) task.setQuality(quality);
            if (cropX         != null) task.setCropX(cropX);
            if (cropY         != null) task.setCropY(cropY);
            if (cropWidth     != null) task.setCropWidth(cropWidth);
            if (cropHeight    != null) task.setCropHeight(cropHeight);
            if (pagesToDelete != null && !pagesToDelete.isBlank()) task.setPagesToDelete(pagesToDelete);
            if (pageOrder         != null && !pageOrder.isBlank())         task.setPageOrder(pageOrder);
            if (pageRotations     != null && !pageRotations.isBlank())     task.setPageRotations(pageRotations);
            if (watermarkText     != null && !watermarkText.isBlank())     task.setWatermarkText(watermarkText);
            if (watermarkOpacity  != null)                                  task.setWatermarkOpacity(watermarkOpacity);
            if (watermarkPosition != null && !watermarkPosition.isBlank()) task.setWatermarkPosition(watermarkPosition);
            if (splitFromPage     != null)                                  task.setSplitFromPage(splitFromPage);
            if (splitToPage       != null)                                  task.setSplitToPage(splitToPage);

            // Save to DB
            System.out.println("Saving task to DB: " + task.getId());
            fileTaskRepository.saveAndFlush(task);
            System.out.println("Task saved successfully: " + task.getId());

            // Execute processing asynchronously
            java.util.concurrent.CompletableFuture.runAsync(() -> {
                try {
                    // Small delay to ensure DB persistence is visible to other threads
                    Thread.sleep(100);
                    processingOrchestrator.processTask(task.getId());
                } catch (Exception e) {
                    System.err.println("Async processing trigger failed: " + e.getMessage());
                }
            });

            Map<String, String> response = new HashMap<>();
            response.put("taskId", task.getId());
            response.put("filePath", storedPath);
            response.put("status", "UPLOADED");
            response.put("message", "File uploaded successfully. Processing started.");

            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    @GetMapping("/{taskId}/status")
    public ResponseEntity<?> getTaskStatus(@PathVariable String taskId) {
        try {
            FileTask task = fileTaskRepository.findById(taskId).orElseThrow(() -> new RuntimeException("Task not found"));
            Map<String, Object> response = new HashMap<>();
            response.put("taskId", task.getId());
            response.put("status", task.getStatus());
            response.put("message", "Task is in state: " + task.getStatus());
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.notFound().build();
        }
    }

    @GetMapping("/{taskId}/download")
    public ResponseEntity<org.springframework.core.io.Resource> downloadFile(@PathVariable String taskId) {
        try {
            FileTask task = fileTaskRepository.findById(taskId).orElseThrow(() -> new RuntimeException("Task not found"));
            
            if (!"COMPLETED".equals(task.getStatus())) {
                System.err.println("Attempted download of non-completed task: " + taskId);
                return ResponseEntity.badRequest().build();
            }

            String filePathToDownload = task.getResultFilePath();
            if (filePathToDownload == null) {
                System.err.println("Task COMPLETED but result path is null: " + taskId);
                return ResponseEntity.internalServerError().build();
            }

            java.nio.file.Path path = java.nio.file.Paths.get(filePathToDownload);
            org.springframework.core.io.Resource resource = new org.springframework.core.io.UrlResource(path.toUri());

            if (resource.exists() || resource.isReadable()) {
                String contentType = "application/octet-stream";
                try {
                    contentType = java.nio.file.Files.probeContentType(path);
                } catch (Exception ignored) {}
                
                // Correctly derive filename and extension
                String resultFileName = path.getFileName().toString();
                String fileExtension = "";
                if (resultFileName.contains(".")) {
                    fileExtension = resultFileName.substring(resultFileName.lastIndexOf("."));
                }
                
                String originalBaseName = task.getOriginalFileName();
                if (originalBaseName != null && originalBaseName.contains(".")) {
                    originalBaseName = originalBaseName.substring(0, originalBaseName.lastIndexOf("."));
                }
                if (originalBaseName == null) originalBaseName = "file";
                
                String displayFileName = "processed_" + originalBaseName + fileExtension;

                org.springframework.http.ContentDisposition contentDisposition = org.springframework.http.ContentDisposition.attachment()
                        .filename(displayFileName)
                        .build();

                return ResponseEntity.ok()
                        .header(org.springframework.http.HttpHeaders.CONTENT_TYPE, contentType != null ? contentType : "application/octet-stream")
                        .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, contentDisposition.toString())
                        .body(resource);
            } else {
                throw new RuntimeException("Could not read file: " + filePathToDownload);
            }
        } catch (Exception e) {
            System.err.println("Download failed: " + e.getMessage());
            return ResponseEntity.internalServerError().build();
        }
    }

    /**
     * Returns the page count for a stored PDF file.
     */
    @GetMapping("/pdf-page-count")
    public ResponseEntity<?> getPdfPageCount(@RequestParam("filePath") String filePath) {
        try {
            java.io.File f = new java.io.File(filePath);
            if (!f.exists()) return ResponseEntity.notFound().build();
            int count = pdfProcessor.getPdfPageCount(f);
            return ResponseEntity.ok(Map.of("pageCount", count));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Renders each page of a stored PDF as a base64 thumbnail (capped at 30 pages).
     */
    @GetMapping("/pdf-thumbnails")
    public ResponseEntity<?> getPdfThumbnails(@RequestParam("filePath") String filePath) {
        try {
            File f = new File(filePath);
            if (!f.exists()) return ResponseEntity.notFound().build();
            List<String> thumbnails = pdfProcessor.renderPdfThumbnails(f, 30);
            return ResponseEntity.ok(Map.of("thumbnails", thumbnails));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Merges multiple uploaded PDF files into one.
     */
    @PostMapping("/merge")
    public ResponseEntity<?> mergePdfs(@RequestParam("files") List<MultipartFile> files) {
        try {
            if (files == null || files.size() < 2) {
                return ResponseEntity.badRequest().body(Map.of("error", "At least 2 files required for merge"));
            }

            // Store all uploaded files
            List<File> storedFiles = new ArrayList<>();
            for (MultipartFile mf : files) {
                String path = storageService.store(mf, "temp");
                storedFiles.add(new File(path));
            }

            // Create a task for the merge so it gets processed asynchronously
            FileTask task = new FileTask();
            task.setId(UUID.randomUUID().toString());
            task.setOriginalFileName(files.get(0).getOriginalFilename());
            task.setOriginalFilePath(storedFiles.get(0).getAbsolutePath());
            task.setOriginalFileSize(files.get(0).getSize());
            task.setTaskType("PDF_MERGE");
            // Store remaining file paths as pageOrder (repurposed as CSV of extra paths)
            StringBuilder extras = new StringBuilder();
            for (int i = 1; i < storedFiles.size(); i++) {
                if (i > 1) extras.append(",");
                extras.append(storedFiles.get(i).getAbsolutePath());
            }
            task.setPageOrder(extras.toString());
            task.setStatus("PENDING");
            task.setCreatedAt(LocalDateTime.now());
            fileTaskRepository.saveAndFlush(task);

            java.util.concurrent.CompletableFuture.runAsync(() -> {
                try {
                    Thread.sleep(100);
                    processingOrchestrator.processTask(task.getId());
                } catch (Exception e) {
                    System.err.println("Merge async failed: " + e.getMessage());
                }
            });

            Map<String, String> response = new HashMap<>();
            response.put("taskId", task.getId());
            response.put("status", "UPLOADED");
            response.put("message", "Merge started.");
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("error", e.getMessage()));
        }
    }
}
