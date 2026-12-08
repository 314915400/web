package com.example.finalexam.controller;

import com.example.finalexam.entity.Student;
import com.example.finalexam.repository.StudentRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

/**
 * 示例 REST 接口：学生的增删改查（CRUD）。
 * 覆盖本学期学的 GET/POST/PUT/DELETE + @RequestBody + JSON，后续项目可直接扩展。
 */
@CrossOrigin(origins = "*")   // 允许前端 file:// 或不同端口跨域访问
@RestController
@RequestMapping("/api/students")
public class StudentController {

    private final StudentRepository repo;

    public StudentController(StudentRepository repo) { this.repo = repo; }

    /** 查全部：GET /api/students */
    @GetMapping
    public List<Student> list() { return repo.findAll(); }

    /** 按 id 查：GET /api/students/1 */
    @GetMapping("/{id}")
    public ResponseEntity<Student> get(@PathVariable Long id) {
        return repo.findById(id).map(ResponseEntity::ok)
                 .orElse(ResponseEntity.notFound().build());
    }

    /** 新增：POST /api/students（请求体 JSON） */
    @PostMapping
    public Student create(@RequestBody Student s) {
        s.setId(null);              // 强制新增，避免前端误传 id 变成覆盖
        return repo.save(s);
    }

    /** 修改：PUT /api/students/1 */
    @PutMapping("/{id}")
    public ResponseEntity<Student> update(@PathVariable Long id, @RequestBody Student data) {
        return repo.findById(id).map(old -> {
            old.setName(data.getName());
            old.setSid(data.getSid());
            old.setClassName(data.getClassName());
            old.setScore(data.getScore());
            return ResponseEntity.ok(repo.save(old));
        }).orElse(ResponseEntity.notFound().build());
    }

    /** 删除：DELETE /api/students/1 */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        if (!repo.existsById(id)) return ResponseEntity.notFound().build();
        repo.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
