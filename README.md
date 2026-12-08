# 期末考核项目 · Web 端

> HTML5 移动应用开发 · 期末考核 · 第9组 周柏至 24068240306
> 本仓库为期末项目底子，技术栈覆盖本学期全部工具。

## 一、项目定位（待定，先按成绩管理系统搭底子）

整个学期的需求文档、原型图、Vue 组件化、SpringBoot+MySQL、Canvas、动画小游戏都围绕**成绩管理系统**展开，期末考核"用到之前所有工具"，因此默认按**成绩管理系统 Web 端全栈项目**搭建底子。项目主题确定后可直接在此骨架上改。

## 二、本学期工具链（期末要用到的）

| 层 | 工具 | 本学期出处 |
|---|---|---|
| 结构 | HTML5 语义化、Bootstrap5 | 第1、7周 |
| 样式 | CSS、Flex/Grid、响应式 | 第1、6周 |
| 脚本 | 原生 JS（fetch / 事件 / 校验） | 第5、7周 |
| 框架 | Vue3 + ElementPlus | 第4、6周 |
| 绘图/动画 | Canvas 2D、requestAnimationFrame | 第11、12周 |
| 后端 | SpringBoot 3 + Spring MVC | 第9-10周 |
| 持久层 | Spring Data JPA + Hibernate | 第9-10周 |
| 数据库 | MySQL 8.4 | 第9-10周 |
| 版本管理 | Git + GitHub | 本仓库 |
| 测试/验证 | Playwright（本机 Chrome） | 各周实验 |

## 三、目录结构（规划）

```
web/
├── .gitignore            # 忽略构建产物/依赖/密码/IDE
├── README.md             # 本文件
├── backend/              # SpringBoot 后端
├── frontend/             # 前端页面（HTML/CSS/JS/Vue/Canvas）
├── database/             # 建库脚本、初始化 SQL
│   └── schema.sql
└── docs/                 # 设计文档、报告
```

## 四、数据库

- 数据库名：`final_exam`（待定，可改）
- 连接：MySQL 8.4，root / 本地
- **密码不写入仓库**：放 `application-local.properties`（已被 .gitignore 忽略），提交时用 `application-local.properties.example` 模板

## 五、快速开始（底子搭好后填）

```bash
# 后端
cd backend && mvn package && java -jar target/*.jar

# 前端
双击 frontend/index.html 或起静态服务器

# 提交
git add . && git commit -m "xx" && git push
```

## 六、状态

- [x] Git 仓库初始化
- [x] .gitignore 忽略规则
- [x] 数据库建立（final_exam，student 表）
- [x] 后端骨架（SpringBoot + JPA + 完整 CRUD + MySQL 真实连通）
- [x] 前端骨架（Bootstrap5 + fetch + Canvas 预留）
- [ ] 项目主题确定（当前按成绩管理系统搭底子）
- [ ] 业务功能填充（登录/权限、图表、动画等）
