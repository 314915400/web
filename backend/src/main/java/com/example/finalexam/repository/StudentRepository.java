package com.example.finalexam.repository;

import com.example.finalexam.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;

/** 数据访问层：继承 JpaRepository 白送 CRUD 和分页，无需写 SQL。 */
public interface StudentRepository extends JpaRepository<Student, Long> {
}
