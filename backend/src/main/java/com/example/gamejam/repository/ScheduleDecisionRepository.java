package com.example.gamejam.repository;

import com.example.gamejam.entity.ScheduleDecision;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

/** 排期决策（人工确认）数据访问层 */
public interface ScheduleDecisionRepository extends JpaRepository<ScheduleDecision, Long> {
    List<ScheduleDecision> findByTeamIdOrderByIdDesc(Long teamId);
}
