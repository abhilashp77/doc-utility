package com.docutility.backend.service;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.multipdf.PDFMergerUtility;
import org.apache.pdfbox.multipdf.Splitter;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.state.PDExtendedGraphicsState;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.apache.pdfbox.pdfparser.PDFStreamParser;
import org.apache.pdfbox.pdfwriter.ContentStreamWriter;
import org.apache.pdfbox.pdmodel.common.PDStream;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.util.*;
import java.util.List;

@Service
public class PdfProcessor {

    // ── Compress ──────────────────────────────────────────────────────────────

    public String compressPdf(File sourceFile, File destFile) throws IOException {
        try (PDDocument doc = Loader.loadPDF(sourceFile)) {
            doc.getDocumentCatalog().setMetadata(null);
            doc.save(destFile);
        }
        return destFile.getAbsolutePath();
    }

    // ── PDF → DOCX ────────────────────────────────────────────────────────────

    public String convertPdfToDocx(File sourceFile, File destFile) throws IOException {
        try (XWPFDocument document = new XWPFDocument()) {
            try (PDDocument pdfDocument = Loader.loadPDF(sourceFile)) {

                // Image extraction
                for (org.apache.pdfbox.pdmodel.PDPage page : pdfDocument.getPages()) {
                    org.apache.pdfbox.pdmodel.PDResources resources = page.getResources();
                    for (org.apache.pdfbox.cos.COSName name : resources.getXObjectNames()) {
                        org.apache.pdfbox.pdmodel.graphics.PDXObject xobject = resources.getXObject(name);
                        if (xobject instanceof org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject) {
                            org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject pdImage =
                                    (org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject) xobject;
                            java.io.ByteArrayOutputStream os = new java.io.ByteArrayOutputStream();
                            ImageIO.write(pdImage.getImage(), "png", os);
                            byte[] imageBytes = os.toByteArray();
                            XWPFParagraph imagePara = document.createParagraph();
                            XWPFRun imageRun = imagePara.createRun();
                            try (java.io.ByteArrayInputStream is = new java.io.ByteArrayInputStream(imageBytes)) {
                                imageRun.addPicture(is, XWPFDocument.PICTURE_TYPE_PNG, "extracted_image.png",
                                        org.apache.poi.util.Units.toEMU(300), org.apache.poi.util.Units.toEMU(200));
                            } catch (Exception e) {
                                System.err.println("Failed to insert image into Word: " + e.getMessage());
                            }
                        }
                    }
                }

                // Text extraction
                CustomPdfStripper stripper = new CustomPdfStripper();
                stripper.setStartPage(1);
                stripper.setEndPage(pdfDocument.getNumberOfPages());
                java.io.StringWriter dummy = new java.io.StringWriter();
                stripper.writeText(pdfDocument, dummy);
                List<CustomPdfStripper.StyledRun> runs = stripper.getStyledRuns();

                if (!runs.isEmpty()) {
                    float lastY = -1.0f;
                    XWPFParagraph currentPara = null;
                    for (CustomPdfStripper.StyledRun styledRun : runs) {
                        if (currentPara == null || Math.abs(styledRun.yPosition - lastY) > 5.0f) {
                            currentPara = document.createParagraph();
                        }
                        XWPFRun run = currentPara.createRun();
                        run.setText(styledRun.text.toString());
                        run.setBold(styledRun.isBold);
                        run.setItalic(styledRun.isItalic);
                        if (styledRun.fontSize > 0) run.setFontSize((int) styledRun.fontSize);
                        lastY = styledRun.yPosition;
                    }
                }
            }
            try (FileOutputStream out = new FileOutputStream(destFile)) {
                document.write(out);
            }
        }
        return destFile.getAbsolutePath();
    }

    // ── Page Count ────────────────────────────────────────────────────────────

    public int getPdfPageCount(File sourceFile) throws IOException {
        try (PDDocument doc = Loader.loadPDF(sourceFile)) {
            return doc.getNumberOfPages();
        }
    }

    // ── Delete Pages ──────────────────────────────────────────────────────────

