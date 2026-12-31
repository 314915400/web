package com.example.gamejam.repository;

import com.example.gamejam.entity.Team;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

/** Team 数据访问层 */
public interface TeamRepository extends JpaRepository<Team, Long> {
    Team findByName(String name);

    /**
     * 排期确认应用专用：SELECT ... FOR UPDATE 行锁读取小组，把并发 apply 串行化。
     * 并发场景下：第 1 个事务拿到行锁并提交版本 +1 后，后续事务才能读到最新版本，
     * 于是带旧 expectedVersion 的请求在版本校验处被 409 拒绝，不会静默覆盖。
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Team t where t.id = :id")
    Optional<Team> findByIdForUpdate(@Param("id") Long id);
}
