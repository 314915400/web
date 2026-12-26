package com.example.gamejam.repository;

import com.example.gamejam.entity.TaskDependency;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

/** 任务依赖（前置关系）数据访问层 */
public interface TaskDependencyRepository extends JpaRepository<TaskDependency, Long> {
    List<TaskDependency> findByTeamId(Long teamId);
    List<TaskDependency> findByTaskId(Long taskId);
}
