package com.example.gamejam.repository;

import com.example.gamejam.entity.Idea;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

/** Idea 数据访问层 */
public interface IdeaRepository extends JpaRepository<Idea, Long> {
    List<Idea> findByTeamIdOrderByIdDesc(Long teamId);
    List<Idea> findByTeamIdOrderByVotesDescIdAsc(Long teamId);
    long countByTeamId(Long teamId);
}
