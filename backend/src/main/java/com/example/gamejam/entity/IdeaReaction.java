package com.example.gamejam.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/**
 * 创意卡「滑动表态」记录：Tinder 式左滑不喜欢(PASS) / 右滑喜欢(LIKE)。
 * 每个成员对每张卡只保留一条（UK member_id+idea_id），可重新滑覆盖。
 * 与正式投票（gj_vote，一人一票选主创意）相互独立。
 */
@Entity
@Table(name = "gj_reaction",
       uniqueConstraints = @UniqueConstraint(name = "uk_reaction_member_idea", columnNames = {"member_id", "idea_id"}))
@EntityListeners(AuditingEntityListener.class)
public class IdeaReaction {
    public IdeaReaction() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long teamId;   // 所属小组
    private Long memberId; // 表态人
    private Long ideaId;   // 创意卡
    private String action; // LIKE（右滑喜欢） / PASS（左滑不喜欢）

    @CreatedDate
    private LocalDateTime createdAt;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }
    public Long getMemberId() { return memberId; }
    public void setMemberId(Long memberId) { this.memberId = memberId; }
    public Long getIdeaId() { return ideaId; }
    public void setIdeaId(Long ideaId) { this.ideaId = ideaId; }
    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
