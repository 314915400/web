# GameJam 交付系统

> JavaWeb · 期末项目 · 第9组 周柏至 24068240306
> 解决临时组队打 GameJam 时「开场浪费一小时」的痛点：用系统引导团队**快速分享创意 → 匿名投票定方向 → 按职责交付文件 → 限时排期与延期重排 → 自动聚合出项目主页面**。
> 第 06 次快照整改：**逐条验收证据 96/96 通过、31/31 Java 业务接口有据可查**；新增 **任务依赖 + 限时重排** 功能（详见第九节）。

## 一、用户使用流程

1. **建组 / 加入**：组长创建小组（可设加入密码），填写组名、简介；组员输入组名+密码加入，挑选职责（策划/程序/音乐/美术）并写备注。
2. **头脑风暴**：每人可制作**匿名创意卡**（简介 / 详细介绍 / 参考图）。所有卡片不记名展示；任何人可对卡片**发表意见**，制作者会收到**通知**，可**回复**意见、**修改**自己的卡片（非制作者不能改）。 浏览采用 **Tinder 式滑动卡片**：**左滑不喜欢 / 右滑喜欢 / 点卡片中间看评论**（♡ 按钮等价操作），也可以切换列表模式；喜欢数存在 `gj_reaction`（独立于正式投票）。
3. **投票**：所有人都可对卡片投票（一人一票），组长结束投票并**结算**，票数最高的卡片成为**主创意**。
4. **交付文件与验收**：按职责发布**要求卡片**（策划卡/程序卡/音乐卡/美术卡，带参数与交付通道），对应职责组员在**待办列表**看到自己的卡并交付文件（zip / png / jpg / docx / xlsx）；组员可前往**职责展厅**查看其他组员交付的所有文件。交付物默认「待验收」，**组长或要求卡创建者**可「通过 / 打回（必填原因）」；打回→通知交付人→任务回到待办，可重新交付（如 v2）；统计增加「验收通过」。
5. **主页面**：策划职责的 docx 可**选择一篇**放在主页面；美术职责交付的**所有 png 自动**成为主页面背景图（自动轮播），并汇总主创意与小组信息。
6. **统计**：各职责要求卡完成情况柱状图 + 创意票数排行（ECharts），Canvas 做氛围装饰。
7. **限时排期与重排**：给要求卡指定负责人 / 预计工时 / 可压缩工时 / 可选 / 前置依赖 → 进入排期；设置截止时间。某成员延期（暂不可用）导致排不下时，系统**定位关键链、说明超时原因**，给出三种备选方案（**换人 / 先做可并行工作 / 缩减范围**）；**组长确认（人工选择）后应用**并留痕。
8. **排期并发保护**：排期带 `scheduleVersion` 乐观锁；组长确认应用必须带 `expectedVersion`——别人刚改过截止/成员可用性/先应用了方案时返回 **HTTP 409 冲突**（不静默覆盖），刷新后可重新排期。
9. **项目档案导出**：工作台「⬇ 导出项目档案」→ `GET /api/export` 下载全量 JSON 快照（team / members / ideas / tasks / gallery / mainPage / schedule / scheduleDecisions / stats）。

## 二、五维评分自评对照（第06次快照整改后）

| 维度（权重） | 项目对应点与可核证据 |
|---|---|
| 实用性（25%） | 直击 GameJam 临时组队「开场浪费一小时、截止前关键任务延期」的痛点：匿名创意卡降低发言门槛、评论/回复/通知闭环、一人一票定主创意、按职责待办+统一交付通道，新增**限时排期**把「离截止只剩两小时，关键任务延期怎么办」变成可执行的换人/并行/缩减方案。证据：`docs/acceptance/` 全链路真实走通（96 条用例） |
| 创新性（15%） | ① **匿名创意卡 + 匿名编号**：不记名但制作者能收通知/回复/改卡；② **Tinder 式滑动表态**（左滑不喜欢/右滑喜欢）与正式投票分离；③ **任务依赖 + 限时重排**：依赖/同人互斥/不可用时段/截止四重约束、关键链定位、三方案对比与组长确认留痕（对比常见看板/甘特工具只做静态排期，本组实现「延期后自动重排 + 人工确认」） |
| 完整度（25%） | 建组→加入→头脑风暴→投票→结算→要求卡→交付→**验收(通过/打回/返工重交)**→展厅→主页面→统计→**排期/延期重排**→**版本锁冲突保护**→**项目档案导出** 全链路真实可走通，MySQL 真实存取；**31/31 个 Java 业务接口逐条有请求/预期/实际/结论**（`docs/acceptance/api-evidence.json`），可一键复跑 |
| 难度（15%） | ① 排期调度：关键路径优先列表调度（DAG 拓扑 + 同人互斥 + 不可用时段），关键链回溯含「负责人资源前置」，三种方案生成与可应用校验；② 投票防重：服务端预检 + DB 唯一约束 UK(member_id, idea_id) + 并发兜底；③ 匿名身份校验、跨职责权限、文件白名单、JPA 12 表建模；④ **交付验收状态机**（PENDING→ACCEPTED/REJECTED→返工重交）+ **排期乐观锁**（expectedVersion，冲突 409 `SCHEDULE_VERSION_CONFLICT`） |
| 团队合作与项目管理（20%） | Git 分阶段提交（含整改+扩展提交）；接口契约文档；自动化逐条验收（`tools/acceptance.mjs`，96 条）+ UI 冒烟（滑动卡/排期页 14 项/验收与导出 13 项）+ 决策留痕表；需求→实现→验证可追溯 |

