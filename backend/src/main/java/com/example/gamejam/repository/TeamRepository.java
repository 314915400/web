package com.example.gamejam.repository;

import com.example.gamejam.entity.Team;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

/** Team 数据访问层 */
public interface TeamRepository extends JpaRepository<Team, Long> {
    Team findByName(String name);
}
