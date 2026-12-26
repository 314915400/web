package com.example.gamejam.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/**
 * 任务依赖边：task_id 依赖 depends_on_id（前置任务）。
 * 例：「整合打包」依赖「素材绘制」「程序 Demo」→ 整合必须等二者都完成才能开始。
 * 同一条依赖唯一（UK task_id + depends_on_id）。
 */
@Entity
@Table(name = "gj_task_dep",
       uniqueConstraints = @UniqueConstraint(name = "uk_dep_task_depends", columnNames = {"task_id", "depends_on_id"}))
@EntityListeners(AuditingEntityListener.class)
public class TaskDependency {
    public TaskDependency() {}
    public TaskDependency(Long teamId, Long taskId, Long dependsOnId) {
        this.teamId = teamId; this.taskId = taskId; this.dependsOnId = dependsOnId;
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long teamId;        // 所属小组
    @Column(nullable = false)
    private Long taskId;        // 后置任务
    @Column(nullable = false)
    private Long dependsOnId;   // 前置任务

    @CreatedDate
    private LocalDateTime createdAt;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getTeamId() { return teamId; }
    public void setTeamId(Long teamId) { this.teamId = teamId; }
    public Long getTaskId() { return taskId; }
    public void setTaskId(Long taskId) { this.taskId = taskId; }
    public Long getDependsOnId() { return dependsOnId; }
    public void setDependsOnId(Long dependsOnId) { this.dependsOnId = dependsOnId; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