## 三、技术栈（用到本学期全部工具）

| 层 | 技术 |
|---|---|
| 结构/样式 | HTML5、CSS3（紫黄 2:1 主题）、Bootstrap 5 响应式 |
| 脚本 | 原生 JS（fetch、hash 路由、FormData 上传） |
| 图表/动画 | ECharts 5（统计页双图）、Canvas 2D（能量粒子装饰） |
| 后端 | SpringBoot 3.3.4（Web + Validation） |
| 持久层 | Spring Data JPA + Hibernate（ddl-auto 自动建表 + @CreatedDate 审计） |
| 数据库 | MySQL 8.4（gamejam_db，12 张表） |
| 文件存储 | 本地 uploads/ + `/uploads/**` 静态映射 |
| 排期算法 | 关键路径优先列表调度 + 关键链回溯（含资源前置）+ 三方案（换人/并行/缩减范围） |
| 验收 | Node 22 真实 HTTP 逐条验收脚本 `tools/acceptance.mjs`（自动生成 docs/acceptance 证据） |
| 版本管理 | Git |

## 四、目录结构

```
web/
├── backend/                       # SpringBoot 后端
│   ├── pom.xml
│   ├── src/main/java/com/example/gamejam/
│   │   ├── GameJamApplication.java
│   │   ├── config/  (CorsConfig, UploadConfig)
│   │   ├── entity/  (Team, Member, Idea, IdeaComment, Notification, Vote, TaskCard, Delivery, Featured,
│   │   │             IdeaReaction, TaskDependency, ScheduleDecision)
│   │   ├── repository/ (12 个 JpaRepository)
│   │   ├── service/ GameJamService.java     # 建组/匿名创意/投票/交付/精选/聚合
│   │   ├── service/ ScheduleService.java    # 限时排期：依赖/互斥/不可用/截止 + 关键链 + 三方案 + 应用
│   │   └── controller/ GameJamController.java · ScheduleController.java
│   ├── src/main/resources/
│   │   ├── application*.properties
│   │   └── static/  (index.html, css/theme.css, js/app.js, assets/echarts.min.js)
│   └── uploads/                   # 交付文件（示例 docx/zip/png/jpg）
├── tools/acceptance.mjs           # ★ 逐条验收证据生成器（Node 22，零依赖）
├── database/schema.sql            # 12 张表建库脚本（JPA 也会自动建）
├── docs/
│   ├── 接口契约.md                 # 全部接口出入参
│   ├── 数据库设计.md               # 12 张表、数据流、接入验证
│   ├── 技术难点_限时重排.md         # 排期算法、关键链、三方案、证据与复现
│   ├── 五维评分与举证.md           # 本次整改：评分点 → 代码/证据索引
│   ├── 新增功能_交付验收与并发锁.md  # 交付验收闭环 / 排期乐观锁 / 项目档案导出
│   ├── acceptance/                # ★ 逐条验收证据（api-evidence.json/.md + raw/ 96 条 + schedule-evidence.json）
│   └── shots/                     # 18 张运行截图（含排期页 3 张 + 验收/导出 3 张）
├── index.html / css/ / js/ / assets/   # 根目录副本（可 file:// 双击 + 与 static 同步）
└── .gitignore
```

## 五、快速进入主界面

> 📱 **手机端 H5（HTML 作业）**：`F://ai//项目//HTML//15周//24068240306+周柏至+手机端H5//index.html` → **双击即可**（离线演示 / 连本后端均可），同样是左滑右滑的卡片交互。

