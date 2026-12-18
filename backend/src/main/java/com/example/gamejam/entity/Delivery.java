package com.example.gamejam.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/** 交付记录：一个任务卡可多次交付文件（zip/png/jpg/docx/xlsx） */
@Entity
@Table(name = "gj_delivery")
@EntityListeners(AuditingEntityListener.class)
public class Delivery {
    public Delivery() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;  // 交付ID

    @Column(nullable = false)
    private Long taskCardId;  // 所属要求卡ID

    private Long memberId;  // 交付组员memberId

    private String fileName;  // 原始文件名

    private String fileType;  // 扩展名：zip/png/jpg/docx/xlsx

    private String filePath;  // 服务器存储路径（/uploads/...）

    private Long fileSize;  // 文件大小（字节）

    private String note;  // 交付备注

    @CreatedDate
    private LocalDateTime createdAt;  // 上传时间


    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getTaskCardId() { return taskCardId; }
    public void setTaskCardId(Long taskCardId) { this.taskCardId = taskCardId; }

    public Long getMemberId() { return memberId; }
    public void setMemberId(Long memberId) { this.memberId = memberId; }

    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }

    public String getFileType() { return fileType; }
    public void setFileType(String fileType) { this.fileType = fileType; }

    public String getFilePath() { return filePath; }
    public void setFilePath(String filePath) { this.filePath = filePath; }

    public Long getFileSize() { return fileSize; }
    public void setFileSize(Long fileSize) { this.fileSize = fileSize; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

}
