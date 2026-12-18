package com.example.gamejam.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/** 要求卡片：按职责分策划/程序/音乐/美术，含参数与交付通道 */
@Entity
@Table(name = "gj_task_card")
@EntityListeners(AuditingEntityListener.class)
public class TaskCard {
    public TaskCard() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;  // 要求卡ID

    @Column(nullable = false)
    private Long teamId;  // 所属小组ID

    @Column(nullable = false)
    private String role;  // 职责类型：策划 / 程序 / 音乐 / 美术

    @Column(nullable = false)
    private String title;  // 卡片标题

    @Column(columnDefinition = "TEXT")
    private String params;  // 参数说明（如格式要求、尺寸、风格、技术栈）

    private Long creatorId;  // 制作者（下达要求的人）memberId

    private String allowedTypes;  // 允许的交付格式，逗号分隔，如 png,jpg

    private String status;  // 状态：TODO / DONE

    @CreatedDate
    private LocalDateTime createdAt;  // 创建时间


    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getParams() { return params; }
    public void setParams(String params) { this.params = params; }

    public Long getCreatorId() { return creatorId; }
    public void setCreatorId(Long creatorId) { this.creatorId = creatorId; }

    public String getAllowedTypes() { return allowedTypes; }
    public void setAllowedTypes(String allowedTypes) { this.allowedTypes = allowedTypes; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

}
