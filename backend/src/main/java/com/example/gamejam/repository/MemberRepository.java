package com.example.gamejam.repository;

import com.example.gamejam.entity.Member;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

/** Member 数据访问层 */
public interface MemberRepository extends JpaRepository<Member, Long> {
    List<Member> findByTeamId(Long teamId);
    Member findByToken(String token);
    long countByTeamId(Long teamId);

    /** 按 小组+昵称 找已有成员：用于「退出后凭组名+密码+昵称登回原身份」 */
    Optional<Member> findFirstByTeamIdAndNicknameOrderByIdAsc(Long teamId, String nickname);
}
