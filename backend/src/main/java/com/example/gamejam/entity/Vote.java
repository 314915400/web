package com.example.gamejam.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/** 投票记录：memberId + ideaId 唯一约束，保证一人一票不重复（并发重复提交由数据库唯一约束兜底） */
@Entity
@Table(name = "gj_vote",
       uniqueConstraints = @UniqueConstraint(name = "uk_vote_member_idea", columnNames = {"member_id", "idea_id"}))
@EntityListeners(AuditingEntityListener.class)
public class Vote {
    public Vote() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;  // 投票ID

    private Long teamId;  // 小组ID

    @Column(nullable = false)
    private Long memberId;  // 投票人memberId

    @Column(nullable = false)
    private Long ideaId;  // 被投创意卡ID

    @CreatedDate
    private LocalDateTime createdAt;  // 投票时间


    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }

    public Long getMemberId() { return memberId; }
    public void setMemberId(Long memberId) { this.memberId = memberId; }

    public Long getIdeaId() { return ideaId; }
    public void setIdeaId(Long ideaId) { this.ideaId = ideaId; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

}
