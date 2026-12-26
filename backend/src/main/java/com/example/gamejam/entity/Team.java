package com.example.gamejam.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/** GameJam 小组：组名、可选密码、当前流程阶段、主创意 */
@Entity
@Table(name = "gj_team")
@EntityListeners(AuditingEntityListener.class)
public class Team {
    public Team() {}

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;  // 小组ID

    @Column(nullable = false)
    private String name;  // 组名（唯一入口凭证）

    @JsonIgnore
    private String password;  // 加入密码（可空=公开小组）；接口返回时不暴露密码

    private String phase;  // 当前阶段：brainstorm / voting / delivery / done

    private Long mainIdeaId;  // 投票选出的主创意ID

    private String description;  // 小组简介/比赛主题

    private LocalDateTime deadlineAt;  // 交付截止时间（限时排期/重排用）

    private Integer scheduleVersion;  // 排期版本（乐观锁：排期相关变更/应用方案时 +1）

    @CreatedDate
    private LocalDateTime createdAt;  // 创建时间


    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getPhase() { return phase; }
    public void setPhase(String phase) { this.phase = phase; }

    public Long getMainIdeaId() { return mainIdeaId; }
    public void setMainIdeaId(Long mainIdeaId) { this.mainIdeaId = mainIdeaId; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getDeadlineAt() { return deadlineAt; }
    public void setDeadlineAt(LocalDateTime deadlineAt) { this.deadlineAt = deadlineAt; }

    public Integer getScheduleVersion() { return scheduleVersion; }
    public void setScheduleVersion(Integer scheduleVersion) { this.scheduleVersion = scheduleVersion; }

}
