-- ============================================================
-- GameJam 交付系统 · 数据库表结构（JPA 也会自动建表，此脚本供手工核对）
-- 数据库：gamejam_db
-- ============================================================
CREATE DATABASE IF NOT EXISTS gamejam_db DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gamejam_db;

-- 小组
CREATE TABLE IF NOT EXISTS gj_team (
  id BIGINT NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL COMMENT '组名',
  password VARCHAR(255) DEFAULT NULL COMMENT '加入密码，空=公开',
  phase VARCHAR(32) DEFAULT 'brainstorm' COMMENT 'brainstorm/voting/delivery/done',
  main_idea_id BIGINT DEFAULT NULL COMMENT '票数最高主创意',
  description VARCHAR(500) DEFAULT NULL,
  created_at DATETIME(6) DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 组员（anon_code 是匿名令牌，让创意卡不记名但作者仍可收通知/修改）
CREATE TABLE IF NOT EXISTS gj_member (
  id BIGINT NOT NULL AUTO_INCREMENT,
  team_id BIGINT NOT NULL,
  nickname VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT NULL COMMENT '策划/程序/音乐/美术',
  note VARCHAR(500) DEFAULT NULL,
  anon_code VARCHAR(20) DEFAULT NULL COMMENT '匿名编号 A01/A02...',
  token VARCHAR(255) DEFAULT NULL COMMENT '登录令牌',
  leader TINYINT(1) DEFAULT 0,
  created_at DATETIME(6) DEFAULT NULL,
  PRIMARY KEY (id), UNIQUE KEY uk_member_token (token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 匿名创意卡
CREATE TABLE IF NOT EXISTS gj_idea (
  id BIGINT NOT NULL AUTO_INCREMENT,
  team_id BIGINT NOT NULL,
  author_anon_code VARCHAR(20) DEFAULT NULL COMMENT '作者匿名编号（不暴露身份）',
  summary VARCHAR(500) NOT NULL,
  detail TEXT,
  ref_image VARCHAR(500) DEFAULT NULL,
  votes INT DEFAULT 0,
  created_at DATETIME(6) DEFAULT NULL,
  updated_at DATETIME(6) DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 意见与回复
CREATE TABLE IF NOT EXISTS gj_idea_comment (
  id BIGINT NOT NULL AUTO_INCREMENT,
  idea_id BIGINT NOT NULL,
  author_id BIGINT DEFAULT NULL,
  content TEXT NOT NULL,
  parent_id BIGINT DEFAULT NULL,
  created_at DATETIME(6) DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 通知
CREATE TABLE IF NOT EXISTS gj_notification (
  id BIGINT NOT NULL AUTO_INCREMENT,
  member_id BIGINT NOT NULL,
  type VARCHAR(50) DEFAULT NULL,
  content VARCHAR(500) DEFAULT NULL,
  ref_id BIGINT DEFAULT NULL,
  is_read TINYINT(1) DEFAULT 0,
  created_at DATETIME(6) DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 投票（一人一票）
CREATE TABLE IF NOT EXISTS gj_vote (
  id BIGINT NOT NULL AUTO_INCREMENT,
  team_id BIGINT DEFAULT NULL,
  member_id BIGINT NOT NULL,
  idea_id BIGINT NOT NULL,
  created_at DATETIME(6) DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_vote_member_idea (member_id, idea_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 要求卡片（按职责分类）
CREATE TABLE IF NOT EXISTS gj_task_card (
  id BIGINT NOT NULL AUTO_INCREMENT,
  team_id BIGINT NOT NULL,
  role VARCHAR(50) NOT NULL COMMENT '策划/程序/音乐/美术',
  title VARCHAR(255) NOT NULL,
  params TEXT,
  creator_id BIGINT DEFAULT NULL,
  allowed_types VARCHAR(255) DEFAULT NULL,
  status VARCHAR(20) DEFAULT 'TODO',
  created_at DATETIME(6) DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 交付记录
CREATE TABLE IF NOT EXISTS gj_delivery (
  id BIGINT NOT NULL AUTO_INCREMENT,
  task_card_id BIGINT NOT NULL,
  member_id BIGINT DEFAULT NULL,
  file_name VARCHAR(255) DEFAULT NULL,
  file_type VARCHAR(20) DEFAULT NULL,
  file_path VARCHAR(500) DEFAULT NULL,
  file_size BIGINT DEFAULT NULL,
  note VARCHAR(500) DEFAULT NULL,
  created_at DATETIME(6) DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 主页面精选
CREATE TABLE IF NOT EXISTS gj_featured (
  id BIGINT NOT NULL AUTO_INCREMENT,
  team_id BIGINT NOT NULL,
  kind VARCHAR(50) DEFAULT NULL COMMENT 'DESIGN_DOC / ART_BG',
  delivery_id BIGINT DEFAULT NULL,
  sort_order INT DEFAULT 0,
  created_at DATETIME(6) DEFAULT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
