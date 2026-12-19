package com.example.gamejam.repository;

import com.example.gamejam.entity.IdeaReaction;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

/** 创意卡滑动表态 数据访问层 */
public interface IdeaReactionRepository extends JpaRepository<IdeaReaction, Long> {
    List<IdeaReaction> findByTeamId(Long teamId);
    Optional<IdeaReaction> findByMemberIdAndIdeaId(Long memberId, Long ideaId);
}