    public String editPdf(File sourceFile, File destFile, List<Integer> pagesToDelete) throws IOException {
        try (PDDocument doc = Loader.loadPDF(sourceFile)) {
            if (pagesToDelete != null && !pagesToDelete.isEmpty()) {
                pagesToDelete.stream()
                        .distinct()
                        .sorted((a, b) -> b - a)
                        .forEach(pageNum -> {
                            int idx = pageNum - 1;
                            if (idx >= 0 && idx < doc.getNumberOfPages()) {
                                doc.removePage(idx);
                            }
                        });
            }
            doc.save(destFile);
        }
        return destFile.getAbsolutePath();
    }

    // ── Reorder Pages ─────────────────────────────────────────────────────────

    /**
     * Rebuilds the PDF with pages in the given newOrder (1-based).
     * newOrder = [3, 1, 2] means the output has original page 3 first, then 1, then 2.
     */
    public String reorderPdfPages(File sourceFile, File destFile, List<Integer> newOrder) throws IOException {
        try (PDDocument src = Loader.loadPDF(sourceFile);
             PDDocument result = new PDDocument()) {
            for (int pageNum : newOrder) {
                int idx = pageNum - 1;
                if (idx >= 0 && idx < src.getNumberOfPages()) {
                    result.addPage(src.getPage(idx));
                }
            }
            result.save(destFile);
        }
        return destFile.getAbsolutePath();
    }

    // ── Rotate Pages ──────────────────────────────────────────────────────────

    /**
     * Rotates individual pages. pageRotations maps 1-based page number -> degrees (must be multiple of 90).
     */
    public String rotatePdfPages(File sourceFile, File destFile, Map<Integer, Integer> pageRotations) throws IOException {
        try (PDDocument doc = Loader.loadPDF(sourceFile)) {
            for (Map.Entry<Integer, Integer> entry : pageRotations.entrySet()) {
                int idx = entry.getKey() - 1;
                int degrees = entry.getValue();
                if (idx >= 0 && idx < doc.getNumberOfPages()) {
                    PDPage page = doc.getPage(idx);
                    int current = page.getRotation();
                    page.setRotation((current + degrees) % 360);
                }
            }
            doc.save(destFile);
        }
        return destFile.getAbsolutePath();
    }

    // ── Merge PDFs ────────────────────────────────────────────────────────────

    public String mergePdf(File[] sourceFiles, File destFile) throws IOException {
        PDFMergerUtility merger = new PDFMergerUtility();
        merger.setDestinationFileName(destFile.getAbsolutePath());
        for (File f : sourceFiles) {
            merger.addSource(f);
        }
        merger.mergeDocuments(null);
        return destFile.getAbsolutePath();
    }

    // ── Split / Extract ───────────────────────────────────────────────────────

    /**
     * Extracts pages fromPage..toPage (1-based, inclusive) into destFile.
     */
    public String splitPdf(File sourceFile, File destFile, int fromPage, int toPage) throws IOException {
        try (PDDocument src = Loader.loadPDF(sourceFile)) {
            int totalPages = src.getNumberOfPages();
            int start = Math.max(1, fromPage);
            int end = Math.min(totalPages, toPage);

            Splitter splitter = new Splitter();
            splitter.setStartPage(start);
            splitter.setEndPage(end);
            splitter.setSplitAtPage(end - start + 1);

            List<PDDocument> split = splitter.split(src);
            if (!split.isEmpty()) {
                split.get(0).save(destFile);
                for (PDDocument d : split) d.close();
            }
        }
        return destFile.getAbsolutePath();
    }

    // ── Watermark ─────────────────────────────────────────────────────────────

