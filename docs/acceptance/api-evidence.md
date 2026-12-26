# GameJam 交付系统 · 逐条验收证据（请求 / 预期 / 实际）

- 生成时间：2026-12-26T11:20:11.454Z
- 后端地址：http://localhost:8080
- 数据库：MySQL 8.4 · gamejam_db（真实存取，非模拟数据）
- 复现：`node tools/acceptance.mjs`（先启动 SpringBoot，使用空库）
- 汇总：**79 / 79 条通过**；Java 业务接口 **29 / 29 全部有通过证据**（另 1 条辅助验证）

> 每条用例都包含：真实请求（方法/路径/鉴权/请求体或上传文件）→ 预期（HTTP 状态 + 断言）→ 实际响应 → 结论。原始记录见 `raw/` 目录与 `api-evidence.json`。

## 一、接口覆盖总表

| Java 业务接口 | 控制器 | 用例数 | 通过 |
|---|---|---|---|
| `DELETE /api/featured/art-bg/{deliveryId}` | GameJamController#removeArtBg | 1 | ✅ 1/1 |
| `GET /api/gallery` | GameJamController#gallery | 3 | ✅ 3/3 |
| `GET /api/ideas` | GameJamController#listIdeas | 2 | ✅ 2/2 |
| `GET /api/ideas/{id}/comments` | GameJamController#listComments | 2 | ✅ 2/2 |
| `GET /api/main` | GameJamController#mainPage | 1 | ✅ 1/1 |
| `GET /api/notifications` | GameJamController#notifications | 3 | ✅ 3/3 |
| `GET /api/schedule` | ScheduleController#schedule → ScheduleService#getSchedule | 3 | ✅ 3/3 |
| `GET /api/schedule/decisions` | ScheduleController#decisions → ScheduleService#decisions | 1 | ✅ 1/1 |
| `GET /api/stats` | GameJamController#stats | 1 | ✅ 1/1 |
| `GET /api/tasks` | GameJamController#listTasks | 1 | ✅ 1/1 |
| `GET /api/team/info` | GameJamController#teamInfo | 1 | ✅ 1/1 |
| `POST /api/featured/art-bg` | GameJamController#addArtBg | 1 | ✅ 1/1 |
| `POST /api/featured/design-doc` | GameJamController#setDesignDoc | 1 | ✅ 1/1 |
| `POST /api/ideas` | GameJamController#createIdea | 4 | ✅ 4/4 |
| `POST /api/ideas/{id}/comments` | GameJamController#commentIdea | 2 | ✅ 2/2 |
| `POST /api/ideas/{id}/react` | GameJamController#react | 4 | ✅ 4/4 |
| `POST /api/ideas/{id}/vote` | GameJamController#vote | 6 | ✅ 6/6 |
| `POST /api/notifications/read` | GameJamController#readNotifications | 1 | ✅ 1/1 |
| `POST /api/schedule/apply` | ScheduleController#apply → ScheduleService#apply | 3 | ✅ 3/3 |
| `POST /api/schedule/block` | ScheduleController#block → ScheduleService#setBlocked | 2 | ✅ 2/2 |
| `POST /api/schedule/deadline` | ScheduleController#deadline → ScheduleService#setDeadline | 2 | ✅ 2/2 |
| `POST /api/schedule/replan` | ScheduleController#replan → ScheduleService#replan | 1 | ✅ 1/1 |
| `POST /api/tasks` | GameJamController#createTask | 12 | ✅ 12/12 |
| `POST /api/tasks/{id}/deliver` | GameJamController#deliver | 8 | ✅ 8/8 |
| `POST /api/team/create` | GameJamController#createTeam | 1 | ✅ 1/1 |
| `POST /api/team/join` | GameJamController#joinTeam | 5 | ✅ 5/5 |
| `POST /api/team/phase` | GameJamController#setPhase | 2 | ✅ 2/2 |
| `POST /api/vote/settle` | GameJamController#settleVote | 2 | ✅ 2/2 |
| `PUT /api/ideas/{id}` | GameJamController#updateIdea | 2 | ✅ 2/2 |

## 二、逐条验收明细

### DELETE /api/featured/art-bg/{deliveryId}

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#removeArtBg

