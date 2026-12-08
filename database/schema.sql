-- ===== 期末项目数据库初始化脚本 =====
-- 用法（MySQL 服务启动后）：
--   mysql -uroot -p < database/schema.sql
-- 说明：表结构也由 JPA 的 ddl-auto=update 自动维护，此脚本用于手动建库/重建。

CREATE DATABASE IF NOT EXISTS final_exam
  DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE final_exam;

-- 示例表：学生（项目主题定了以后可改）
CREATE TABLE IF NOT EXISTS student (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  name        VARCHAR(255) DEFAULT NULL,
  sid         VARCHAR(255) DEFAULT NULL,
  class_name  VARCHAR(255) DEFAULT NULL,
  score       DOUBLE       DEFAULT NULL COMMENT 'null=未录入，不等于0',
  created_at  DATETIME(6)  DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
