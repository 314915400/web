package com.example.gamejam.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/** 匿名创意卡：简介、详细介绍、参考图、票数；不存作者ID只存匿名编号 */
@Entity
@Table(name = "gj_idea")
@EntityListeners(AuditingEntityListener.class)
public class Idea {
    public Idea() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;  // 创意卡ID

    @Column(nullable = false)
    private Long teamId;  // 所属小组ID

    private String authorAnonCode;  // 制作者匿名编号（A01 等，前端绝不展示对应关系）

    @Column(nullable = false)
    private String summary;  // 一句话简介

    @Column(columnDefinition = "TEXT")
    private String detail;  // 详细介绍

    private String refImage;  // 参考图URL（可空）

    private Integer votes;  // 当前票数

    @CreatedDate
    private LocalDateTime createdAt;  // 创建时间

    private LocalDateTime updatedAt;  // 修改时间


    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }

    public String getAuthorAnonCode() { return authorAnonCode; }
    public void setAuthorAnonCode(String authorAnonCode) { this.authorAnonCode = authorAnonCode; }

    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }

    public String getDetail() { return detail; }
    public void setDetail(String detail) { this.detail = detail; }

    public String getRefImage() { return refImage; }
    public void setRefImage(String refImage) { this.refImage = refImage; }

    public Integer getVotes() { return votes; }
    public void setVotes(Integer votes) { this.votes = votes; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

}
