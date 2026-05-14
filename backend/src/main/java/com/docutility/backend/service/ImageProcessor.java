package com.docutility.backend.service;

import net.coobird.thumbnailator.Thumbnails;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.stereotype.Service;
import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.File;
import java.io.IOException;

@Service
public class ImageProcessor {

    static {
        // Fix for "No suitable ImageReader found" in some environments
        javax.imageio.ImageIO.setUseCache(false);
    }

    public String resizeImage(File sourceFile, File destFile, int width, int height) throws IOException {
        try {
            Thumbnails.of(sourceFile)
                    .size(width, height)
                    .toFile(destFile);
            return destFile.getAbsolutePath();
        } catch (IOException e) {
            e.printStackTrace();
            throw e;
        }
    }

    public String compressImage(File sourceFile, File destFile, float quality) throws IOException {
        try {
            Thumbnails.of(sourceFile)
                    .scale(1.0)
                    .outputQuality(quality)
                    .toFile(destFile);
            return destFile.getAbsolutePath();
        } catch (IOException e) {
            e.printStackTrace();
            throw e;
        }
    }
    
    public String convertImageToPdf(File sourceFile, File destFile) throws IOException {
        try (PDDocument doc = new PDDocument()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            PDImageXObject pdImage = PDImageXObject.createFromFile(sourceFile.getAbsolutePath(), doc);
            try (PDPageContentStream contents = new PDPageContentStream(doc, page)) {
                float scale = page.getMediaBox().getWidth() / pdImage.getWidth();
                contents.drawImage(pdImage, 0, page.getMediaBox().getHeight() - (pdImage.getHeight() * scale), pdImage.getWidth() * scale, pdImage.getHeight() * scale);
            }
            doc.save(destFile);
        } catch (Exception e) {
            e.printStackTrace();
            throw new IOException("PDF conversion failed", e);
        }
        return destFile.getAbsolutePath();
    }
    
    public String convertFormat(File sourceFile, File destFile, String formatName) throws IOException {
        try {
            BufferedImage image = ImageIO.read(sourceFile);
            if (image == null) throw new IOException("Could not read image: " + sourceFile.getName());
            ImageIO.write(image, formatName, destFile);
            return destFile.getAbsolutePath();
        } catch (IOException e) {
            e.printStackTrace();
            throw e;
        }
    }

    public String cropImage(File sourceFile, File destFile, int x, int y, int cropWidth, int cropHeight) throws IOException {
        BufferedImage original = ImageIO.read(sourceFile);
        if (original == null) throw new IOException("Could not read image: " + sourceFile.getName());

        // Clamp crop region to image bounds
        int safeX = Math.max(0, Math.min(x, original.getWidth() - 1));
        int safeY = Math.max(0, Math.min(y, original.getHeight() - 1));
        int safeW = Math.min(cropWidth, original.getWidth() - safeX);
        int safeH = Math.min(cropHeight, original.getHeight() - safeY);

        if (safeW <= 0 || safeH <= 0) throw new IOException("Crop region is out of image bounds.");

        BufferedImage cropped = original.getSubimage(safeX, safeY, safeW, safeH);

        // Determine output format from file extension
        String ext = destFile.getName().contains(".")
                ? destFile.getName().substring(destFile.getName().lastIndexOf('.') + 1)
                : "jpg";
        ImageIO.write(cropped, ext, destFile);
        return destFile.getAbsolutePath();
    }
}