- **方式 A（直接双击）**：仓库根目录的 `index.html` 就是主界面（已连同 `css/`、`js/`、`assets/` 一起放到外面），**双击用浏览器打开即可**。`file://` 打开时接口自动指向 `http://localhost:8080`（需后端服务在跑）。
- **方式 B（后端托管）**：浏览器打开 `http://localhost:8080/index.html`。
- 首次进入显示「建组 / 加入」入口页：
  - 体验已有演示小组：右侧「组员加入 / 登回小组」→ 组名 `第9组-影子农场`、密码 `jam2026`、昵称填 `周柏至`（组长）或新昵称（新成员）、职责选一个 → 进入工作台；
  - 或左侧「组长创建小组」新建自己的组，从头走一遍完整流程。
- **退出后如何登回**：点右上角「退出」只清掉本地 token；回到入口页在「组员加入 / 登回小组」填 **组名 + 密码 + 你之前用过的昵称** 就能**恢复原身份**（同 token、匿名编号、卡片/意见/交付记录都在）；填新昵称才会创建新成员。
- 根目录 `index.html` 与 `backend/src/main/resources/static/index.html` 内容一致（后者打进 jar 供 8080 托管）。

## 六、运行

```bash
# 1. 启动 MySQL（库 gamejam_db 会自动创建 / 用 schema.sql）
mysql -uroot -p < database/schema.sql   # 可选

# 2. 确认数据库密码（backend/src/main/resources/application-local.properties）
#    spring.datasource.password=你的密码

# 3. 打包启动（路径含中文，用 java -jar）
cd backend && mvn clean package -DskipTests
java -jar target/gamejam-1.0.0.jar

# 4. 浏览器打开
http://localhost:8080/index.html

# 5. 逐条验收（另开终端；会往 docs/acceptance/ 写证据，需空库：先重建 gamejam_db）
node tools/acceptance.mjs
#   → 96/96 条用例通过；31/31 Java 业务接口全部有「请求/预期/实际/结论」证据
```

**演示数据**（跑一遍 `node tools/acceptance.mjs` 后即写入 gamejam_db，可直接登录体验）：
- 组长：周柏至（策划，技能 策划,整合），小组「第9组-影子农场」，加入密码 `jam2026`
- 组员：李明（程序）/ 王芳（音乐，音乐）/ 赵敏（美术，美术,素材）/ 陈晨（策划，策划,文案）
- 流程数据：4 张创意卡、影子农场 4 票为主创意、5 张交付要求卡 + **7 个交付文件**（含被打回后返工的 v2：4 通过 / 1 打回 / 2 待验收）、主页面已选策划案 + 2 张美术 png 背景
- 排期数据：6 个排期任务（含「整合打包」依赖「素材绘制」「程序 Demo」）；截止 +120 分；模拟赵敏延期 40 分 → 超时 30 分 → 三方案 → 组长确认缩减范围 → 115 分可按时（决策已留痕）

## 七、身份与验证说明

- 加入小组后服务端下发 token（前端 localStorage 保存，请求头 `X-Token` 传递）；**同组昵称唯一**，再次用同名+组密码加入 = 登回原身份（退出后恢复）
- 匿名性：创意卡只存 `authorAnonCode`（A01、A02…），接口不返回作者身份；`mine` 标记只对本人为 true；修改卡片时服务端校验「当前 token 对应组员的 anonCode == 卡片 anonCode」
- 权限：只有组长能切阶段/结算；只有对应职责组员能交付该职责的要求卡；交付格式按要求卡 allowedTypes 白名单校验；一人一卡一票（数据库唯一约束）
- 滑动表态：`POST /api/ideas/{id}/react`（LIKE/PASS），每人对每卡一条（UK member_id+idea_id），可重滑覆盖；仅用于「喜欢数/个人表态」，不改变正式投票逻辑
- 排期权限：设置截止/成员不可用/确认应用方案仅组长；应用不可行方案被拒；依赖环/不存在依赖被拒；**并发保护**：确认应用必须带 `expectedVersion`，过期 → HTTP 409
- 交付验收：仅组长/要求卡创建者可验收，且不能验收自己的交付物；打回必填原因；打回→任务回 TODO 可重交→再验收
- 端到端验证：**`tools/acceptance.mjs` 96/96 条用例通过、31/31 Java 业务接口有逐条证据**（`docs/acceptance/`）；前端 9 视图 UI 冒烟 + 排期页 14 项 + 验收/导出/版本应用 13 项交互（`docs/shots/11~16`），无 JS 报错

