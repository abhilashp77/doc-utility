package com.docutility.backend.service;

import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.pdfbox.text.TextPosition;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

public class CustomPdfStripper extends PDFTextStripper {

    private final List<StyledRun> styledRuns = new ArrayList<>();
    private StyledRun currentRun = null;

    public static class StyledRun {
        public StringBuilder text = new StringBuilder();
        public float fontSize;
        public boolean isBold;
        public boolean isItalic;
        public float yPosition;

        public StyledRun(String initialChar, float fontSize, boolean isBold, boolean isItalic, float yPosition) {
            this.text.append(initialChar);
            this.fontSize = fontSize;
            this.isBold = isBold;
            this.isItalic = isItalic;
            this.yPosition = yPosition;
        }

        public boolean matches(float fontSize, boolean isBold, boolean isItalic, float yPosition) {
            // Check if style matches and if it's on the same line (approximate y-position)
            return Math.abs(this.fontSize - fontSize) < 0.1f &&
                   this.isBold == isBold &&
                   this.isItalic == isItalic &&
                   Math.abs(this.yPosition - yPosition) < 2.0f;
        }
    }

    public CustomPdfStripper() throws IOException {
        super();
        setSortByPosition(true);
    }

    public List<StyledRun> getStyledRuns() {
        return styledRuns;
    }

    @Override
    protected void processTextPosition(TextPosition text) {
        String unicode = text.getUnicode();
        float fontSize = text.getFontSizeInPt();
        float y = text.getYDirAdj();
        
        String fontName = text.getFont().getFontDescriptor() != null ? 
                        text.getFont().getFontDescriptor().getFontName().toLowerCase() : "";
        
        boolean isBold = fontName.contains("bold") || fontName.contains("black") || fontName.contains("heavy");
        boolean isItalic = fontName.contains("italic") || fontName.contains("oblique");

        if (currentRun != null && currentRun.matches(fontSize, isBold, isItalic, y)) {
            currentRun.text.append(unicode);
        } else {
            currentRun = new StyledRun(unicode, fontSize, isBold, isItalic, y);
            styledRuns.add(currentRun);
        }
    }
}
