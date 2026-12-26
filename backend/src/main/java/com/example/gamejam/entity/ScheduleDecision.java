package com.example.gamejam.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/**
 * 排期决策留痕：组长确认应用某个自动建议方案后，记录「人工选择」、
 * 延期前后完整排期（JSON），用于回看与验收。
 */
@Entity
@Table(name = "gj_schedule_decision")
@EntityListeners(AuditingEntityListener.class)
public class ScheduleDecision {
    public ScheduleDecision() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long teamId;

    private String optionKey;      // reassign / parallel / reduce
    private String optionTitle;    // 换人 / 先做可并行工作 / 缩减范围
    private String note;           // 组长确认时填的说明（人工选择）
    private Long actorId;          // 确认人 memberId
    private String actorName;

    @Column(columnDefinition = "TEXT")
    private String beforeJson;     // 应用前完整排期（延期后、重排前）
    @Column(columnDefinition = "TEXT")
    private String afterJson;      // 应用后完整排期

    @CreatedDate
    private LocalDateTime createdAt;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }
    public String getOptionKey() { return optionKey; }
    public void setOptionKey(String optionKey) { this.optionKey = optionKey; }
    public String getOptionTitle() { return optionTitle; }
    public void setOptionTitle(String optionTitle) { this.optionTitle = optionTitle; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public Long getActorId() { return actorId; }
    public void setActorId(Long actorId) { this.actorId = actorId; }
    public String getActorName() { return actorName; }
    public void setActorName(String actorName) { this.actorName = actorName; }
    public String getBeforeJson() { return beforeJson; }
    public void setBeforeJson(String beforeJson) { this.beforeJson = beforeJson; }
    public String getAfterJson() { return afterJson; }
    public void setAfterJson(String afterJson) { this.afterJson = afterJson; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
