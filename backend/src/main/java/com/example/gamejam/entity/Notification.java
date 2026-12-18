package com.example.gamejam.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/** 通知消息：卡片有新意见时通知制作者 */
@Entity
@Table(name = "gj_notification")
@EntityListeners(AuditingEntityListener.class)
public class Notification {
    public Notification() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;  // 通知ID

    @Column(nullable = false)
    private Long memberId;  // 接收者memberId

    private String type;  // 类型：COMMENT / REPLY / VOTE_RESULT / DELIVERY / PHASE

    private String content;  // 通知内容

    private Long refId;  // 关联业务ID（创意卡/任务卡）

    // read 是 MySQL 保留字，列名用 is_read 避开（属性名不变，Repository 派生查询 ReadFalse 照常可用）
    @Column(name = "is_read")
    private Boolean read;  // 是否已读

    @CreatedDate
    private LocalDateTime createdAt;  // 产生时间


    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getMemberId() { return memberId; }
    public void setMemberId(Long memberId) { this.memberId = memberId; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public Long getRefId() { return refId; }
    public void setRefId(Long refId) { this.refId = refId; }

    public Boolean getRead() { return read; }
    public void setRead(Boolean read) { this.read = read; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

}
