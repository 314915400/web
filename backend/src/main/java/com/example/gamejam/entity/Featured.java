package com.example.gamejam.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/** 主页面精选：策划docx选1篇 + 美术png作为背景图组 */
@Entity
@Table(name = "gj_featured")
@EntityListeners(AuditingEntityListener.class)
public class Featured {
    public Featured() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;  // 精选ID

    @Column(nullable = false)
    private Long teamId;  // 所属小组ID

    private String kind;  // 类型：DESIGN_DOC（策划精选）/ ART_BG（美术背景）

    private Long deliveryId;  // 关联的交付记录ID

    private Integer sortOrder;  // 排序（美术多图轮播顺序）

    @CreatedDate
    private LocalDateTime createdAt;  // 设置时间


    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }

    public String getKind() { return kind; }
    public void setKind(String kind) { this.kind = kind; }

    public Long getDeliveryId() { return deliveryId; }
    public void setDeliveryId(Long deliveryId) { this.deliveryId = deliveryId; }

    public Integer getSortOrder() { return sortOrder; }
    public void setSortOrder(Integer sortOrder) { this.sortOrder = sortOrder; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

}
