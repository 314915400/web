package com.example.gamejam.repository;

import com.example.gamejam.entity.Vote;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

/** Vote 数据访问层 */
public interface VoteRepository extends JpaRepository<Vote, Long> {
    boolean existsByMemberIdAndIdeaId(Long memberId, Long ideaId);
    long countByIdeaId(Long ideaId);
    long countByTeamId(Long teamId);
    List<Vote> findByTeamId(Long teamId);
}
