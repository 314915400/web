package com.example.gamejam.repository;

import com.example.gamejam.entity.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

/** Notification 数据访问层 */
public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findByMemberIdOrderByIdDesc(Long memberId);
    long countByMemberIdAndReadFalse(Long memberId);
}