- **#56 取消置顶某张美术背景** ✅ 通过
  - 请求：`DELETE /api/featured/art-bg/4` · 身份：周柏至（组长） · 请求体/表单：（无）
  - 预期：HTTP 200 — success=true（美术全部 png 仍自动出现在首页背景，置顶记录被移除）
  - 实际：HTTP 200 — {"success":true,"data":{"designDoc":{"id":2,"taskCardId":1,"memberId":1,"fileName":"策划案-影子农场.docx","fileType":"docx","filePath":"/uploads/6cdda45bf73b4c309d935b83be22ebe6.docx","fileSize":37123,"note":"v1.0 完整策划案","createdAt":"2026-12-26T19:20:09.993984"},"artBackgrounds":[{"id":6,"taskCardId":5,"memberId":4,"fileName":"场景背景-夜森林.png","fileType":"png","filePath":"/uploads/a11249e652f5447c9d9dc557d57f9cde.png","fileSize":99131,"note":"第2章场景","createdAt":"2026-12-26T19:20:10.178672"},{"id":4,"taskC…

### GET /api/gallery

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#gallery

- **#52 职责展厅：跨职责查看全部交付（6 个文件）** ✅ 通过
  - 请求：`GET /api/gallery` · 身份：王芳（音乐） · 请求体/表单：（无）
  - 预期：HTTP 200 — 6 个交付文件（design1 + prog1 + music1 + art1×2 + art2×1），每项带 role/filePath
  - 实际：HTTP 200 — {"success":true,"data":[{"id":6,"fileName":"场景背景-夜森林.png","fileType":"png","filePath":"/uploads/a11249e652f5447c9d9dc557d57f9cde.png","fileSize":99131,"note":"第2章场景","createdAt":"2026-12-26T19:20:10.178672","role":"美术","cardTitle":"场景背景图","memberName":"赵敏"},{"id":5,"fileName":"主视觉-影子农场-旧版.jpg","fileType":"jpg","filePath":"/uploads/4d6a8e5a147742128f1e4ffb38162ba1.jpg","fileSize":62688,"note":"旧版草图","createdAt":"2026-12-26T19:20:10.13461","role":"美术","cardTitle":"主视觉概念图","memberName":"赵敏"},{"id":…
- **#53 职责展厅按职责筛选：美术 3 个文件** ✅ 通过
  - 请求：`GET /api/gallery?role=%E7%BE%8E%E6%9C%AF` · 身份：李明（程序） · 请求体/表单：（无）
  - 预期：HTTP 200 — 只返回美术职责的 3 个文件（2 png + 1 jpg）
  - 实际：HTTP 200 — {"success":true,"data":[{"id":6,"fileName":"场景背景-夜森林.png","fileType":"png","filePath":"/uploads/a11249e652f5447c9d9dc557d57f9cde.png","fileSize":99131,"note":"第2章场景","createdAt":"2026-12-26T19:20:10.178672","role":"美术","cardTitle":"场景背景图","memberName":"赵敏"},{"id":5,"fileName":"主视觉-影子农场-旧版.jpg","fileType":"jpg","filePath":"/uploads/4d6a8e5a147742128f1e4ffb38162ba1.jpg","fileSize":62688,"note":"旧版草图","createdAt":"2026-12-26T19:20:10.13461","role":"美术","cardTitle":"主视觉概念图","memberName":"赵敏"},{"id":…
- **#78 重排后回读交付文件：展厅仍可查 6 个文件** ✅ 通过
  - 请求：`GET /api/gallery` · 身份：王芳（音乐） · 请求体/表单：（无）
  - 预期：HTTP 200 — 6 个交付文件仍可回读（排期变化不影响已交付文件）
  - 实际：HTTP 200 — {"success":true,"data":[{"id":6,"fileName":"场景背景-夜森林.png","fileType":"png","filePath":"/uploads/a11249e652f5447c9d9dc557d57f9cde.png","fileSize":99131,"note":"第2章场景","createdAt":"2026-12-26T19:20:10.178672","role":"美术","cardTitle":"场景背景图","memberName":"赵敏"},{"id":5,"fileName":"主视觉-影子农场-旧版.jpg","fileType":"jpg","filePath":"/uploads/4d6a8e5a147742128f1e4ffb38162ba1.jpg","fileSize":62688,"note":"旧版草图","createdAt":"2026-12-26T19:20:10.13461","role":"美术","cardTitle":"主视觉概念图","memberName":"赵敏"},{"id":…

### GET /api/ideas

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#listIdeas

- **#12 查看全部创意卡（匿名）：仅 mine 标记自己那张** ✅ 通过
  - 请求：`GET /api/ideas` · 身份：王芳（音乐） · 请求体/表单：（无）
  - 预期：HTTP 200 — 返回 4 张卡；含 votes/likes/myReaction/commentCount/mine；不含作者身份字段
  - 实际：HTTP 200 — {"success":true,"data":[{"id":4,"summary":"纸上王国：折纸解谜","detail":"把现实场景折成纸模来解谜，手工艺质感 + 光影机关。","refImage":"","votes":0,"createdAt":"2026-12-26T19:20:08.884522","updatedAt":null,"mine":false,"commentCount":0,"likes":0,"myReaction":null},{"id":3,"summary":"节拍花园：节奏养成","detail":"跟着 BGM 的节拍点击，花开得越准长得越快。","refImage":"","votes":0,"createdAt":"2026-12-26T19:20:08.8601","updatedAt":null,"mine":true,"commentCount":0,"likes":0,"myReaction":null},{"id":2,"summary":"像素地牢 Run：随机地牢跑酷","detail":"每局随机生成地牢，收集影子碎片升级技…
- **#23 表态后查看列表：likes 与 myReaction 生效** ✅ 通过
  - 请求：`GET /api/ideas` · 身份：李明（程序） · 请求体/表单：（无）
  - 预期：HTTP 200 — 李明的 myReaction=LIKE，该卡 likes=2
  - 实际：HTTP 200 — {"success":true,"data":[{"id":4,"summary":"纸上王国：折纸解谜","detail":"把现实场景折成纸模来解谜，手工艺质感 + 光影机关。","refImage":"","votes":0,"createdAt":"2026-12-26T19:20:08.884522","updatedAt":null,"mine":false,"commentCount":0,"likes":0,"myReaction":null},{"id":3,"summary":"节拍花园：节奏养成","detail":"跟着 BGM 的节拍点击，花开得越准长得越快。","refImage":"","votes":0,"createdAt":"2026-12-26T19:20:08.8601","updatedAt":null,"mine":false,"commentCount":0,"likes":0,"myReaction":null},{"id":2,"summary":"像素地牢 Run：随机地牢跑酷","detail":"每局随机生成地牢，收集影子碎片升级…

### GET /api/ideas/{id}/comments

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#listComments

- **#15 查看某卡的意见列表（初始为空）** ✅ 通过
  - 请求：`GET /api/ideas/1/comments` · 身份：李明（程序） · 请求体/表单：（无）
  - 预期：HTTP 200 — success=true，返回数组（此时为空）
  - 实际：HTTP 200 — {"success":true,"data":[]}
- **#18 回复后查看意见列表（2 条：意见 + 回复）** ✅ 通过
  - 请求：`GET /api/ideas/1/comments` · 身份：周柏至（制作者） · 请求体/表单：（无）
  - 预期：HTTP 200 — 返回 2 条；回复带 parentId；ownerReply 标识制作者发言
  - 实际：HTTP 200 — {"success":true,"data":[{"id":1,"content":"玩法有潜力，建议影子成长做成曲线","parentId":null,"createdAt":"2026-12-26T19:20:09.049264","authorName":"李明","isMine":false,"ownerReply":false},{"id":2,"content":"好建议，已把影子成长改成 S 曲线","parentId":1,"createdAt":"2026-12-26T19:20:09.093342","authorName":"周柏至","isMine":true,"ownerReply":true}]}

### GET /api/main

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#mainPage

- **#57 主页面聚合：主创意 + 精选策划 docx + 美术背景** ✅ 通过
  - 请求：`GET /api/main` · 身份：周柏至（组长） · 请求体/表单：（无）
  - 预期：HTTP 200 — mainIdea.summary 含影子农场；designDoc=策划案-影子农场.docx；artBackgrounds≥2
  - 实际：HTTP 200 — {"success":true,"data":{"team":{"id":1,"name":"第9组-影子农场","phase":"delivery","mainIdeaId":1,"description":"48h GameJam · 主题「影子」","deadlineAt":null,"createdAt":"2026-12-26T19:20:08.195076"},"mainIdea":{"detail":"白天种植物，夜晚剪影；影子成长改为 S 曲线；5 章 30 关。","summary":"影子农场：种植物长出影子，剪影变道具（已修订）","votes":4,"id":1,"refImage":""},"designDoc":{"id":2,"taskCardId":1,"memberId":1,"fileName":"策划案-影子农场.docx","fileType":"docx","filePath":"/uploads/6cdda45bf73b4c309d935b83be22ebe6.docx","fileSize":37123,"note":"v1.0 完整策划案…

### GET /api/notifications

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#notifications

- **#24 制作者收到「新意见」通知** ✅ 通过
  - 请求：`GET /api/notifications` · 身份：周柏至（组长） · 请求体/表单：（无）
  - 预期：HTTP 200 — 包含 type=COMMENT 的通知（你的匿名创意卡「…」收到新意见…）
  - 实际：HTTP 200 — {"success":true,"data":[{"id":5,"memberId":1,"type":"COMMENT","content":"你的匿名创意卡「影子农场：种植物长出影子，剪影变道具（已修订）」收到新意见：玩法有潜力，建议影子成长做成曲线","refId":1,"read":false,"createdAt":"2026-12-26T19:20:09.065617"},{"id":4,"memberId":1,"type":"JOIN","content":"陈晨 加入了小组（职责：策划）","refId":5,"read":false,"createdAt":"2026-12-26T19:20:08.702299"},{"id":3,"memberId":1,"type":"JOIN","content":"赵敏 加入了小组（职责：美术）","refId":4,"read":false,"createdAt":"2026-12-26T19:20:08.656777"},{"id":2,"memberId":1,"type":"JOIN","content":"王芳 加…
- **#25 被回复者收到「回复」通知** ✅ 通过
  - 请求：`GET /api/notifications` · 身份：李明（程序） · 请求体/表单：（无）
  - 预期：HTTP 200 — 李明收到 type=REPLY 的通知（周柏至 回复了你的意见：…）
  - 实际：HTTP 200 — {"success":true,"data":[{"id":6,"memberId":2,"type":"REPLY","content":"周柏至 回复了你的意见：好建议，已把影子成长改成 S 曲线","refId":1,"read":false,"createdAt":"2026-12-26T19:20:09.106002"}]}
- **#27 已读后通知列表：read 全为 true** ✅ 通过
  - 请求：`GET /api/notifications` · 身份：周柏至（组长） · 请求体/表单：（无）
  - 预期：HTTP 200 — 所有通知 read=true
  - 实际：HTTP 200 — {"success":true,"data":[{"id":5,"memberId":1,"type":"COMMENT","content":"你的匿名创意卡「影子农场：种植物长出影子，剪影变道具（已修订）」收到新意见：玩法有潜力，建议影子成长做成曲线","refId":1,"read":true,"createdAt":"2026-12-26T19:20:09.065617"},{"id":4,"memberId":1,"type":"JOIN","content":"陈晨 加入了小组（职责：策划）","refId":5,"read":true,"createdAt":"2026-12-26T19:20:08.702299"},{"id":3,"memberId":1,"type":"JOIN","content":"赵敏 加入了小组（职责：美术）","refId":4,"read":true,"createdAt":"2026-12-26T19:20:08.656777"},{"id":2,"memberId":1,"type":"JOIN","content":"王芳 加入了小…

### GET /api/schedule

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/ScheduleController.java` · ScheduleController#schedule → ScheduleService#getSchedule

- **#68 查看基准排期：依赖/互斥/可用性/截止 约束检查** ✅ 通过
  - 请求：`GET /api/schedule` · 身份：周柏至（组长） · 请求体/表单：（无）
  - 预期：HTTP 200 — 6 个排期任务；makespan=110 ≤ 120；feasible=true；4 项约束检查为 true；关键链含「素材绘制→整合打包」
  - 实际：HTTP 200 — {"success":true,"data":{"now":"2026-12-26T19:20:10.716676800","deadlineAt":"2026-12-26T21:20:10.691039","deadlineInMin":120,"feasible":true,"makespanMin":110,"overMin":0,"items":[{"taskId":6,"title":"素材绘制（主视觉）","role":"美术","assigneeId":4,"assigneeName":"赵敏","skill":"素材","optional":false,"status":"TODO","dependsOn":[],"startMin":0,"endMin":60,"startAt":"2026-12-26T19:20:10","endAt":"2026-12-26T20:20:10"},{"taskId":7,"title":"程序 Demo","role":"程序","assigneeId":2,"assigneeName":"李明","skill":"程序","op…
- **#71 延期后查看排期：可行变 false，并说明原因与关键链** ✅ 通过
  - 请求：`GET /api/schedule` · 身份：周柏至（组长） · 请求体/表单：（无）
  - 预期：HTTP 200 — feasible=false；overMin>0；约束仍满足依赖/互斥/可用性，仅 deadlineMet=false；reasons 说明赵敏不可用→素材→整合链路
  - 实际：HTTP 200 — {"success":true,"data":{"now":"2026-12-26T19:20:10.768014100","deadlineAt":"2026-12-26T21:20:10.691039","deadlineInMin":120,"feasible":false,"makespanMin":150,"overMin":30,"items":[{"taskId":7,"title":"程序 Demo","role":"程序","assigneeId":2,"assigneeName":"李明","skill":"程序","optional":false,"status":"TODO","dependsOn":[],"startMin":0,"endMin":50,"startAt":"2026-12-26T19:20:10","endAt":"2026-12-26T20:10:10"},{"taskId":8,"title":"BGM 与音效","role":"音乐","assigneeId":3,"assigneeName":"王芳","skill":"音乐","op…
- **#76 应用后查看排期：可行恢复，约束全部通过** ✅ 通过
  - 请求：`GET /api/schedule` · 身份：周柏至（组长） · 请求体/表单：（无）
  - 预期：HTTP 200 — feasible=true；makespan≈115≤120；演示视频已 DROPPED 不在排期；4 项约束全 true
  - 实际：HTTP 200 — {"success":true,"data":{"now":"2026-12-26T19:20:10.888734800","deadlineAt":"2026-12-26T21:20:10.691039","deadlineInMin":120,"feasible":true,"makespanMin":115,"overMin":0,"items":[{"taskId":7,"title":"程序 Demo","role":"程序","assigneeId":2,"assigneeName":"李明","skill":"程序","optional":false,"status":"TODO","dependsOn":[],"startMin":0,"endMin":50,"startAt":"2026-12-26T19:20:10","endAt":"2026-12-26T20:10:10"},{"taskId":8,"title":"BGM 与音效","role":"音乐","assigneeId":3,"assigneeName":"王芳","skill":"音乐","opti…

### GET /api/schedule/decisions

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/ScheduleController.java` · ScheduleController#decisions → ScheduleService#decisions

- **#77 决策留痕：可回看人工选择与延期前后完整排期** ✅ 通过
  - 请求：`GET /api/schedule/decisions` · 身份：周柏至（组长） · 请求体/表单：（无）
  - 预期：HTTP 200 — 至少 1 条决策：option=reduce，note 含人工选择说明，before.feasible=false，after.feasible=true
  - 实际：HTTP 200 — {"success":true,"data":[{"id":1,"option":"reduce","optionTitle":"方案C · 缩减范围（放弃可选项 + 压缩工时）","note":"采用缩减范围：放弃可选演示视频，素材绘制压缩到45分钟（组长周柏至确认）","actor":"周柏至","createdAt":"2026-12-26T19:20:10.86365","before":{"now":"2026-12-26T19:20:10.840385600","deadlineAt":"2026-12-26T21:20:10.691039","deadlineInMin":120,"feasible":false,"makespanMin":150,"overMin":30,"items":[{"taskId":7,"title":"程序 Demo","role":"程序","assigneeId":2,"assigneeName":"李明","skill":"程序","optional":false,"status":"TODO","dependsOn":[],"sta…

### GET /api/stats

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#stats

- **#58 统计接口：职责完成情况 + 创意票数排行** ✅ 通过
  - 请求：`GET /api/stats` · 身份：周柏至（组长） · 请求体/表单：（无）
  - 预期：HTTP 200 — byRole 策划1 程序1 音乐1 美术2；ideaVotes 最高 4（影子农场）
  - 实际：HTTP 200 — {"success":true,"data":{"byRole":{"策划":{"total":1,"done":1},"程序":{"total":1,"done":1},"音乐":{"total":1,"done":1},"美术":{"total":2,"done":2}},"ideaLabels":["影子农场：种植物长出影子，剪影变道具（已修订）","像素地牢 Run：随机地牢跑酷","节拍花园：节奏养成","纸上王国：折纸解谜"],"ideaVotes":[4,1,0,0],"unread":9}}

### GET /api/tasks

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#listTasks

- **#43 程序组员待办列表：只把本职责卡标为 myTodo** ✅ 通过
  - 请求：`GET /api/tasks` · 身份：李明（程序） · 请求体/表单：（无）
  - 预期：HTTP 200 — 共 5 张要求卡；仅「程序」卡 myTodo=true
  - 实际：HTTP 200 — {"success":true,"data":[{"id":5,"role":"美术","title":"场景背景图","params":"夜森林 / 玻璃海，png 1024×576","allowedTypes":"png","status":"TODO","createdAt":"2026-12-26T19:20:09.763484","deliveries":[],"myTodo":false},{"id":4,"role":"美术","title":"主视觉概念图","params":"1200×675，png 或 jpg","allowedTypes":"png,jpg","status":"TODO","createdAt":"2026-12-26T19:20:09.742135","deliveries":[],"myTodo":false},{"id":3,"role":"音乐","title":"BGM 与音效包","params":"白天/夜晚主题曲 + 3 音效，zip","allowedTypes":"zip","status":"TODO","created…

### GET /api/team/info

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#teamInfo

- **#7 查看小组信息（5 名成员，成员列表不泄露 token/anonCode）** ✅ 通过
  - 请求：`GET /api/team/info` · 身份：周柏至（组长） · 请求体/表单：（无）
  - 预期：HTTP 200 — members 共 5 人，每项含 nickname/role/skills，不含 token 与 anonCode
  - 实际：HTTP 200 — {"success":true,"data":{"team":{"id":1,"name":"第9组-影子农场","phase":"brainstorm","mainIdeaId":null,"description":"48h GameJam · 主题「影子」","deadlineAt":null,"createdAt":"2026-12-26T19:20:08.195076"},"members":[{"id":1,"nickname":"周柏至","role":"策划","note":"组长 / 玩法策划","leader":true,"skills":"策划,整合"},{"id":2,"nickname":"李明","role":"程序","note":"Unity / Java 程序","leader":false,"skills":"程序"},{"id":3,"nickname":"王芳","role":"音乐","note":"作曲 / 音效","leader":false,"skills":"音乐"},{"id":4,"nickname":"赵敏","role":"美术…

### POST /api/featured/art-bg

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#addArtBg

- **#55 美术 png 加入首页背景（置顶）** ✅ 通过
  - 请求：`POST /api/featured/art-bg` · 身份：周柏至（组长） · 请求体/表单：`{"deliveryId":4}`
  - 预期：HTTP 200 — success=true，返回 {designDoc, artBackgrounds}；所有美术 png 自动在背景中
  - 实际：HTTP 200 — {"success":true,"data":{"designDoc":{"id":2,"taskCardId":1,"memberId":1,"fileName":"策划案-影子农场.docx","fileType":"docx","filePath":"/uploads/6cdda45bf73b4c309d935b83be22ebe6.docx","fileSize":37123,"note":"v1.0 完整策划案","createdAt":"2026-12-26T19:20:09.993984"},"artBackgrounds":[{"id":4,"taskCardId":4,"memberId":4,"fileName":"主视觉-影子农场.png","fileType":"png","filePath":"/uploads/0305e2dd8883482baf4927db31d27a07.png","fileSize":99131,"note":"主视觉海报","createdAt":"2026-12-26T19:20:10.092085"},{"id":6,"taskC…

### POST /api/featured/design-doc

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#setDesignDoc

- **#54 设为首页策划文档（策划 docx 单选）** ✅ 通过
  - 请求：`POST /api/featured/design-doc` · 身份：周柏至（组长） · 请求体/表单：`{"deliveryId":2}`
  - 预期：HTTP 200 — success=true，记录 DESIGN_DOC 精选
  - 实际：HTTP 200 — {"success":true,"data":{"id":1,"teamId":1,"kind":"DESIGN_DOC","deliveryId":2,"sortOrder":0,"createdAt":"2026-12-26T19:20:10.2586152"}}

### POST /api/ideas

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#createIdea

- **#8 制作匿名创意卡：影子农场：种植物长出影子…** ✅ 通过
  - 请求：`POST /api/ideas` · 身份：leader · 请求体/表单：`{"summary":"影子农场：种植物长出影子，剪影变道具","detail":"白天种植物，夜晚把影子剪下来当种子，长出新的影子植物；5 章 30 关；手绘紫黄剪纸风。","refImage":""}`
  - 预期：HTTP 200 — 创建成功；卡片只存匿名编号（authorAnonCode），不存 memberId（不记名）
  - 实际：HTTP 200 — {"success":true,"data":{"id":1,"teamId":1,"authorAnonCode":"A01","summary":"影子农场：种植物长出影子，剪影变道具","detail":"白天种植物，夜晚把影子剪下来当种子，长出新的影子植物；5 章 30 关；手绘紫黄剪纸风。","refImage":"","votes":0,"createdAt":"2026-12-26T19:20:08.7956949","updatedAt":null}}
- **#9 制作匿名创意卡：像素地牢 Run：随机地…** ✅ 通过
  - 请求：`POST /api/ideas` · 身份：li · 请求体/表单：`{"summary":"像素地牢 Run：随机地牢跑酷","detail":"每局随机生成地牢，收集影子碎片升级技能，越跑越快。","refImage":""}`
  - 预期：HTTP 200 — 创建成功；卡片只存匿名编号（authorAnonCode），不存 memberId（不记名）
  - 实际：HTTP 200 — {"success":true,"data":{"id":2,"teamId":1,"authorAnonCode":"A02","summary":"像素地牢 Run：随机地牢跑酷","detail":"每局随机生成地牢，收集影子碎片升级技能，越跑越快。","refImage":"","votes":0,"createdAt":"2026-12-26T19:20:08.8309018","updatedAt":null}}
- **#10 制作匿名创意卡：节拍花园：节奏养成…** ✅ 通过
  - 请求：`POST /api/ideas` · 身份：wang · 请求体/表单：`{"summary":"节拍花园：节奏养成","detail":"跟着 BGM 的节拍点击，花开得越准长得越快。","refImage":""}`
  - 预期：HTTP 200 — 创建成功；卡片只存匿名编号（authorAnonCode），不存 memberId（不记名）
  - 实际：HTTP 200 — {"success":true,"data":{"id":3,"teamId":1,"authorAnonCode":"A03","summary":"节拍花园：节奏养成","detail":"跟着 BGM 的节拍点击，花开得越准长得越快。","refImage":"","votes":0,"createdAt":"2026-12-26T19:20:08.8600999","updatedAt":null}}
- **#11 制作匿名创意卡：纸上王国：折纸解谜…** ✅ 通过
  - 请求：`POST /api/ideas` · 身份：zhao · 请求体/表单：`{"summary":"纸上王国：折纸解谜","detail":"把现实场景折成纸模来解谜，手工艺质感 + 光影机关。","refImage":""}`
  - 预期：HTTP 200 — 创建成功；卡片只存匿名编号（authorAnonCode），不存 memberId（不记名）
  - 实际：HTTP 200 — {"success":true,"data":{"id":4,"teamId":1,"authorAnonCode":"A04","summary":"纸上王国：折纸解谜","detail":"把现实场景折成纸模来解谜，手工艺质感 + 光影机关。","refImage":"","votes":0,"createdAt":"2026-12-26T19:20:08.8845216","updatedAt":null}}

### POST /api/ideas/{id}/comments

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#commentIdea

- **#16 李明对周柏至的匿名创意卡发表意见** ✅ 通过
  - 请求：`POST /api/ideas/1/comments` · 身份：李明（程序） · 请求体/表单：`{"content":"玩法有潜力，建议影子成长做成曲线"}`
  - 预期：HTTP 200 — success=true，意见入库并通知卡片制作者
  - 实际：HTTP 200 — {"success":true,"data":{"id":1,"ideaId":1,"authorId":2,"content":"玩法有潜力，建议影子成长做成曲线","parentId":null,"createdAt":"2026-12-26T19:20:09.0492639"}}
- **#17 制作者周柏至回复该意见** ✅ 通过
  - 请求：`POST /api/ideas/1/comments` · 身份：周柏至（制作者） · 请求体/表单：`{"content":"好建议，已把影子成长改成 S 曲线","parentId":1}`
  - 预期：HTTP 200 — success=true，回复挂在 parentId 下并通知被回复者
  - 实际：HTTP 200 — {"success":true,"data":{"id":2,"ideaId":1,"authorId":1,"content":"好建议，已把影子成长改成 S 曲线","parentId":1,"createdAt":"2026-12-26T19:20:09.0933424"}}

### POST /api/ideas/{id}/react

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#react

- **#19 滑动表态：李明右滑喜欢（LIKE）** ✅ 通过
  - 请求：`POST /api/ideas/1/react` · 身份：李明（程序） · 请求体/表单：`{"action":"LIKE"}`
  - 预期：HTTP 200 — success=true，action=LIKE，likes=1
  - 实际：HTTP 200 — {"success":true,"data":{"ideaId":1,"action":"LIKE","likes":1}}
- **#20 滑动表态：王芳左滑不喜欢（PASS）** ✅ 通过
  - 请求：`POST /api/ideas/1/react` · 身份：王芳（音乐） · 请求体/表单：`{"action":"PASS"}`
  - 预期：HTTP 200 — success=true，action=PASS（不计入喜欢数）
  - 实际：HTTP 200 — {"success":true,"data":{"ideaId":1,"action":"PASS","likes":1}}
- **#21 滑动表态：赵敏右滑喜欢（likes=2）** ✅ 通过
  - 请求：`POST /api/ideas/1/react` · 身份：赵敏（美术） · 请求体/表单：`{"action":"LIKE"}`
  - 预期：HTTP 200 — success=true，likes=2
  - 实际：HTTP 200 — {"success":true,"data":{"ideaId":1,"action":"LIKE","likes":2}}
- **#22 非法表态 action 被拒** ✅ 通过
  - 请求：`POST /api/ideas/1/react` · 身份：李明（程序） · 请求体/表单：`{"action":"XX"}`
  - 预期：HTTP 400 — success=false，message 含「LIKE」「PASS」
  - 实际：HTTP 400 — {"success":false,"message":"表态只能是 LIKE（喜欢）或 PASS（不喜欢）"}

### POST /api/ideas/{id}/vote

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#vote

- **#30 投票：周柏至投「像素地牢 Run」** ✅ 通过
  - 请求：`POST /api/ideas/2/vote` · 身份：周柏至（组长） · 请求体/表单：`{}`
  - 预期：HTTP 200 — success=true，votes=1
  - 实际：HTTP 200 — {"success":true,"data":{"id":2,"teamId":1,"authorAnonCode":"A02","summary":"像素地牢 Run：随机地牢跑酷","detail":"每局随机生成地牢，收集影子碎片升级技能，越跑越快。","refImage":"","votes":1,"createdAt":"2026-12-26T19:20:08.830902","updatedAt":null}}
- **#31 投票防重：周柏至对同一张卡再投被拒** ✅ 通过
  - 请求：`POST /api/ideas/2/vote` · 身份：周柏至（组长） · 请求体/表单：`{}`
  - 预期：HTTP 400 — success=false，message=「你已经投过这张卡了」；数据库 UK(member_id, idea_id) 兜底
  - 实际：HTTP 400 — {"success":false,"message":"你已经投过这张卡了"}
- **#32 投票：李明 投主创意「影子农场」** ✅ 通过
  - 请求：`POST /api/ideas/1/vote` · 身份：李明（组员） · 请求体/表单：`{}`
  - 预期：HTTP 200 — success=true，votes=1
  - 实际：HTTP 200 — {"success":true,"data":{"id":1,"teamId":1,"authorAnonCode":"A01","summary":"影子农场：种植物长出影子，剪影变道具（已修订）","detail":"白天种植物，夜晚剪影；影子成长改为 S 曲线；5 章 30 关。","refImage":"","votes":1,"createdAt":"2026-12-26T19:20:08.795695","updatedAt":"2026-12-26T19:20:08.95154"}}
- **#33 投票：王芳 投主创意「影子农场」** ✅ 通过
  - 请求：`POST /api/ideas/1/vote` · 身份：王芳（组员） · 请求体/表单：`{}`
  - 预期：HTTP 200 — success=true，votes=2
  - 实际：HTTP 200 — {"success":true,"data":{"id":1,"teamId":1,"authorAnonCode":"A01","summary":"影子农场：种植物长出影子，剪影变道具（已修订）","detail":"白天种植物，夜晚剪影；影子成长改为 S 曲线；5 章 30 关。","refImage":"","votes":2,"createdAt":"2026-12-26T19:20:08.795695","updatedAt":"2026-12-26T19:20:08.95154"}}
- **#34 投票：赵敏 投主创意「影子农场」** ✅ 通过
  - 请求：`POST /api/ideas/1/vote` · 身份：赵敏（组员） · 请求体/表单：`{}`
  - 预期：HTTP 200 — success=true，votes=3
  - 实际：HTTP 200 — {"success":true,"data":{"id":1,"teamId":1,"authorAnonCode":"A01","summary":"影子农场：种植物长出影子，剪影变道具（已修订）","detail":"白天种植物，夜晚剪影；影子成长改为 S 曲线；5 章 30 关。","refImage":"","votes":3,"createdAt":"2026-12-26T19:20:08.795695","updatedAt":"2026-12-26T19:20:08.95154"}}
- **#35 投票：陈晨 投主创意「影子农场」** ✅ 通过
  - 请求：`POST /api/ideas/1/vote` · 身份：陈晨（组员） · 请求体/表单：`{}`
  - 预期：HTTP 200 — success=true，votes=4
  - 实际：HTTP 200 — {"success":true,"data":{"id":1,"teamId":1,"authorAnonCode":"A01","summary":"影子农场：种植物长出影子，剪影变道具（已修订）","detail":"白天种植物，夜晚剪影；影子成长改为 S 曲线；5 章 30 关。","refImage":"","votes":4,"createdAt":"2026-12-26T19:20:08.795695","updatedAt":"2026-12-26T19:20:08.95154"}}

### POST /api/notifications/read

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#readNotifications

- **#26 全部通知标为已读** ✅ 通过
  - 请求：`POST /api/notifications/read` · 身份：周柏至（组长） · 请求体/表单：`{}`
  - 预期：HTTP 200 — success=true
  - 实际：HTTP 200 — {"success":true,"data":true}

### POST /api/schedule/apply

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/ScheduleController.java` · ScheduleController#apply → ScheduleService#apply

- **#73 应用不可行方案被拒（parallel 仍超 10 分钟）** ✅ 通过
  - 请求：`POST /api/schedule/apply` · 身份：周柏至（组长） · 请求体/表单：`{"option":"parallel","note":"试试并行"}`
  - 预期：HTTP 400 — success=false，message 含「仍无法按时完成」
  - 实际：HTTP 400 — {"success":false,"message":"方案「方案B · 先做可并行工作（只调执行顺序）」仍无法按时完成（超 10.0 分钟），不能应用，请改选可行方案"}
- **#74 非组长确认应用被拒** ✅ 通过
  - 请求：`POST /api/schedule/apply` · 身份：李明（程序） · 请求体/表单：`{"option":"reduce","note":"越权"}`
  - 预期：HTTP 400 — success=false，message 含「只有组长能确认并应用重排方案」
  - 实际：HTTP 400 — {"success":false,"message":"只有组长能确认并应用重排方案"}
- **#75 组长确认应用方案C（缩减范围）：放弃可选演示视频 + 压缩素材绘制 60→45** ✅ 通过
  - 请求：`POST /api/schedule/apply` · 身份：周柏至（组长） · 请求体/表单：`{"option":"reduce","note":"采用缩减范围：放弃可选演示视频，素材绘制压缩到45分钟（组长周柏至确认）"}`
  - 预期：HTTP 200 — success=true；decisionId；appliedChanges=2（drop/compress）；after.feasible=true（≤120）
  - 实际：HTTP 200 — {"success":true,"data":{"decisionId":1,"option":"reduce","optionTitle":"方案C · 缩减范围（放弃可选项 + 压缩工时）","note":"采用缩减范围：放弃可选演示视频，素材绘制压缩到45分钟（组长周柏至确认）","actor":"周柏至","appliedChanges":[{"kind":"drop","taskId":11,"title":"演示视频（可选）","display":"放弃可选任务「演示视频（可选）」（省 20 分钟）"},{"kind":"compress","taskId":6,"title":"素材绘制（主视觉）","display":"压缩「素材绘制（主视觉）」：60 → 45 分钟（精简版）","fromMin":60,"toMin":45}],"before":{"now":"2026-12-26T19:20:10.840385600","deadlineAt":"2026-12-26T21:20:10.691039","deadlineInMin":120,"feasible":…

### POST /api/schedule/block

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/ScheduleController.java` · ScheduleController#block → ScheduleService#setBlocked

- **#69 非组长设置成员不可用被拒** ✅ 通过
  - 请求：`POST /api/schedule/block` · 身份：李明（程序） · 请求体/表单：`{"memberId":4,"minutes":40}`
  - 预期：HTTP 400 — success=false，message 含「只有组长」
  - 实际：HTTP 400 — {"success":false,"message":"只有组长能设置成员暂时不可用"}
- **#70 模拟延期：唯一会做素材的赵敏暂不可用 40 分钟** ✅ 通过
  - 请求：`POST /api/schedule/block` · 身份：周柏至（组长） · 请求体/表单：`{"memberId":4,"minutes":40,"reason":"美术延期 40 分钟"}`
  - 预期：HTTP 200 — success=true，blockedMin=40（到点自动恢复）
  - 实际：HTTP 200 — {"success":true,"data":{"memberId":4,"nickname":"赵敏","skills":"美术,素材","blockedUntil":"2026-12-26T20:00:10.7457861","blockedMin":40,"reason":"美术延期 40 分钟"}}

### POST /api/schedule/deadline

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/ScheduleController.java` · ScheduleController#deadline → ScheduleService#setDeadline

- **#66 非组长设置截止时间被拒** ✅ 通过
  - 请求：`POST /api/schedule/deadline` · 身份：李明（程序） · 请求体/表单：`{"minutesFromNow":120}`
  - 预期：HTTP 400 — success=false，message 含「只有组长」
  - 实际：HTTP 400 — {"success":false,"message":"只有组长能设置截止时间"}
- **#67 组长设置交付截止时间：+120 分钟** ✅ 通过
  - 请求：`POST /api/schedule/deadline` · 身份：周柏至（组长） · 请求体/表单：`{"minutesFromNow":120}`
  - 预期：HTTP 200 — success=true，deadlineInMin ≈ 120
  - 实际：HTTP 200 — {"success":true,"data":{"teamId":1,"deadlineAt":"2026-12-26T21:20:10.6910386","deadlineInMin":120}}

### POST /api/schedule/replan

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/ScheduleController.java` · ScheduleController#replan → ScheduleService#replan

- **#72 重新排期：自动给出 3 个备选方案（换人 / 并行 / 缩减范围）** ✅ 通过
  - 请求：`POST /api/schedule/replan` · 身份：周柏至（组长） · 请求体/表单：`{}`
  - 预期：HTTP 200 — options=3：reassign 不可行（素材只有赵敏会）；parallel 不可行（130 分超 10）；reduce 可行（115 分≤120）
  - 实际：HTTP 200 — {"success":true,"data":{"schedule":{"now":"2026-12-26T19:20:10.785643700","deadlineAt":"2026-12-26T21:20:10.691039","deadlineInMin":120,"feasible":false,"makespanMin":150,"overMin":30,"items":[{"taskId":7,"title":"程序 Demo","role":"程序","assigneeId":2,"assigneeName":"李明","skill":"程序","optional":false,"status":"TODO","dependsOn":[],"startMin":0,"endMin":50,"startAt":"2026-12-26T19:20:10","endAt":"2026-12-26T20:10:10"},{"taskId":8,"title":"BGM 与音效","role":"音乐","assigneeId":3,"assigneeName":"王芳","ski…

### POST /api/tasks

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#createTask

- **#38 创建策划要求卡：游戏策划案文档** ✅ 通过
  - 请求：`POST /api/tasks` · 身份：周柏至（组长） · 请求体/表单：`{"role":"策划","title":"游戏策划案文档","params":"完整策划案：玩法/关卡/美术方向，docx","allowedTypes":"docx"}`
  - 预期：HTTP 200 — success=true；不传 assigneeId → 普通要求卡，不进入排期
  - 实际：HTTP 200 — {"success":true,"data":{"id":1,"teamId":1,"role":"策划","title":"游戏策划案文档","params":"完整策划案：玩法/关卡/美术方向，docx","creatorId":1,"allowedTypes":"docx","status":"TODO","assigneeId":null,"estimateMin":30,"minEstimateMin":30,"optional":false,"skill":"策划","createdAt":"2026-12-26T19:20:09.6694504"}}
- **#39 创建程序要求卡：可运行 Demo 压缩包** ✅ 通过
  - 请求：`POST /api/tasks` · 身份：周柏至（组长） · 请求体/表单：`{"role":"程序","title":"可运行 Demo 压缩包","params":"含源码与运行说明，zip","allowedTypes":"zip"}`
  - 预期：HTTP 200 — success=true；不传 assigneeId → 普通要求卡，不进入排期
  - 实际：HTTP 200 — {"success":true,"data":{"id":2,"teamId":1,"role":"程序","title":"可运行 Demo 压缩包","params":"含源码与运行说明，zip","creatorId":1,"allowedTypes":"zip","status":"TODO","assigneeId":null,"estimateMin":30,"minEstimateMin":30,"optional":false,"skill":"程序","createdAt":"2026-12-26T19:20:09.6963821"}}
- **#40 创建音乐要求卡：BGM 与音效包** ✅ 通过
  - 请求：`POST /api/tasks` · 身份：周柏至（组长） · 请求体/表单：`{"role":"音乐","title":"BGM 与音效包","params":"白天/夜晚主题曲 + 3 音效，zip","allowedTypes":"zip"}`
  - 预期：HTTP 200 — success=true；不传 assigneeId → 普通要求卡，不进入排期
  - 实际：HTTP 200 — {"success":true,"data":{"id":3,"teamId":1,"role":"音乐","title":"BGM 与音效包","params":"白天/夜晚主题曲 + 3 音效，zip","creatorId":1,"allowedTypes":"zip","status":"TODO","assigneeId":null,"estimateMin":30,"minEstimateMin":30,"optional":false,"skill":"音乐","createdAt":"2026-12-26T19:20:09.7223558"}}
- **#41 创建美术要求卡：主视觉概念图** ✅ 通过
  - 请求：`POST /api/tasks` · 身份：周柏至（组长） · 请求体/表单：`{"role":"美术","title":"主视觉概念图","params":"1200×675，png 或 jpg","allowedTypes":"png,jpg"}`
  - 预期：HTTP 200 — success=true；不传 assigneeId → 普通要求卡，不进入排期
  - 实际：HTTP 200 — {"success":true,"data":{"id":4,"teamId":1,"role":"美术","title":"主视觉概念图","params":"1200×675，png 或 jpg","creatorId":1,"allowedTypes":"png,jpg","status":"TODO","assigneeId":null,"estimateMin":30,"minEstimateMin":30,"optional":false,"skill":"美术","createdAt":"2026-12-26T19:20:09.7421349"}}
- **#42 创建美术要求卡：场景背景图** ✅ 通过
  - 请求：`POST /api/tasks` · 身份：周柏至（组长） · 请求体/表单：`{"role":"美术","title":"场景背景图","params":"夜森林 / 玻璃海，png 1024×576","allowedTypes":"png"}`
  - 预期：HTTP 200 — success=true；不传 assigneeId → 普通要求卡，不进入排期
  - 实际：HTTP 200 — {"success":true,"data":{"id":5,"teamId":1,"role":"美术","title":"场景背景图","params":"夜森林 / 玻璃海，png 1024×576","creatorId":1,"allowedTypes":"png","status":"TODO","assigneeId":null,"estimateMin":30,"minEstimateMin":30,"optional":false,"skill":"美术","createdAt":"2026-12-26T19:20:09.7634837"}}
- **#59 创建排期任务：素材绘制（主视觉）（美术 · 预计 60 分钟）** ✅ 通过
  - 请求：`POST /api/tasks` · 身份：周柏至（组长） · 请求体/表单：`{"role":"美术","title":"素材绘制（主视觉）","params":"主视觉 1200×675 png","allowedTypes":"png","skill":"素材","assigneeId":4,"estimateMin":60,"minEstimateMin":45,"optional":false}`
  - 预期：HTTP 200 — success=true，assigneeId/estimateMin/minEstimateMin 入库（进入排期）
  - 实际：HTTP 200 — {"success":true,"data":{"id":6,"teamId":1,"role":"美术","title":"素材绘制（主视觉）","params":"主视觉 1200×675 png","creatorId":1,"allowedTypes":"png","status":"TODO","assigneeId":4,"estimateMin":60,"minEstimateMin":45,"optional":false,"skill":"素材","createdAt":"2026-12-26T19:20:10.4938744"}}
- **#60 创建排期任务：程序 Demo（程序 · 预计 50 分钟）** ✅ 通过
  - 请求：`POST /api/tasks` · 身份：周柏至（组长） · 请求体/表单：`{"role":"程序","title":"程序 Demo","params":"可运行 Demo 打包","allowedTypes":"zip","skill":"程序","assigneeId":2,"estimateMin":50,"minEstimateMin":40,"optional":false}`
  - 预期：HTTP 200 — success=true，assigneeId/estimateMin/minEstimateMin 入库（进入排期）
  - 实际：HTTP 200 — {"success":true,"data":{"id":7,"teamId":1,"role":"程序","title":"程序 Demo","params":"可运行 Demo 打包","creatorId":1,"allowedTypes":"zip","status":"TODO","assigneeId":2,"estimateMin":50,"minEstimateMin":40,"optional":false,"skill":"程序","createdAt":"2026-12-26T19:20:10.5187338"}}
- **#61 创建排期任务：BGM 与音效（音乐 · 预计 40 分钟）** ✅ 通过
  - 请求：`POST /api/tasks` · 身份：周柏至（组长） · 请求体/表单：`{"role":"音乐","title":"BGM 与音效","params":"白天/夜晚主题曲 + 音效","allowedTypes":"zip","skill":"音乐","assigneeId":3,"estimateMin":40,"minEstimateMin":30,"optional":false}`
  - 预期：HTTP 200 — success=true，assigneeId/estimateMin/minEstimateMin 入库（进入排期）
  - 实际：HTTP 200 — {"success":true,"data":{"id":8,"teamId":1,"role":"音乐","title":"BGM 与音效","params":"白天/夜晚主题曲 + 音效","creatorId":1,"allowedTypes":"zip","status":"TODO","assigneeId":3,"estimateMin":40,"minEstimateMin":30,"optional":false,"skill":"音乐","createdAt":"2026-12-26T19:20:10.5378151"}}
- **#62 创建排期任务：关卡文案（策划 · 预计 30 分钟）** ✅ 通过
  - 请求：`POST /api/tasks` · 身份：周柏至（组长） · 请求体/表单：`{"role":"策划","title":"关卡文案","params":"关卡表 + 文案说明","allowedTypes":"docx","skill":"文案","assigneeId":5,"estimateMin":30,"minEstimateMin":20,"optional":false}`
  - 预期：HTTP 200 — success=true，assigneeId/estimateMin/minEstimateMin 入库（进入排期）
  - 实际：HTTP 200 — {"success":true,"data":{"id":9,"teamId":1,"role":"策划","title":"关卡文案","params":"关卡表 + 文案说明","creatorId":1,"allowedTypes":"docx","status":"TODO","assigneeId":5,"estimateMin":30,"minEstimateMin":20,"optional":false,"skill":"文案","createdAt":"2026-12-26T19:20:10.5638088"}}
- **#63 创建排期任务：整合打包（依赖「素材绘制」与「程序 Demo」）** ✅ 通过
  - 请求：`POST /api/tasks` · 身份：周柏至（组长） · 请求体/表单：`{"role":"策划","title":"整合打包","params":"整合素材、程序、音乐、文案并打包","allowedTypes":"zip","skill":"整合","assigneeId":1,"estimateMin":30,"minEstimateMin":15,"dependsOn":[6,7]}`
  - 预期：HTTP 200 — success=true；依赖 [素材绘制, 程序Demo] 入库，无环
  - 实际：HTTP 200 — {"success":true,"data":{"id":10,"teamId":1,"role":"策划","title":"整合打包","params":"整合素材、程序、音乐、文案并打包","creatorId":1,"allowedTypes":"zip","status":"TODO","assigneeId":1,"estimateMin":30,"minEstimateMin":15,"optional":false,"skill":"整合","createdAt":"2026-12-26T19:20:10.5879201"}}
- **#64 创建排期任务：演示视频（可选，依赖「BGM 与音效」「关卡文案」）** ✅ 通过
  - 请求：`POST /api/tasks` · 身份：周柏至（组长） · 请求体/表单：`{"role":"策划","title":"演示视频（可选）","params":"提交演示视频（可选，可放弃）","allowedTypes":"zip","skill":"整合","assigneeId":1,"estimateMin":20,"minEstimateMin":15,"optional":true,"dependsOn":[8,9]}`
  - 预期：HTTP 200 — success=true，optional=true
  - 实际：HTTP 200 — {"success":true,"data":{"id":11,"teamId":1,"role":"策划","title":"演示视频（可选）","params":"提交演示视频（可选，可放弃）","creatorId":1,"allowedTypes":"zip","status":"TODO","assigneeId":1,"estimateMin":20,"minEstimateMin":15,"optional":true,"skill":"整合","createdAt":"2026-12-26T19:20:10.6305133"}}
- **#65 依赖不存在被拒（约束校验）** ✅ 通过
  - 请求：`POST /api/tasks` · 身份：周柏至（组长） · 请求体/表单：`{"role":"策划","title":"错误依赖任务","params":"","allowedTypes":"zip","assigneeId":1,"estimateMin":10,"dependsOn":[999999]}`
  - 预期：HTTP 400 — success=false，message 含「前置任务不存在」
  - 实际：HTTP 400 — {"success":false,"message":"前置任务不存在：id=999999"}

### POST /api/tasks/{id}/deliver

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#deliver

- **#44 程序交付 zip：可运行 Demo（本职责）** ✅ 通过
  - 请求：`POST /api/tasks/2/deliver` · 身份：李明（程序） · 请求体/表单：`{"multipart":true,"file":"gamejam-demo.zip（576 bytes）","note":"v0.1 可运行 Demo"}`
  - 预期：HTTP 200 — success=true，fileType=zip，filePath=/uploads/…
  - 实际：HTTP 200 — {"success":true,"data":{"id":1,"taskCardId":2,"memberId":2,"fileName":"gamejam-demo.zip","fileType":"zip","filePath":"/uploads/61e6b26098584ca4bf1126dc57791a3a.zip","fileSize":576,"note":"v0.1 可运行 Demo","createdAt":"2026-12-26T19:20:09.8793861"}}
- **#45 非对应职责交付被拒（程序交美术卡）** ✅ 通过
  - 请求：`POST /api/tasks/4/deliver` · 身份：李明（程序） · 请求体/表单：`{"multipart":true,"file":"非法交付.png（99131 bytes）","note":"越权测试"}`
  - 预期：HTTP 400 — success=false，message 含「只有对应职责组员可交付」
  - 实际：HTTP 400 — {"success":false,"message":"该卡属于「美术」职责，只有对应职责组员可交付"}
- **#46 交付通道格式校验（美术卡拒收 zip）** ✅ 通过
  - 请求：`POST /api/tasks/4/deliver` · 身份：赵敏（美术） · 请求体/表单：`{"multipart":true,"file":"格式不对.zip（576 bytes）","note":"格式测试"}`
  - 预期：HTTP 400 — success=false，message 含「文件格式不允许，仅支持：png,jpg」
  - 实际：HTTP 400 — {"success":false,"message":"文件格式不允许，仅支持：png,jpg"}
- **#47 策划交付 docx：游戏策划案** ✅ 通过
  - 请求：`POST /api/tasks/1/deliver` · 身份：周柏至（策划） · 请求体/表单：`{"multipart":true,"file":"策划案-影子农场.docx（37123 bytes）","note":"v1.0 完整策划案"}`
  - 预期：HTTP 200 — success=true，fileType=docx
  - 实际：HTTP 200 — {"success":true,"data":{"id":2,"taskCardId":1,"memberId":1,"fileName":"策划案-影子农场.docx","fileType":"docx","filePath":"/uploads/6cdda45bf73b4c309d935b83be22ebe6.docx","fileSize":37123,"note":"v1.0 完整策划案","createdAt":"2026-12-26T19:20:09.9939843"}}
- **#48 音乐交付 zip：BGM 与音效包** ✅ 通过
  - 请求：`POST /api/tasks/3/deliver` · 身份：王芳（音乐） · 请求体/表单：`{"multipart":true,"file":"bgm-pack.zip（576 bytes）","note":"白天/夜晚主题曲 + 音效"}`
  - 预期：HTTP 200 — success=true，fileType=zip
  - 实际：HTTP 200 — {"success":true,"data":{"id":3,"taskCardId":3,"memberId":3,"fileName":"bgm-pack.zip","fileType":"zip","filePath":"/uploads/f45d0979eb9246278206cb0be418ef5c.zip","fileSize":576,"note":"白天/夜晚主题曲 + 音效","createdAt":"2026-12-26T19:20:10.0439495"}}
- **#49 美术交付 png：主视觉概念图** ✅ 通过
  - 请求：`POST /api/tasks/4/deliver` · 身份：赵敏（美术） · 请求体/表单：`{"multipart":true,"file":"主视觉-影子农场.png（99131 bytes）","note":"主视觉海报"}`
  - 预期：HTTP 200 — success=true，fileType=png
  - 实际：HTTP 200 — {"success":true,"data":{"id":4,"taskCardId":4,"memberId":4,"fileName":"主视觉-影子农场.png","fileType":"png","filePath":"/uploads/0305e2dd8883482baf4927db31d27a07.png","fileSize":99131,"note":"主视觉海报","createdAt":"2026-12-26T19:20:10.0920847"}}
- **#50 美术交付 jpg：主视觉旧版** ✅ 通过
  - 请求：`POST /api/tasks/4/deliver` · 身份：赵敏（美术） · 请求体/表单：`{"multipart":true,"file":"主视觉-影子农场-旧版.jpg（62688 bytes）","note":"旧版草图"}`
  - 预期：HTTP 200 — success=true，fileType=jpg
  - 实际：HTTP 200 — {"success":true,"data":{"id":5,"taskCardId":4,"memberId":4,"fileName":"主视觉-影子农场-旧版.jpg","fileType":"jpg","filePath":"/uploads/4d6a8e5a147742128f1e4ffb38162ba1.jpg","fileSize":62688,"note":"旧版草图","createdAt":"2026-12-26T19:20:10.1346097"}}
- **#51 美术交付 png：场景背景-夜森林** ✅ 通过
  - 请求：`POST /api/tasks/5/deliver` · 身份：赵敏（美术） · 请求体/表单：`{"multipart":true,"file":"场景背景-夜森林.png（99131 bytes）","note":"第2章场景"}`
  - 预期：HTTP 200 — success=true，fileType=png
  - 实际：HTTP 200 — {"success":true,"data":{"id":6,"taskCardId":5,"memberId":4,"fileName":"场景背景-夜森林.png","fileType":"png","filePath":"/uploads/a11249e652f5447c9d9dc557d57f9cde.png","fileSize":99131,"note":"第2章场景","createdAt":"2026-12-26T19:20:10.1786724"}}

### POST /api/team/create

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#createTeam

- **#1 组长创建小组（带密码）** ✅ 通过
  - 请求：`POST /api/team/create` · 身份：周柏至（创建组长） · 请求体/表单：`{"name":"第9组-影子农场","password":"jam2026","description":"48h GameJam · 主题「影子」","leaderName":"周柏至","role":"策划","note":"组长 / 玩法策划","skills":"策划,整合"}`
  - 预期：HTTP 200 — success=true，返回 team.id 与组长 token，leader=true
  - 实际：HTTP 200 — {"success":true,"data":{"team":{"id":1,"name":"第9组-影子农场","phase":"brainstorm","mainIdeaId":null,"description":"48h GameJam · 主题「影子」","deadlineAt":null,"createdAt":"2026-12-26T19:20:08.1950758"},"member":{"id":1,"teamId":1,"nickname":"周柏至","role":"策划","note":"组长 / 玩法策划","anonCode":"A01","token":"<周柏至-token>","leader":true,"skills":"策划,整合","blockedUntil":null,"createdAt":"2026-12-26T19:20:08.3307543"}}}

### POST /api/team/join

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#joinTeam

- **#2 错误密码加入被拒** ✅ 通过
  - 请求：`POST /api/team/join` · 身份：访客（未入组） · 请求体/表单：`{"name":"第9组-影子农场","password":"wrong-password","nickname":"路人甲","role":"程序"}`
  - 预期：HTTP 400 — success=false，message 含「小组密码不正确」
  - 实际：HTTP 400 — {"success":false,"message":"小组密码不正确"}
- **#3 组员加入并挑选职责：李明（程序，技能 程序）** ✅ 通过
  - 请求：`POST /api/team/join` · 身份：组员 李明 · 请求体/表单：`{"name":"第9组-影子农场","password":"jam2026","nickname":"李明","role":"程序","note":"Unity / Java 程序","skills":"程序"}`
  - 预期：HTTP 200 — success=true，member.role 与 skills 正确，返回 token
  - 实际：HTTP 200 — {"success":true,"data":{"team":{"id":1,"name":"第9组-影子农场","phase":"brainstorm","mainIdeaId":null,"description":"48h GameJam · 主题「影子」","deadlineAt":null,"createdAt":"2026-12-26T19:20:08.195076"},"member":{"id":2,"teamId":1,"nickname":"李明","role":"程序","note":"Unity / Java 程序","anonCode":"A02","token":"<李明-token>","leader":false,"skills":"程序","blockedUntil":null,"createdAt":"2026-12-26T19:20:08.52951"}}}
- **#4 组员加入并挑选职责：王芳（音乐，技能 音乐）** ✅ 通过
  - 请求：`POST /api/team/join` · 身份：组员 王芳 · 请求体/表单：`{"name":"第9组-影子农场","password":"jam2026","nickname":"王芳","role":"音乐","note":"作曲 / 音效","skills":"音乐"}`
  - 预期：HTTP 200 — success=true，member.role 与 skills 正确，返回 token
  - 实际：HTTP 200 — {"success":true,"data":{"team":{"id":1,"name":"第9组-影子农场","phase":"brainstorm","mainIdeaId":null,"description":"48h GameJam · 主题「影子」","deadlineAt":null,"createdAt":"2026-12-26T19:20:08.195076"},"member":{"id":3,"teamId":1,"nickname":"王芳","role":"音乐","note":"作曲 / 音效","anonCode":"A03","token":"<王芳-token>","leader":false,"skills":"音乐","blockedUntil":null,"createdAt":"2026-12-26T19:20:08.5960233"}}}
- **#5 组员加入并挑选职责：赵敏（美术，技能 美术,素材）** ✅ 通过
  - 请求：`POST /api/team/join` · 身份：组员 赵敏 · 请求体/表单：`{"name":"第9组-影子农场","password":"jam2026","nickname":"赵敏","role":"美术","note":"原画 / 素材绘制（唯一会做素材）","skills":"美术,素材"}`
  - 预期：HTTP 200 — success=true，member.role 与 skills 正确，返回 token
  - 实际：HTTP 200 — {"success":true,"data":{"team":{"id":1,"name":"第9组-影子农场","phase":"brainstorm","mainIdeaId":null,"description":"48h GameJam · 主题「影子」","deadlineAt":null,"createdAt":"2026-12-26T19:20:08.195076"},"member":{"id":4,"teamId":1,"nickname":"赵敏","role":"美术","note":"原画 / 素材绘制（唯一会做素材）","anonCode":"A04","token":"<赵敏-token>","leader":false,"skills":"美术,素材","blockedUntil":null,"createdAt":"2026-12-26T19:20:08.6443144"}}}
- **#6 组员加入并挑选职责：陈晨（策划，技能 策划,文案）** ✅ 通过
  - 请求：`POST /api/team/join` · 身份：组员 陈晨 · 请求体/表单：`{"name":"第9组-影子农场","password":"jam2026","nickname":"陈晨","role":"策划","note":"关卡 / 文案","skills":"策划,文案"}`
  - 预期：HTTP 200 — success=true，member.role 与 skills 正确，返回 token
  - 实际：HTTP 200 — {"success":true,"data":{"team":{"id":1,"name":"第9组-影子农场","phase":"brainstorm","mainIdeaId":null,"description":"48h GameJam · 主题「影子」","deadlineAt":null,"createdAt":"2026-12-26T19:20:08.195076"},"member":{"id":5,"teamId":1,"nickname":"陈晨","role":"策划","note":"关卡 / 文案","anonCode":"A05","token":"<陈晨-token>","leader":false,"skills":"策划,文案","blockedUntil":null,"createdAt":"2026-12-26T19:20:08.6921794"}}}

### POST /api/team/phase

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#setPhase

- **#28 非组长切换阶段被拒** ✅ 通过
  - 请求：`POST /api/team/phase` · 身份：李明（程序） · 请求体/表单：`{"phase":"voting"}`
  - 预期：HTTP 400 — success=false，message 含「只有组长能切换阶段」
  - 实际：HTTP 400 — {"success":false,"message":"只有组长能切换阶段"}
- **#29 组长切换到投票阶段（voting）** ✅ 通过
  - 请求：`POST /api/team/phase` · 身份：周柏至（组长） · 请求体/表单：`{"phase":"voting"}`
  - 预期：HTTP 200 — success=true，team.phase=voting
  - 实际：HTTP 200 — {"success":true,"data":{"id":1,"name":"第9组-影子农场","phase":"voting","mainIdeaId":null,"description":"48h GameJam · 主题「影子」","deadlineAt":null,"createdAt":"2026-12-26T19:20:08.195076"}}

### POST /api/vote/settle

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#settleVote

- **#36 非组长结算被拒** ✅ 通过
  - 请求：`POST /api/vote/settle` · 身份：李明（程序） · 请求体/表单：`{}`
  - 预期：HTTP 400 — success=false，message 含「只有组长能结束投票并结算」
  - 实际：HTTP 400 — {"success":false,"message":"只有组长能结束投票并结算"}
- **#37 组长结束投票并结算：影子农场 4 票成为主创意** ✅ 通过
  - 请求：`POST /api/vote/settle` · 身份：周柏至（组长） · 请求体/表单：`{}`
  - 预期：HTTP 200 — success=true，mainIdea.id=影子农场卡，team.phase=delivery
  - 实际：HTTP 200 — {"success":true,"data":{"team":{"id":1,"name":"第9组-影子农场","phase":"delivery","mainIdeaId":1,"description":"48h GameJam · 主题「影子」","deadlineAt":null,"createdAt":"2026-12-26T19:20:08.195076"},"mainIdea":{"id":1,"teamId":1,"authorAnonCode":"A01","summary":"影子农场：种植物长出影子，剪影变道具（已修订）","detail":"白天种植物，夜晚剪影；影子成长改为 S 曲线；5 章 30 关。","refImage":"","votes":4,"createdAt":"2026-12-26T19:20:08.795695","updatedAt":"2026-12-26T19:20:08.95154"}}}

### PUT /api/ideas/{id}

- 代码位置：`backend/src/main/java/com/example/gamejam/controller/GameJamController.java` · GameJamController#updateIdea

- **#13 制作者修改自己的创意卡** ✅ 通过
  - 请求：`PUT /api/ideas/1` · 身份：周柏至（制作者） · 请求体/表单：`{"summary":"影子农场：种植物长出影子，剪影变道具（已修订）","detail":"白天种植物，夜晚剪影；影子成长改为 S 曲线；5 章 30 关。"}`
  - 预期：HTTP 200 — success=true，summary 已更新
  - 实际：HTTP 200 — {"success":true,"data":{"id":1,"teamId":1,"authorAnonCode":"A01","summary":"影子农场：种植物长出影子，剪影变道具（已修订）","detail":"白天种植物，夜晚剪影；影子成长改为 S 曲线；5 章 30 关。","refImage":"","votes":0,"createdAt":"2026-12-26T19:20:08.795695","updatedAt":"2026-12-26T19:20:08.9515397"}}
- **#14 非制作者修改他人创意卡被拒** ✅ 通过
  - 请求：`PUT /api/ideas/1` · 身份：李明（非制作者） · 请求体/表单：`{"summary":"被篡改"}`
  - 预期：HTTP 400 — success=false，message 含「只有该创意卡的制作者…能修改」
  - 实际：HTTP 400 — {"success":false,"message":"只有该创意卡的制作者（匿名身份）能修改卡片"}

## 三、辅助验证（非 Java 业务接口）

- **#79 已交付文件可下载回读（/uploads 静态映射）** ✅：`GET /uploads/a11249e652f5447c9d9dc557d57f9cde.png` → HTTP 200
