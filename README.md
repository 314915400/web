# GameJam 交付系统

> JavaWeb · 期末项目 · 第9组 周柏至 24068240306
> 解决临时组队打 GameJam 时「开场浪费一小时」的痛点：用系统引导团队**快速分享创意 → 匿名投票定方向 → 按职责交付文件 → 自动聚合出项目主页面**。

## 一、用户使用流程

1. **建组 / 加入**：组长创建小组（可设加入密码），填写组名、简介；组员输入组名+密码加入，挑选职责（策划/程序/音乐/美术）并写备注。
2. **头脑风暴**：每人可制作**匿名创意卡**（简介 / 详细介绍 / 参考图）。所有卡片不记名展示；任何人可对卡片**发表意见**，制作者会收到**通知**，可**回复**意见、**修改**自己的卡片（非制作者不能改）。 浏览采用 **Tinder 式滑动卡片**：**左滑不喜欢 / 右滑喜欢 / 点卡片中间看评论**（♡ 按钮等价操作），也可以切换列表模式；喜欢数存在 `gj_reaction`（独立于正式投票）。
3. **投票**：所有人都可对卡片投票（一人一票），组长结束投票并**结算**，票数最高的卡片成为**主创意**。
4. **交付文件**：按职责发布**要求卡片**（策划卡/程序卡/音乐卡/美术卡，带参数与交付通道），对应职责组员在**待办列表**看到自己的卡并交付文件（zip / png / jpg / docx / xlsx）；组员可前往**职责展厅**查看其他组员交付的所有文件。
5. **主页面**：策划职责的 docx 可**选择一篇**放在主页面；美术职责交付的**所有 png 自动**成为主页面背景图（自动轮播），并汇总主创意与小组信息。
6. **统计**：各职责要求卡完成情况柱状图 + 创意票数排行（ECharts），Canvas 做氛围装饰。

## 二、五维评分自评对照

| 维度 | 项目对应点 |
|---|---|
| 实用性（25%） | 直击 GameJam 临时组队开场低效的痛点：创意匿名分享降低心理门槛、通知/回复闭环、一人一票快速决策、按职责待办 + 统一交付通道避免文件散落群里 |
| 创新性（15%） | **匿名创意卡** + 匿名编号机制（卡片不记名但制作者能收通知/回复/修改）；按职责分类的交付通道与待办；主页面自动聚合（策划 docx 精选 + 美术 png 自动背景） |
| 完整度（25%） | 建组→加入→头脑风暴→投票→结算→要求卡→交付→展厅→主页面→统计，**全链路真实可走通**；SpringBoot + MySQL 真实存取，无硬编码假数据 |
| 难度（15%） | 匿名身份校验（token + anonCode 分离）、JPA 多实体建模（9 张表）、文件上传与格式白名单校验、跨职责权限控制、投票唯一约束与结算、Spring 静态资源映射 |
| 团队合作与项目管理（20%） | Git 仓库分阶段提交；接口契约文档；端到端验证（57 项断言）+ 前端 UI 冒烟（23 项）；5 角色完整演示数据 |

## 三、技术栈（用到本学期全部工具）

| 层 | 技术 |
|---|---|
| 结构/样式 | HTML5、CSS3（紫黄 2:1 主题）、Bootstrap 5 响应式 |
| 脚本 | 原生 JS（fetch、hash 路由、FormData 上传） |
| 图表/动画 | ECharts 5（统计页双图）、Canvas 2D（能量粒子装饰） |
| 后端 | SpringBoot 3.3.4（Web + Validation） |
| 持久层 | Spring Data JPA + Hibernate（ddl-auto 自动建表 + @CreatedDate 审计） |
| 数据库 | MySQL 8.4（gamejam_db，9 张表） |
| 文件存储 | 本地 uploads/ + `/uploads/**` 静态映射 |
| 版本管理 | Git |

## 四、目录结构

```
web/
├── backend/                     # SpringBoot 后端
│   ├── pom.xml
│   ├── src/main/java/com/example/gamejam/
│   │   ├── GameJamApplication.java
│   │   ├── config/  (CorsConfig, UploadConfig)
│   │   ├── entity/  (Team, Member, Idea, IdeaComment, Notification, Vote, TaskCard, Delivery, Featured)
│   │   ├── repository/ (9 个 JpaRepository)
│   │   ├── service/ GameJamService.java   # 核心业务（匿名校验/通知/投票/交付/聚合）
│   │   └── controller/ GameJamController.java  # REST 接口
│   ├── src/main/resources/
│   │   ├── application*.properties
│   │   └── static/  (index.html, css/theme.css, js/app.js, assets/echarts.min.js)
│   └── uploads/                 # 运行期上传的交付文件（演示数据已就位）
├── database/schema.sql          # 建库建表脚本（JPA 也会自动建）
├── docs/
│   ├── 接口契约.md               # 接口清单与出入参
│   ├── 数据库设计.md             # 9 张表、数据流、接入验证方法
│   └── shots/                   # 12 张运行截图（含滑动卡桌面/手机/评论）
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
```

**演示数据**（已写入 gamejam_db，可直接登录体验）：
- 组长：周柏至（策划），小组「第9组-影子农场」，加入密码 `jam2026`
- 组员：李明（程序）/ 王芳（音乐）/ 赵敏（美术）/ 陈晨（策划）
- 流程已推进到交付阶段：4 张创意卡、影子农场 3 票为主创意、6 张要求卡、8 个交付文件、主页面已选策划案 + 3 张美术背景

## 七、身份与验证说明

- 加入小组后服务端下发 token（前端 localStorage 保存，请求头 `X-Token` 传递）；**同组昵称唯一**，再次用同名+组密码加入 = 登回原身份（退出后恢复）
- 匿名性：创意卡只存 `authorAnonCode`（A01、A02…），接口不返回作者身份；`mine` 标记只对本人为 true；修改卡片时服务端校验「当前 token 对应组员的 anonCode == 卡片 anonCode」
- 权限：只有组长能切阶段/结算；只有对应职责组员能交付该职责的要求卡；交付格式按要求卡 allowedTypes 白名单校验；一人一卡一票（数据库唯一约束）
- 滑动表态：`POST /api/ideas/{id}/react`（LIKE/PASS），每人对每卡一条（UK member_id+idea_id），可重滑覆盖；仅用于「喜欢数/个人表态」，不改变正式投票逻辑
- 端到端验证：后端全流程 57 项断言通过；前端 8 视图 UI 冒烟 23 项通过，无 JS 报错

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
