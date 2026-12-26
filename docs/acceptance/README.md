# 逐条验收证据（docs/acceptance）

本目录由 **`tools/acceptance.mjs`** 在对真实后端的一次空库全链路实跑中自动生成：

- 后端：SpringBoot 3.3.4（`java -jar gamejam-1.0.0.jar`，http://localhost:8080）
- 数据库：MySQL 8.4 `gamejam_db`（12 张表，空库起跑；全部数据由接口真实写入，无 mock）
- 时间：2026-12-26（文件内 `generatedAt`）

## 文件说明

| 文件 | 内容 |
|---|---|
| `api-evidence.json` | 机器可读：totals（94 用例 / 93 Java 业务用例 / 31 接口）、31 个接口列表（端点、handler、代码位置、用例数、通过数）、94 条用例完整记录（请求、预期、实际、结论） |
| `api-evidence.md` | 人读版：接口覆盖总表 + 每个接口逐条用例「请求 → 预期 → 实际 → 结论」 |
| `raw/001_...json` ~ `094_...json` | 每一条用例的原始 HTTP 请求/响应（token 已脱敏为 `<成员-token>`） |
| `schedule-evidence.json` | 排期专项：基准排期、赵敏暂不可用40分钟后排期、三方案对比、组长确认应用结果（before/after 完整 JSON） |

## 结果

- **用例：94 / 94 通过**（含 21 条负向：错密码、越权修改/交付/验收、格式不允许、重复投票、非组长切阶段/结算/设截止/应用、不可行方案、错误依赖、自验收、打回无原因、版本冲突等）
- **Java 业务接口：31 / 31 全部有通过证据**（另 1 条 `/uploads/**` 静态回读作为辅助验证）
- 原先快照 `0 / 22`：问题在「仓库只有 57 项断言汇总数字、没有逐条请求/预期/实际」；本次用本目录补齐

## 31 个 Java 业务接口

GameJamController（23）：`POST /api/team/create`、`POST /api/team/join`、`GET /api/team/info`、`POST /api/team/phase`、`POST /api/ideas`、`GET /api/ideas`、`PUT /api/ideas/{id}`、`GET /api/ideas/{id}/comments`、`POST /api/ideas/{id}/comments`、`POST /api/ideas/{id}/react`、`POST /api/ideas/{id}/vote`、`POST /api/vote/settle`、`POST /api/tasks`、`GET /api/tasks`、`POST /api/tasks/{id}/deliver`、`GET /api/gallery`、`POST /api/featured/design-doc`、`POST /api/featured/art-bg`、`DELETE /api/featured/art-bg/{deliveryId}`、`GET /api/main`、`GET /api/notifications`、`POST /api/notifications/read`、`GET /api/stats`

ScheduleController（6，本次新增）：`POST /api/schedule/deadline`、`POST /api/schedule/block`、`GET /api/schedule`、`POST /api/schedule/replan`、`POST /api/schedule/apply`、`GET /api/schedule/decisions`

## 复现

```bash
# 1. 空库（脚本会建名为「第9组-影子农场」的小组，重跑前请重建库）
mysql -uroot -p -e "DROP DATABASE IF EXISTS gamejam_db; CREATE DATABASE gamejam_db DEFAULT CHARACTER SET utf8mb4;"
# 2. 启动后端（application-local.properties 指向 gamejam_db）
cd backend && mvn package -DskipTests && java -jar target/gamejam-1.0.0.jar
# 3. 另开终端跑验收
node tools/acceptance.mjs
```
脚本会覆盖本目录的 `api-evidence.*`、`raw/*`、`schedule-evidence.json`，并在终端输出 `94/94 通过 · 31/31`。
