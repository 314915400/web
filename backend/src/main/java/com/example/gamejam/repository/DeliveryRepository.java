package com.example.gamejam.repository;

import com.example.gamejam.entity.Delivery;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

/** Delivery 数据访问层 */
public interface DeliveryRepository extends JpaRepository<Delivery, Long> {
    List<Delivery> findByTaskCardIdOrderByIdDesc(Long taskCardId);
    List<Delivery> findByTaskCardIdInOrderByIdDesc(List<Long> ids);
    List<Delivery> findByIdIn(List<Long> ids);
}
