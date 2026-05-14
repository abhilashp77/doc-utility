package com.docutility.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "file_tasks")
public class FileTask {

    @Id
    private String id; // UUID

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    private String originalFileName;
    private String originalFilePath;
    private Long originalFileSize;

    private String resultFilePath;
    private Long resultFileSize;

    private String status; // PENDING, PROCESSING, COMPLETED, FAILED
    private String taskType; // COMPRESSION, CONVERSION, EDITING

    private String targetFormat;
    private Integer width;
    private Integer height;
    private Float quality; // COMPRESSION quality (0.0 to 1.0)

    // Image crop parameters
    private Integer cropX;
    private Integer cropY;
    private Integer cropWidth;
    private Integer cropHeight;

    // PDF editing — comma-separated 1-based page numbers to delete
    private String pagesToDelete;

    // PDF reorder — comma-separated new 1-based page order (e.g. "3,1,2")
    private String pageOrder;

    // PDF rotate — JSON object mapping 1-based page -> degrees (e.g. {"1":90,"3":180})
    private String pageRotations;

    // PDF watermark
    private String watermarkText;
    private Float watermarkOpacity;
    private String watermarkPosition; // center | top-left | top-right | bottom-left | bottom-right

    // PDF split / extract
    private Integer splitFromPage;
    private Integer splitToPage;

    private LocalDateTime createdAt = LocalDateTime.now();
    private LocalDateTime completedAt;

    // Getters and setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getOriginalFileName() { return originalFileName; }
    public void setOriginalFileName(String originalFileName) { this.originalFileName = originalFileName; }
    public String getOriginalFilePath() { return originalFilePath; }
    public void setOriginalFilePath(String originalFilePath) { this.originalFilePath = originalFilePath; }
    public Long getOriginalFileSize() { return originalFileSize; }
    public void setOriginalFileSize(Long originalFileSize) { this.originalFileSize = originalFileSize; }
    public String getResultFilePath() { return resultFilePath; }
    public void setResultFilePath(String resultFilePath) { this.resultFilePath = resultFilePath; }
    public Long getResultFileSize() { return resultFileSize; }
    public void setResultFileSize(Long resultFileSize) { this.resultFileSize = resultFileSize; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getTaskType() { return taskType; }
    public void setTaskType(String taskType) { this.taskType = taskType; }
    public String getTargetFormat() { return targetFormat; }
    public void setTargetFormat(String targetFormat) { this.targetFormat = targetFormat; }
    public Integer getWidth() { return width; }
    public void setWidth(Integer width) { this.width = width; }
    public Integer getHeight() { return height; }
    public void setHeight(Integer height) { this.height = height; }
    public Float getQuality() { return quality; }
    public void setQuality(Float quality) { this.quality = quality; }
    public Integer getCropX() { return cropX; }
    public void setCropX(Integer cropX) { this.cropX = cropX; }
    public Integer getCropY() { return cropY; }
    public void setCropY(Integer cropY) { this.cropY = cropY; }
    public Integer getCropWidth() { return cropWidth; }
    public void setCropWidth(Integer cropWidth) { this.cropWidth = cropWidth; }
    public Integer getCropHeight() { return cropHeight; }
    public void setCropHeight(Integer cropHeight) { this.cropHeight = cropHeight; }
    public String getPagesToDelete() { return pagesToDelete; }
    public void setPagesToDelete(String pagesToDelete) { this.pagesToDelete = pagesToDelete; }
    public String getPageOrder() { return pageOrder; }
    public void setPageOrder(String pageOrder) { this.pageOrder = pageOrder; }
    public String getPageRotations() { return pageRotations; }
    public void setPageRotations(String pageRotations) { this.pageRotations = pageRotations; }
    public String getWatermarkText() { return watermarkText; }
    public void setWatermarkText(String watermarkText) { this.watermarkText = watermarkText; }
    public Float getWatermarkOpacity() { return watermarkOpacity; }
    public void setWatermarkOpacity(Float watermarkOpacity) { this.watermarkOpacity = watermarkOpacity; }
    public String getWatermarkPosition() { return watermarkPosition; }
    public void setWatermarkPosition(String watermarkPosition) { this.watermarkPosition = watermarkPosition; }
    public Integer getSplitFromPage() { return splitFromPage; }
    public void setSplitFromPage(Integer splitFromPage) { this.splitFromPage = splitFromPage; }
    public Integer getSplitToPage() { return splitToPage; }
    public void setSplitToPage(Integer splitToPage) { this.splitToPage = splitToPage; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getCompletedAt() { return completedAt; }
    public void setCompletedAt(LocalDateTime completedAt) { this.completedAt = completedAt; }
}
