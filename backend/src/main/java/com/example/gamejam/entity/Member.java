package com.example.gamejam.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/** 组员：所属小组、昵称、职责、备注、匿名编号、登录令牌；组内昵称唯一（同昵称登录即恢复原身份） */
@Entity
@Table(name = "gj_member",
       uniqueConstraints = @UniqueConstraint(name = "uk_member_team_nickname", columnNames = {"team_id", "nickname"}))
@EntityListeners(AuditingEntityListener.class)
public class Member {
    public Member() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;  // 组员ID

    @Column(nullable = false)
    private Long teamId;  // 所属小组ID

    @Column(nullable = false)
    private String nickname;  // 昵称

    private String role;  // 职责：策划 / 程序 / 音乐 / 美术 / 组长

    private String note;  // 加入时写的备注/擅长方向

    private String anonCode;  // 匿名编号（创意卡不记名的凭据，如 A01）

    @Column(unique = true)
    private String token;  // 登录令牌（简单 session，前端带 token 调接口）

    private Boolean leader;  // 是否组长

    private String skills;  // 技能标签（逗号分隔，如 "美术,素材"）；不填默认同职责

    private LocalDateTime blockedUntil;  // 暂不可用至（延期/请假），null=可用

    @CreatedDate
    private LocalDateTime createdAt;  // 加入时间


    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }

    public String getNickname() { return nickname; }
    public void setNickname(String nickname) { this.nickname = nickname; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }

    public String getAnonCode() { return anonCode; }
    public void setAnonCode(String anonCode) { this.anonCode = anonCode; }

    public String getToken() { return token; }
    public void setToken(String token) { this.token = token; }

    public Boolean getLeader() { return leader; }
    public void setLeader(Boolean leader) { this.leader = leader; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public String getSkills() { return skills; }
    public void setSkills(String skills) { this.skills = skills; }

    public LocalDateTime getBlockedUntil() { return blockedUntil; }
    public void setBlockedUntil(LocalDateTime blockedUntil) { this.blockedUntil = blockedUntil; }

}
