package com.example.gamejam.repository;

import com.example.gamejam.entity.TaskCard;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

/** TaskCard 数据访问层 */
public interface TaskCardRepository extends JpaRepository<TaskCard, Long> {
    List<TaskCard> findByTeamIdOrderByIdDesc(Long teamId);
    List<TaskCard> findByTeamIdAndRoleOrderByIdDesc(Long teamId, String role);
}
