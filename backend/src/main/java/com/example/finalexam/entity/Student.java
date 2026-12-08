package com.example.finalexam.entity;

import jakarta.persistence.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;
import java.time.LocalDateTime;

/**
 * 示例实体：学生（成绩管理系统主题）。
 * 这是"底子"，项目主题定了以后可改/可删，换成你的业务实体即可。
 * 属性名 = 列名 = 前端 JSON 的键名，三边必须一致。
 */
@Entity
@Table(name = "student")
@EntityListeners(AuditingEntityListener.class)
public class Student {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)  // MySQL 自增主键
    private Long id;

    private String name;    // 姓名
    private String sid;     // 学号
    private String className; // 班级
    private Double score;   // 成绩（null = 未录入，≠0）

    @CreatedDate
    private LocalDateTime createdAt;  // 入库时自动填时间

    public Student() {}     // JPA 要求无参构造

    // getter / setter
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSid() { return sid; }
    public void setSid(String sid) { this.sid = sid; }
    public String getClassName() { return className; }
    public void setClassName(String className) { this.className = className; }
    public Double getScore() { return score; }
    public void setScore(Double score) { this.score = score; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
