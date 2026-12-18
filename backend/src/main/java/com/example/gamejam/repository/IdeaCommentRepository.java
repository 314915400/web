package com.example.gamejam.repository;

import com.example.gamejam.entity.IdeaComment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

/** IdeaComment 数据访问层 */
public interface IdeaCommentRepository extends JpaRepository<IdeaComment, Long> {
    List<IdeaComment> findByIdeaIdOrderByIdAsc(Long ideaId);
    long countByIdeaId(Long ideaId);
}
