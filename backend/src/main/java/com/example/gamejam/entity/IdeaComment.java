package com.example.gamejam.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/** 创意卡意见/回复：parentId 实现楼中楼回复 */
@Entity
@Table(name = "gj_idea_comment")
@EntityListeners(AuditingEntityListener.class)
public class IdeaComment {
    public IdeaComment() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;  // 评论ID

    @Column(nullable = false)
    private Long ideaId;  // 所属创意卡ID

    private Long authorId;  // 发表者memberId

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;  // 意见或回复内容

    private Long parentId;  // 回复的目标评论ID（null=一级意见）

    @CreatedDate
    private LocalDateTime createdAt;  // 发表时间


    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getIdeaId() { return ideaId; }
    public void setIdeaId(Long ideaId) { this.ideaId = ideaId; }

    public Long getAuthorId() { return authorId; }
    public void setAuthorId(Long authorId) { this.authorId = authorId; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public Long getParentId() { return parentId; }
    public void setParentId(Long parentId) { this.parentId = parentId; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

}
