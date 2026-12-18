package com.example.gamejam.repository;

import com.example.gamejam.entity.Featured;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

/** Featured 数据访问层 */
public interface FeaturedRepository extends JpaRepository<Featured, Long> {
    List<Featured> findByTeamIdAndKindOrderBySortOrderAscIdAsc(Long teamId, String kind);
}