## 八、运行截图

见 `docs/shots/`：
- `00_入口页.png` 建组/加入
- `01_工作台.png` 成员与阶段
- `02_头脑风暴.png` 匿名创意卡
- `03_投票.png` 投票与结算
- `04_待办交付.png` 要求卡与待办
- `05_职责展厅.png` 跨职责查看交付物
- `06_主页面.png` 主创意 + 策划 docx + 美术背景
- `07_统计.png` ECharts + Canvas
- `08_通知.png` 通知中心
- `09_滑动卡片_桌面.png` 头脑风暴 · Tinder 式滑动卡（桌面）
- `09_滑动卡片_评论.png` 滑动卡 · 点中间看评论弹窗
- `10_滑动卡片_手机宽度.png` 滑动卡 · 390px 手机宽度自适应
- `11_限时排期.png` 排期页：状态/成员技能可用性/约束检查/时间线/决策留痕
- `12_排期重排方案.png` 截止收紧后的三方案对比（换人/并行/缩减范围）
- `13_排期应用后.png` 组长确认应用缩减范围后：排期恢复可按时 + 新增决策留痕
- `14_交付验收.png` 展厅：待验收/已通过/已打回 徽标 + 组长「通过 / 打回」按钮
- `15_统计_验收通过.png` 统计图新增「验收通过」柱（紫/黄/绿）
- `16_排期_带版本应用.png` 截止收紧→重排→带 expectedVersion 确认应用

## 九、第 06 次快照整改（0/22 → 31/31）

快照点评的问题：
- `stat: "0 / 22"`（已匹配通过证据的 Java 业务接口）：仓库只有「57 项断言 / 23 项前端检查」的汇总数字，**缺少逐条请求、预期与实际结果**，无法核对。
- 建议顺序：**先补验收 → 再做调度**；题面「离截止只剩两小时，关键任务延期怎么办？」。

整改结果：

| 项 | 整改前 | 整改后 | 证据 |
|---|---|---|---|
| 接口验收证据 | 0 / 22 有据可查 | **31 / 31 Java 业务接口有逐条证据**（96 条用例，94 通过；含负向） | `docs/acceptance/api-evidence.json`、`api-evidence.md`、`raw/` 96 文件 |
| 可复跑 | 5 个校验脚本一次性 | `node tools/acceptance.mjs` 从空库一键真跑全链路并写证据 | `tools/acceptance.mjs` |
| 限时重排 | 无 | 任务依赖 + 截止 + 成员暂不可用 + 三方案（换人/并行/缩减范围）+ 组长确认留痕 | `ScheduleService.java`、`docs/技术难点_限时重排.md` |
| 投票防重 | 服务端预检 | 预检 + DB 唯一约束 UK(member_id, idea_id) + 并发 DuplicateKey 转 400 | 验收用例 #26（再投被拒） |
| 数据库 | 10 张表 | 12 张表（+ gj_task_dep、gj_schedule_decision；任务/成员/小组扩展字段） | `database/schema.sql` |
| **交付验收闭环** | 无（交付即结束） | PENDING→通过/打回（原因必填）→通知→返工重交→再验收；统计 accepted | `docs/新增功能_交付验收与并发锁.md`；用例 #54–#69 |
| **排期乐观锁** | 无（可能被并发覆盖） | `scheduleVersion` + `expectedVersion`；过期确认 → **HTTP 409** `SCHEDULE_VERSION_CONFLICT` | 用例 #87/#89；`ScheduleConflictException` |
| **项目档案导出** | 无 | `GET /api/export` 全量快照；工作台一键下载 `GameJam-项目档案.json` | 用例 #92；UI 导出验证 |

限时重排实测（`docs/acceptance/schedule-evidence.json`）：
1. 基准：6 任务，预计 **110 分钟** ≤ 截止 120 → 可按时（约束检查 4 项全 true）
2. 赵敏（美术，唯一会做「素材」）**暂不可用 40 分钟** → 素材 40~100 → 整合打包 100~130 → 演示视频 130~150 → 预计 **150 分钟，超 30 分钟**
   - 原因链：`赵敏暂不可用 → 素材绘制 40~100 → 整合打包 waits 素材/程序 100~130 → 周柏至 做完上一件再做演示视频 130~150`，关键链 `素材绘制 → 整合打包 → 演示视频（可选）`
   - 约束检查：依赖满足 ✓、同人无重叠 ✓、不可用时段尊重 ✓、截止不达标 ✗