    /**
     * Overlays a diagonal text watermark on every page.
     * position: "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right" | "diagonal"
     */
    public String watermarkPdf(File sourceFile, File destFile, String text, float opacity, String position) throws IOException {
        try (PDDocument doc = Loader.loadPDF(sourceFile)) {
            PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            float fontSize = 48f;

            for (PDPage page : doc.getPages()) {
                PDRectangle mb = page.getMediaBox();
                float pageWidth = mb.getWidth();
                float pageHeight = mb.getHeight();

                // Estimate text width
                float textWidth;
                try {
                    textWidth = font.getStringWidth(text) / 1000 * fontSize;
                } catch (Exception e) {
                    textWidth = text.length() * fontSize * 0.5f;
                }
                float textHeight = fontSize;

                PDExtendedGraphicsState gs = new PDExtendedGraphicsState();
                gs.setNonStrokingAlphaConstant(opacity);
                gs.setAlphaSourceFlag(true);

                try (PDPageContentStream cs = new PDPageContentStream(
                        doc, page, PDPageContentStream.AppendMode.APPEND, true, true)) {

                    cs.setGraphicsStateParameters(gs);
                    cs.setNonStrokingColor(Color.LIGHT_GRAY);
                    cs.beginText();
                    cs.setFont(font, fontSize);

                    float tx, ty;
                    float angle = 0f;

                    switch (position == null ? "diagonal" : position.toLowerCase()) {
                        case "top-left":
                            tx = 40; ty = pageHeight - textHeight - 20; break;
                        case "top-right":
                            tx = pageWidth - textWidth - 40; ty = pageHeight - textHeight - 20; break;
                        case "bottom-left":
                            tx = 40; ty = 20; break;
                        case "bottom-right":
                            tx = pageWidth - textWidth - 40; ty = 20; break;
                        case "center":
                            tx = (pageWidth - textWidth) / 2; ty = (pageHeight - textHeight) / 2; break;
                        default: // diagonal
                            tx = (pageWidth - textWidth) / 2;
                            ty = (pageHeight - textHeight) / 2;
                            angle = (float) Math.toRadians(45);
                            break;
                    }

                    if (angle != 0f) {
                        cs.setTextMatrix(
                            new org.apache.pdfbox.util.Matrix(
                                (float) Math.cos(angle), (float) Math.sin(angle),
                                -(float) Math.sin(angle), (float) Math.cos(angle),
                                tx, ty
                            )
                        );
                    } else {
                        cs.newLineAtOffset(tx, ty);
                    }
                    cs.showText(text);
                    cs.endText();
                }
            }
            doc.save(destFile);
        }
        return destFile.getAbsolutePath();
    }

    // ── Remove Watermark ──────────────────────────────────────────────────────

    /**
     * Removes text matching the provided string from the PDF content stream.
     */
    public String removeWatermarkPdf(File sourceFile, File destFile, String textToRemove) throws IOException {
        try (PDDocument doc = Loader.loadPDF(sourceFile)) {
            for (PDPage page : doc.getPages()) {
                org.apache.pdfbox.pdfparser.PDFStreamParser parser = new org.apache.pdfbox.pdfparser.PDFStreamParser(page);
                List<Object> tokens = parser.parse();
                List<Object> newTokens = new ArrayList<>();
                for (Object token : tokens) {
                    if (token instanceof org.apache.pdfbox.cos.COSString) {
                        org.apache.pdfbox.cos.COSString cosString = (org.apache.pdfbox.cos.COSString) token;
                        if (cosString.getString().contains(textToRemove)) {
                            newTokens.add(new org.apache.pdfbox.cos.COSString(""));
                            continue;
                        }
                    }
                    newTokens.add(token);
                }
                PDStream newContents = new PDStream(doc);
                try (OutputStream out = newContents.createOutputStream(org.apache.pdfbox.cos.COSName.FLATE_DECODE)) {
                    org.apache.pdfbox.pdfwriter.ContentStreamWriter writer = new org.apache.pdfbox.pdfwriter.ContentStreamWriter(out);
                    writer.writeTokens(newTokens);
                }
                page.setContents(newContents);
            }
            doc.save(destFile);
        }
        return destFile.getAbsolutePath();
    }

    // ── Thumbnail Rendering ───────────────────────────────────────────────────

    /**
     * Renders each page as a JPEG at ~72 DPI and returns base64-encoded strings.
     * Capped at maxPages to avoid memory issues on large PDFs.
     */
    public List<String> renderPdfThumbnails(File sourceFile, int maxPages) throws IOException {
        List<String> thumbnails = new ArrayList<>();
        try (PDDocument doc = Loader.loadPDF(sourceFile)) {
            PDFRenderer renderer = new PDFRenderer(doc);
            int pages = Math.min(doc.getNumberOfPages(), maxPages);
            for (int i = 0; i < pages; i++) {
                BufferedImage img = renderer.renderImageWithDPI(i, 72);
                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                ImageIO.write(img, "jpg", baos);
                String base64 = Base64.getEncoder().encodeToString(baos.toByteArray());
                thumbnails.add("data:image/jpeg;base64," + base64);
            }
        }
        return thumbnails;
    }
}
