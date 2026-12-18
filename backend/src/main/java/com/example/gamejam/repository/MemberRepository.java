package com.example.gamejam.repository;

import com.example.gamejam.entity.Member;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

/** Member 数据访问层 */
public interface MemberRepository extends JpaRepository<Member, Long> {
    List<Member> findByTeamId(Long teamId);
    Member findByToken(String token);
    long countByTeamId(Long teamId);
}