3. 三方案对比（自动建议，不改数据）：
   - A 换人 ✗：素材只有赵敏具备且暂不可用，无替代人 → 仍 150 分
   - B 先做可并行工作 ✗：程序/BGM/关卡 0 分即可并行，但关键链 `素材 → 整合` 不变 → 130 分，仍超 10 分
   - C 缩减范围 ✓：放弃可选「演示视频」+ 压缩「素材绘制」60→45 → **115 分** ≤ 120
4. 组长确认应用 C（`note`：人工选择说明）→ 写回任务（演示视频 DROPPED、素材 estimate=45）→ 重排后 115 分可按时 → 写入 `gj_schedule_decision`（before/after 完整排期 JSON）
5. 应用前可回读交付文件：`GET /api/gallery` 仍返回全部交付；应用不可行方案/非组长确认/非组长设截止均 400 被拒

> 复跑：空库后 `node tools/acceptance.mjs` → 终端显示 `96/96 通过 · 31/31 Java 业务接口`，并刷新 `docs/acceptance/`。

## 十、二轮优化（功能深化 + 并发一致性 + 可解释排期）

在「从 A 到 S」整改（94 条验收）之后，又按“功能更有价值、技术更能解释、证据更硬”的方向做了一轮增量：

| 优化项 | 做了什么 | 位置 / 证据 |
|---|---|---|
| **CPM 关键路径分析** | 在排期结果上补齐关键路径法：`earliestStartMin`（最早开始）、`latestStartMin`/`latestEndMin`（最晚开始/结束）、`slackMin`（浮动时间）、`critical`（是否关键任务），并处理“同负责人资源前置”与“成员暂不可用基线”；`cpm` 汇总 `criticalCount` / `totalSlackMin` / `bufferMin` | `ScheduleService#cpmES / cpmLF`；`GET /api/schedule`；验收用例「二轮优化：CPM 关键路径分析」；截图 `shots/18_排期_CPM浮动时间.png` |
| **项目健康度 + 风险预警** | `/api/stats` 扩展 `reviewDist`（待验收/已通过/已打回）、`memberContrib`（每人交付数/通过数/排期工时）、`health`（0—100 分：交付完成 30 + 验收通过 25 + 排期可行 25 + 团队均衡 10 + 决策完成 10）与 `risks`（按高/中/低给出可执行建议）；统计页新增健康度卡、风险列表、验收状态环形图、成员贡献柱+折线 | `GameJamService#stats`；`index.html#view-stats`、`js/app.js#renderHealth/renderRisks`；截图 `shots/17_健康度与风险预警.png` |
| **项目海报导出（Canvas 2D）** | 主页面新增「生成项目海报 PNG」：用 Canvas 2D 现画 1200×1600 项目回顾海报（主创意、5 项指标、成员与职责、交付物、日期），浏览器直接下载 PNG | `js/app.js#exportPoster`；截图 `shots/19_项目海报.png`、`20_主页面_海报按钮.png` |
| **并发一致性压测** | `tools/stress-test.mjs` 对真实运行服务发并发请求：① 同一成员并发投同一张卡 12 次 → 仅 1 次 200、11 次 400，票数只 +1；② 组长 8 个并发会话带同一 `expectedVersion` 确认应用 → 仅 1 次 200、7 次 409 `SCHEDULE_VERSION_CONFLICT`，决策只新增 1 条 | 压测中发现并修复两处真并发缺陷：`gj_vote` 缺 (member_id, idea_id) 唯一约束（已在 `Vote` 实体补 `@UniqueConstraint`，Hibernate 自动建索引 `uk_vote_member_idea`）；`apply` 的版本校验改为 `SELECT ... FOR UPDATE` 行锁 + 乐观锁双保险（`TeamRepository#findByIdForUpdate`）。证据：`docs/acceptance/concurrency-evidence.json` |
| **离线可用** | Bootstrap 5.3.3 从 CDN 改为本地 `assets/bootstrap.min.css` / `bootstrap.bundle.min.js`，断网也能正常演示与截图 | `index.html`、`assets/` |
| **验收扩容** | 验收脚本增加健康度/CPM 两条用例，共 **96/96 通过**（31/31 Java 业务接口全部有通过证据） | `tools/acceptance.mjs`、`docs/acceptance/` |

复跑命令：
```bash
# 1) 空库跑 96 条接口验收
node tools/acceptance.mjs
# 2) 在已跑过验收的库上做并发一致性压测（生成 concurrency-evidence.json）
node tools/stress-test.mjs
# 3) 生成健康度/CPM/海报截图（需后端 8080 运行）
node tools/ui-shots.mjs
```
