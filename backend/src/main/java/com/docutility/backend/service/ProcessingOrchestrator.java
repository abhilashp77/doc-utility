package com.docutility.backend.service;

import com.docutility.backend.entity.FileTask;
import com.docutility.backend.repository.FileTaskRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.io.File;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class ProcessingOrchestrator {

    @Autowired
    private ImageProcessor imageProcessor;

    @Autowired
    private PdfProcessor pdfProcessor;

    @Autowired
    private FileTaskRepository taskRepository;

    public void processTask(String taskId) {
        FileTask task = taskRepository.findById(taskId).orElseThrow();
        task.setStatus("PROCESSING");
        taskRepository.save(task);

        try {
            File sourceFile = new File(task.getOriginalFilePath());
            System.out.println("Processing file: " + task.getOriginalFileName() + " Type: " + task.getTaskType());

            File destFile = new File(sourceFile.getParent(), "processed_" + sourceFile.getName());

            String resultPath = null;

            // ── Compression ───────────────────────────────────────────────────
            if ("COMPRESSION".equalsIgnoreCase(task.getTaskType())) {
                if (sourceFile.getName().toLowerCase().endsWith(".pdf")) {
                    resultPath = pdfProcessor.compressPdf(sourceFile, destFile);
                } else {
                    float quality = task.getQuality() != null ? task.getQuality() : 0.5f;
                    resultPath = imageProcessor.compressImage(sourceFile, destFile, quality);
                }

            // ── Conversion ────────────────────────────────────────────────────
            } else if ("CONVERSION".equalsIgnoreCase(task.getTaskType())) {
                String targetFormat = task.getTargetFormat() != null ? task.getTargetFormat().toLowerCase() : "pdf";
                boolean isSourcePdf = sourceFile.getName().toLowerCase().endsWith(".pdf");
                String originalBaseName = task.getOriginalFileName();
                if (originalBaseName != null && originalBaseName.contains(".")) {
                    originalBaseName = originalBaseName.substring(0, originalBaseName.lastIndexOf("."));
                }
                if (originalBaseName == null) originalBaseName = "file";
                destFile = new File(sourceFile.getParentFile(), "converted_" + originalBaseName + "_" + taskId + "." + targetFormat);

                if (isSourcePdf) {
                    if (targetFormat.equals("png") || targetFormat.equals("jpg")) {
                        resultPath = sourceFile.getAbsolutePath();
                    } else if (targetFormat.equals("pdf")) {
                        resultPath = sourceFile.getAbsolutePath();
                    } else if (targetFormat.equals("docx")) {
                        resultPath = pdfProcessor.convertPdfToDocx(sourceFile, destFile);
                    } else {
                        System.err.println("Unsupported PDF conversion to: " + targetFormat);
                        task.setStatus("FAILED");
                        return;
                    }
                } else {
                    if (targetFormat.equals("pdf")) {
                        resultPath = imageProcessor.convertImageToPdf(sourceFile, destFile);
                    } else {
                        resultPath = imageProcessor.convertFormat(sourceFile, destFile, targetFormat);
                    }
                }

            // ── Image Resize ──────────────────────────────────────────────────
            } else if ("EDITING".equalsIgnoreCase(task.getTaskType())) {
                Integer width  = task.getWidth()  != null ? task.getWidth()  : 800;
                Integer height = task.getHeight() != null ? task.getHeight() : 600;
                resultPath = imageProcessor.resizeImage(sourceFile, destFile, width, height);

            // ── Image Crop ────────────────────────────────────────────────────
            } else if ("CROP".equalsIgnoreCase(task.getTaskType())) {
                int x  = task.getCropX()      != null ? task.getCropX()      : 0;
                int y  = task.getCropY()      != null ? task.getCropY()      : 0;
                int cw = task.getCropWidth()  != null ? task.getCropWidth()  : 100;
                int ch = task.getCropHeight() != null ? task.getCropHeight() : 100;
                resultPath = imageProcessor.cropImage(sourceFile, destFile, x, y, cw, ch);

            // ── PDF: Delete Pages ─────────────────────────────────────────────
            } else if ("PDF_EDIT".equalsIgnoreCase(task.getTaskType())) {
                List<Integer> pagesToDelete = new ArrayList<>();
                if (task.getPagesToDelete() != null && !task.getPagesToDelete().isBlank()) {
                    for (String p : task.getPagesToDelete().split(",")) {
                        try { pagesToDelete.add(Integer.parseInt(p.trim())); } catch (NumberFormatException ignored) {}
                    }
                }
                destFile = new File(sourceFile.getParent(), "edited_" + sourceFile.getName());
                resultPath = pdfProcessor.editPdf(sourceFile, destFile, pagesToDelete);

            // ── PDF: Reorder Pages ────────────────────────────────────────────
            } else if ("PDF_REORDER".equalsIgnoreCase(task.getTaskType())) {
                List<Integer> newOrder = new ArrayList<>();
                if (task.getPageOrder() != null && !task.getPageOrder().isBlank()) {
                    for (String p : task.getPageOrder().split(",")) {
                        try { newOrder.add(Integer.parseInt(p.trim())); } catch (NumberFormatException ignored) {}
                    }
                }
                destFile = new File(sourceFile.getParent(), "reordered_" + sourceFile.getName());
                resultPath = pdfProcessor.reorderPdfPages(sourceFile, destFile, newOrder);

            // ── PDF: Rotate Pages ─────────────────────────────────────────────
            } else if ("PDF_ROTATE".equalsIgnoreCase(task.getTaskType())) {
                Map<Integer, Integer> rotations = new LinkedHashMap<>();
                if (task.getPageRotations() != null && !task.getPageRotations().isBlank()) {
                    // Parse simple JSON: {"1":90,"3":180}
                    String json = task.getPageRotations().trim().replaceAll("[{}]", "");
                    for (String pair : json.split(",")) {
                        String[] kv = pair.split(":");
                        if (kv.length == 2) {
                            try {
                                int page = Integer.parseInt(kv[0].trim().replaceAll("\"", ""));
                                int deg  = Integer.parseInt(kv[1].trim().replaceAll("\"", ""));
                                rotations.put(page, deg);
                            } catch (NumberFormatException ignored) {}
                        }
                    }
                }
                destFile = new File(sourceFile.getParent(), "rotated_" + sourceFile.getName());
                resultPath = pdfProcessor.rotatePdfPages(sourceFile, destFile, rotations);

            // ── PDF: Split / Extract ──────────────────────────────────────────
            } else if ("PDF_SPLIT".equalsIgnoreCase(task.getTaskType())) {
                int from = task.getSplitFromPage() != null ? task.getSplitFromPage() : 1;
                int to   = task.getSplitToPage()   != null ? task.getSplitToPage()   : from;
                destFile = new File(sourceFile.getParent(), "split_" + sourceFile.getName());
                resultPath = pdfProcessor.splitPdf(sourceFile, destFile, from, to);

            // ── PDF: Watermark ────────────────────────────────────────────────
            } else if ("PDF_WATERMARK".equalsIgnoreCase(task.getTaskType())) {
                String wmText     = task.getWatermarkText()     != null ? task.getWatermarkText()     : "CONFIDENTIAL";
                float  wmOpacity  = task.getWatermarkOpacity()  != null ? task.getWatermarkOpacity()  : 0.3f;
                String wmPosition = task.getWatermarkPosition() != null ? task.getWatermarkPosition() : "diagonal";
                destFile = new File(sourceFile.getParent(), "watermarked_" + sourceFile.getName());
                resultPath = pdfProcessor.watermarkPdf(sourceFile, destFile, wmText, wmOpacity, wmPosition);

            // ── PDF: Remove Watermark ─────────────────────────────────────────
            } else if ("PDF_REMOVE_WATERMARK".equalsIgnoreCase(task.getTaskType())) {
                String wmText = task.getWatermarkText();
                destFile = new File(sourceFile.getParent(), "unwatermarked_" + sourceFile.getName());
                resultPath = pdfProcessor.removeWatermarkPdf(sourceFile, destFile, wmText);

            // ── PDF: Merge ────────────────────────────────────────────────────
            } else if ("PDF_MERGE".equalsIgnoreCase(task.getTaskType())) {
                // First file is sourceFile; additional paths stored CSV in pageOrder field
                List<File> allFiles = new ArrayList<>();
                allFiles.add(sourceFile);
                if (task.getPageOrder() != null && !task.getPageOrder().isBlank()) {
                    for (String path : task.getPageOrder().split(",")) {
                        File f = new File(path.trim());
                        if (f.exists()) allFiles.add(f);
                    }
                }
                destFile = new File(sourceFile.getParent(), "merged_" + sourceFile.getName());
                resultPath = pdfProcessor.mergePdf(allFiles.toArray(new File[0]), destFile);
            }

            if (resultPath != null) {
                System.out.println("Processing COMPLETED: " + resultPath);
                task.setResultFilePath(resultPath);
                task.setResultFileSize(new File(resultPath).length());
                task.setStatus("COMPLETED");
            } else {
                System.err.println("Processing FAILED (no result path)");
                task.setStatus("FAILED");
            }
        } catch (Exception e) {
            System.err.println("Task failed with exception: " + e.getMessage());
            e.printStackTrace();
            task.setStatus("FAILED");
        }

        task.setCompletedAt(LocalDateTime.now());
        taskRepository.save(task);
    }
}
