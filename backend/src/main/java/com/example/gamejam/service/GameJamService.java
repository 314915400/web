package com.example.gamejam.service;

import com.example.gamejam.entity.*;
import com.example.gamejam.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * GameJam 交付系统 · 核心业务服务
 * 流程：建组/加入 → 头脑风暴(匿名创意卡 + 意见/回复/通知/修改) → 投票结算主创意
 *       → 要求卡片(按职责) → 待办交付(文件) → 主页面精选(策划docx + 美术png背景)
 * 关键技术点：匿名编号 anonCode 让创意卡不记名，但同时保证只有制作者能修改/被通知。
 */
@Service
public class GameJamService {

    private final TeamRepository teamRepo;
    private final MemberRepository memberRepo;
    private final IdeaRepository ideaRepo;
    private final IdeaCommentRepository commentRepo;
    private final NotificationRepository notifRepo;
    private final VoteRepository voteRepo;
    private final TaskCardRepository taskRepo;
    private final DeliveryRepository deliveryRepo;
    private final FeaturedRepository featuredRepo;
    private final IdeaReactionRepository reactionRepo;   // 滑动表态（左滑PASS / 右滑LIKE）
    private final ScheduleService scheduleService;       // 限时排期：依赖校验 + 重排

    @Value("${gamejam.upload-dir:./uploads}")
    private String uploadDir;

    public GameJamService(TeamRepository teamRepo, MemberRepository memberRepo,
                          IdeaRepository ideaRepo, IdeaCommentRepository commentRepo,
                          NotificationRepository notifRepo, VoteRepository voteRepo,
                          TaskCardRepository taskRepo, DeliveryRepository deliveryRepo,
                          FeaturedRepository featuredRepo, IdeaReactionRepository reactionRepo,
                          ScheduleService scheduleService) {
        this.teamRepo = teamRepo; this.memberRepo = memberRepo; this.ideaRepo = ideaRepo;
        this.commentRepo = commentRepo; this.notifRepo = notifRepo; this.voteRepo = voteRepo;
        this.taskRepo = taskRepo; this.deliveryRepo = deliveryRepo; this.featuredRepo = featuredRepo;
        this.reactionRepo = reactionRepo; this.scheduleService = scheduleService;
    }

    // ============ 通用工具 ============
    public Member requireMember(String token) {
        if (token == null || token.isBlank()) throw new IllegalArgumentException("请先加入小组");
        Member m = memberRepo.findByToken(token);
        if (m == null) throw new IllegalArgumentException("登录令牌无效，请重新加入小组");
        return m;
    }
    private Team requireTeam(Long id) {
        return teamRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("小组不存在"));
    }
    private Idea requireIdea(Long id) {
        return ideaRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("创意卡不存在"));
    }
    private TaskCard requireTask(Long id) {
        return taskRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("要求卡不存在"));
    }
    private void notify(Long memberId, String type, String content, Long refId) {
        Notification n = new Notification();
        n.setMemberId(memberId); n.setType(type); n.setContent(content);
        n.setRefId(refId); n.setRead(false);
        notifRepo.save(n);
    }
    /** 生成匿名编号：A01、A02…（按小组已有组员数） */
    private String nextAnonCode(Long teamId) {
        return String.format("A%02d", memberRepo.countByTeamId(teamId) + 1);
    }
    private Map<String, Object> ok(Object data) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("success", true); m.put("data", data); return m;
    }

    // ============ 1. 小组与成员 ============
    @Transactional
    public Map<String, Object> createTeam(String name, String password, String description,
                                          String leaderName, String role, String note, String skills) {
        if (name == null || name.isBlank() || leaderName == null || leaderName.isBlank())
            throw new IllegalArgumentException("组名与组长昵称不能为空");
        if (teamRepo.findByName(name.trim()) != null)
            throw new IllegalArgumentException("组名已存在，请换一个");
        Team t = new Team();
        t.setName(name.trim());
        t.setPassword((password == null || password.isBlank()) ? null : password.trim());
        t.setDescription(description == null ? "" : description.trim());
        t.setPhase("brainstorm");
        teamRepo.save(t);

        Member leader = addMemberInternal(t, leaderName, role == null ? "组长" : role,
                                         note == null ? "" : note, true, skills);
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("team", t); data.put("member", leader);
        return ok(data);
    }

    private Member addMemberInternal(Team t, String nickname, String role, String note, boolean leader, String skills) {
        Member m = new Member();
        m.setTeamId(t.getId());
        m.setNickname(nickname.trim());
        m.setRole(role == null || role.isBlank() ? "未定" : role.trim());
        m.setNote(note == null ? "" : note.trim());
        m.setLeader(leader);
        m.setSkills(skills == null || skills.isBlank() ? m.getRole() : skills.trim());   // 技能标签（默认同职责）
        m.setAnonCode(nextAnonCode(t.getId()));
        m.setToken(UUID.randomUUID().toString().replace("-", ""));
        memberRepo.save(m);
        return m;
    }

    @Transactional
    public Map<String, Object> joinTeam(String name, String password, String nickname,
                                        String role, String note, String skills) {
        Team t = teamRepo.findByName(name == null ? "" : name.trim());
        if (t == null) throw new IllegalArgumentException("找不到该小组");
        if (t.getPassword() != null && !t.getPassword().equals(password == null ? "" : password.trim()))
            throw new IllegalArgumentException("小组密码不正确");
        if (nickname == null || nickname.isBlank()) throw new IllegalArgumentException("请填昵称");
        String nick = nickname.trim();

        // 同小组已存在同名成员 → 这是「登回」：退出后凭 组名+密码+昵称 恢复原身份，
        // 不新建成员；原来的 token / 匿名编号 / 创意卡 / 交付记录都还在。
        Member existing = memberRepo.findFirstByTeamIdAndNicknameOrderByIdAsc(t.getId(), nick).orElse(null);
        if (existing != null) {
            Map<String, Object> data = new LinkedHashMap<>();
            data.put("team", t); data.put("member", existing); data.put("rejoined", true);
            return ok(data);
        }

        Member m = addMemberInternal(t, nick, role, note, false, skills);
        // 通知组长有新组员加入
        memberRepo.findByTeamId(t.getId()).stream()
                 .filter(Member::getLeader).findFirst()
                 .ifPresent(l -> notify(l.getId(), "JOIN", nick + " 加入了小组（职责：" + m.getRole() + "）", m.getId()));
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("team", t); data.put("member", m);
        return ok(data);
    }

    public Map<String, Object> teamInfo(String token) {
        Member me = requireMember(token);
        Team t = requireTeam(me.getTeamId());
        List<Member> members = memberRepo.findByTeamId(t.getId());
        // 组员列表展示昵称与职责，但绝不暴露 anonCode 与 token
        List<Map<String, Object>> safe = members.stream().map(m -> {
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("id", m.getId()); x.put("nickname", m.getNickname());
            x.put("role", m.getRole()); x.put("note", m.getNote());
            x.put("leader", m.getLeader());
            x.put("skills", m.getSkills() == null ? m.getRole() : m.getSkills());
            return x;
        }).collect(Collectors.toList());
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("team", t); data.put("members", safe); data.put("me", me);
        return ok(data);
    }

    /** 组长切换流程阶段：brainstorm / voting / delivery */
    @Transactional
    public Map<String, Object> setPhase(String token, String phase) {
        Member me = requireMember(token);
        if (!Boolean.TRUE.equals(me.getLeader())) throw new IllegalArgumentException("只有组长能切换阶段");
        if (!Set.of("brainstorm", "voting", "delivery").contains(phase))
            throw new IllegalArgumentException("阶段取值无效");
        Team t = requireTeam(me.getTeamId());
        t.setPhase(phase);
        teamRepo.save(t);
        for (Member m : memberRepo.findByTeamId(t.getId())) {
            notify(m.getId(), "PHASE", "小组进入新阶段：" + phase, t.getId());
        }
        return ok(t);
    }

    // ============ 2. 头脑风暴：匿名创意卡 + 意见 + 通知 + 修改 ============
    @Transactional
    public Map<String, Object> createIdea(String token, String summary, String detail, String refImage) {
        Member me = requireMember(token);
        Team t = requireTeam(me.getTeamId());
        if ("delivery".equals(t.getPhase())) throw new IllegalArgumentException("当前已过头脑风暴阶段");
        if (summary == null || summary.isBlank()) throw new IllegalArgumentException("请填写创意简介");
        Idea i = new Idea();
        i.setTeamId(t.getId());
        i.setAuthorAnonCode(me.getAnonCode());   // 只记匿名编号，不记 memberId
        i.setSummary(summary.trim());
        i.setDetail(detail == null ? "" : detail.trim());
        i.setRefImage(refImage == null ? "" : refImage.trim());
        i.setVotes(0);
        ideaRepo.save(i);
        return ok(i);
    }

    /** 查看所有创意卡（匿名：不返回 authorAnonCode 原值给他人，只标注"是否本人"） */
    public Map<String, Object> listIdeas(String token) {
        Member me = requireMember(token);
        List<Idea> ideas = ideaRepo.findByTeamIdOrderByIdDesc(me.getTeamId());
        // 滑动表态（左滑 PASS / 右滑 LIKE）：聚合每张卡的喜欢数 + 我自己的表态
        List<IdeaReaction> reacts = reactionRepo.findByTeamId(me.getTeamId());
        Map<Long, Long> likeCount = new HashMap<>();
        Map<Long, String> myReact = new HashMap<>();
        for (IdeaReaction r : reacts) {
            if ("LIKE".equals(r.getAction())) likeCount.merge(r.getIdeaId(), 1L, Long::sum);
            if (Objects.equals(r.getMemberId(), me.getId())) myReact.put(r.getIdeaId(), r.getAction());
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Idea i : ideas) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", i.getId());
            m.put("summary", i.getSummary());
            m.put("detail", i.getDetail());
            m.put("refImage", i.getRefImage());
            m.put("votes", i.getVotes());
            m.put("createdAt", i.getCreatedAt());
            m.put("updatedAt", i.getUpdatedAt());
            m.put("mine", Objects.equals(i.getAuthorAnonCode(), me.getAnonCode())); // 仅本人知道
            m.put("commentCount", commentRepo.countByIdeaId(i.getId()));
            m.put("likes", likeCount.getOrDefault(i.getId(), 0L));   // 右滑喜欢数
            m.put("myReaction", myReact.get(i.getId()));              // LIKE / PASS / null
            out.add(m);
        }
        return ok(out);
    }

    /** 卡片滑动表态：右滑 LIKE（喜欢）/ 左滑 PASS（不喜欢）。同一人对同一卡可重滑覆盖。 */
    @Transactional
    public Map<String, Object> react(String token, Long ideaId, String action) {
        Member me = requireMember(token);
        Idea i = requireIdea(ideaId);
        if (!Objects.equals(i.getTeamId(), me.getTeamId())) throw new IllegalArgumentException("无权操作其他小组的卡片");
        String act = action == null ? "" : action.trim().toUpperCase();
        if (!"LIKE".equals(act) && !"PASS".equals(act))
            throw new IllegalArgumentException("表态只能是 LIKE（喜欢）或 PASS（不喜欢）");
        IdeaReaction r = reactionRepo.findByMemberIdAndIdeaId(me.getId(), ideaId).orElse(null);
        if (r == null) {
            r = new IdeaReaction();
            r.setTeamId(me.getTeamId());
            r.setMemberId(me.getId());
            r.setIdeaId(ideaId);
        }
        r.setAction(act);
        reactionRepo.save(r);
        long likes = reactionRepo.findByTeamId(me.getTeamId()).stream()
                .filter(x -> Objects.equals(x.getIdeaId(), ideaId) && "LIKE".equals(x.getAction())).count();
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("ideaId", ideaId);
        data.put("action", act);
        data.put("likes", likes);
        return ok(data);
    }

    /** 判断当前成员是否为某创意卡制作者（只有制作者能修改卡片） */
    private boolean isIdeaOwner(Member me, Idea idea) {
        return Objects.equals(me.getAnonCode(), idea.getAuthorAnonCode());
    }

    @Transactional
    public Map<String, Object> updateIdea(String token, Long ideaId, String summary, String detail, String refImage) {
        Member me = requireMember(token);
        Idea i = requireIdea(ideaId);
        if (!Objects.equals(i.getTeamId(), me.getTeamId())) throw new IllegalArgumentException("无权操作其他小组的卡片");
        if (!isIdeaOwner(me, i)) throw new IllegalArgumentException("只有该创意卡的制作者（匿名身份）能修改卡片");
        if (summary != null && !summary.isBlank()) i.setSummary(summary.trim());
        if (detail != null) i.setDetail(detail.trim());
        if (refImage != null) i.setRefImage(refImage.trim());
        i.setUpdatedAt(LocalDateTime.now());
        ideaRepo.save(i);
        return ok(i);
    }

    /** 发表意见或回复；有新意见时通知卡片制作者，回复时通知被回复者 */
    @Transactional
    public Map<String, Object> commentIdea(String token, Long ideaId, String content, Long parentId) {
        Member me = requireMember(token);
        Idea i = requireIdea(ideaId);
        if (!Objects.equals(i.getTeamId(), me.getTeamId())) throw new IllegalArgumentException("无权操作其他小组的卡片");
        if (content == null || content.isBlank()) throw new IllegalArgumentException("意见内容不能为空");
        IdeaComment c = new IdeaComment();
        c.setIdeaId(ideaId); c.setAuthorId(me.getId()); c.setContent(content.trim()); c.setParentId(parentId);
        commentRepo.save(c);

        // 找到该匿名创意卡的制作者，发通知
        memberRepo.findByTeamId(me.getTeamId()).stream()
                 .filter(m -> Objects.equals(m.getAnonCode(), i.getAuthorAnonCode()))
                 .findFirst().ifPresent(owner -> {
                     if (!Objects.equals(owner.getId(), me.getId()))
                         notify(owner.getId(), "COMMENT",
                                "你的匿名创意卡「" + i.getSummary() + "」收到新意见：" + content.trim(), ideaId);
                 });
        // 回复某条意见时，额外通知被回复者
        if (parentId != null) {
            commentRepo.findById(parentId).ifPresent(p -> {
                if (!Objects.equals(p.getAuthorId(), me.getId()))
                    notify(p.getAuthorId(), "REPLY", me.getNickname() + " 回复了你的意见：" + content.trim(), ideaId);
            });
        }
        return ok(c);
    }

    /** 查看某卡的意见列表（附带作者昵称与是否制作者，便于回复） */
    public Map<String, Object> listComments(String token, Long ideaId) {
        Member me = requireMember(token);
        Idea i = requireIdea(ideaId);
        List<Map<String, Object>> out = new ArrayList<>();
        for (IdeaComment c : commentRepo.findByIdeaIdOrderByIdAsc(ideaId)) {
            Member author = memberRepo.findById(c.getAuthorId()).orElse(null);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.getId()); m.put("content", c.getContent());
            m.put("parentId", c.getParentId()); m.put("createdAt", c.getCreatedAt());
            m.put("authorName", author == null ? "组员" : author.getNickname());
            m.put("isMine", author != null && Objects.equals(author.getId(), me.getId()));
            m.put("ownerReply", author != null && Objects.equals(author.getAnonCode(), i.getAuthorAnonCode()));
            out.add(m);
        }
        return ok(out);
    }

    // ============ 3. 投票与结算 ============
    @Transactional
    public Map<String, Object> vote(String token, Long ideaId) {
        Member me = requireMember(token);
        Idea i = requireIdea(ideaId);
        Team t = requireTeam(me.getTeamId());
        if (!Objects.equals(i.getTeamId(), t.getId())) throw new IllegalArgumentException("不能投其他小组的卡");
        if (!"voting".equals(t.getPhase())) throw new IllegalArgumentException("当前不是投票阶段，请组长先切换到 voting");
        if (voteRepo.existsByMemberIdAndIdeaId(me.getId(), ideaId))
            throw new IllegalArgumentException("你已经投过这张卡了");
        Vote v = new Vote(); v.setTeamId(t.getId()); v.setMemberId(me.getId()); v.setIdeaId(ideaId);
        try {
            voteRepo.saveAndFlush(v);   // 立即 flush：并发重复提交由唯一约束 UK(member_id, idea_id) 兜底拦下
        } catch (DataIntegrityViolationException dup) {
            throw new IllegalArgumentException("你已经投过这张卡了");
        }
        i.setVotes((i.getVotes() == null ? 0 : i.getVotes()) + 1);
        ideaRepo.save(i);
        return ok(i);
    }

    /** 结算：票数最多的卡片成为主创意（平票取 id 最小者） */
    @Transactional
    public Map<String, Object> settleVote(String token) {
        Member me = requireMember(token);
        if (!Boolean.TRUE.equals(me.getLeader())) throw new IllegalArgumentException("只有组长能结束投票并结算");
        Team t = requireTeam(me.getTeamId());
        List<Idea> ideas = ideaRepo.findByTeamIdOrderByVotesDescIdAsc(t.getId());
        if (ideas.isEmpty()) throw new IllegalArgumentException("还没有创意卡，无法结算");
        Idea winner = ideas.get(0);
        t.setMainIdeaId(winner.getId());
        t.setPhase("delivery");
        teamRepo.save(t);
        // 通知所有组员主创意结果（注意：不泄露制作者身份）
        for (Member m : memberRepo.findByTeamId(t.getId())) {
            notify(m.getId(), "VOTE_RESULT", "投票结束，主创意已确定：「" + winner.getSummary() + "」，请进入交付阶段", winner.getId());
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("team", t); data.put("mainIdea", winner);
        return ok(data);
    }

    // ============ 4. 要求卡片与待办交付 ============
    @Transactional
    public Map<String, Object> createTaskCard(String token, String role, String title,
                                              String params, String allowedTypes,
                                              Long assigneeId, Integer estimateMin, Integer minEstimateMin,
                                              Boolean optional, String skill, List<Long> dependsOn) {
        Member me = requireMember(token);
        TaskCard c = new TaskCard();
        c.setTeamId(me.getTeamId());
        c.setRole(role); c.setTitle(title); c.setParams(params);
        c.setCreatorId(me.getId());
        c.setAllowedTypes(allowedTypes == null || allowedTypes.isBlank() ? "zip,png,jpg,docx,xlsx" : allowedTypes);
        c.setStatus("TODO");

        // ===== 限时排期字段（可选：只传旧字段时为普通要求卡，不显示在排期里） =====
        // 只有显式指定负责人的任务才纳入排期（普通交付要求卡不传 assigneeId，不进入排期）
        Long aid = assigneeId;
        if (aid != null) {
            Member asg = memberRepo.findById(aid).orElse(null);
            if (asg == null || !Objects.equals(asg.getTeamId(), me.getTeamId()))
                throw new IllegalArgumentException("负责人必须是本组成员");
        }
        int est = (estimateMin == null || estimateMin <= 0) ? 30 : estimateMin;
        c.setAssigneeId(aid);
        c.setEstimateMin(est);
        c.setMinEstimateMin((minEstimateMin == null || minEstimateMin <= 0) ? est : Math.min(minEstimateMin, est));
        c.setOptional(Boolean.TRUE.equals(optional));
        c.setSkill(skill == null || skill.isBlank() ? role : skill.trim());
        taskRepo.save(c);

        // 前置依赖（如「整合打包」依赖「素材绘制」「程序 Demo」）；带环检测，失败整体回滚
        scheduleService.addDependencies(me.getTeamId(), c.getId(), dependsOn);
        if (aid != null || (dependsOn != null && !dependsOn.isEmpty())) bumpScheduleVersion(me.getTeamId());

        // 通知对应职责组员
        for (Member m : memberRepo.findByTeamId(me.getTeamId())) {
            if (Objects.equals(m.getRole(), role))
                notify(m.getId(), "TASK", "新的" + role + "职责卡：" + title, c.getId());
        }
        return ok(c);
    }

    public Map<String, Object> listTaskCards(String token, String role) {
        Member me = requireMember(token);
        List<TaskCard> cards = (role == null || role.isBlank())
                ? taskRepo.findByTeamIdOrderByIdDesc(me.getTeamId())
                : taskRepo.findByTeamIdAndRoleOrderByIdDesc(me.getTeamId(), role);
        List<Map<String, Object>> out = new ArrayList<>();
        for (TaskCard c : cards) {
            List<Delivery> ds = deliveryRepo.findByTaskCardIdOrderByIdDesc(c.getId());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.getId()); m.put("role", c.getRole()); m.put("title", c.getTitle());
            m.put("params", c.getParams()); m.put("allowedTypes", c.getAllowedTypes());
            m.put("status", c.getStatus()); m.put("createdAt", c.getCreatedAt());
            m.put("deliveries", ds);
            m.put("myTodo", Objects.equals(me.getRole(), c.getRole())); // 对应职责的组员出现在待办列表
            out.add(m);
        }
        return ok(out);
    }

    /** 文件上传交付：校验格式 + 落盘 + 写 Delivery + 通知要求卡下达者 */
    @Transactional
    public Map<String, Object> deliver(String token, Long taskCardId, MultipartFile file, String note) {
        Member me = requireMember(token);
        TaskCard card = requireTask(taskCardId);
        if (!Objects.equals(card.getTeamId(), me.getTeamId())) throw new IllegalArgumentException("无权交付其他小组的卡片");
        if (!Objects.equals(me.getRole(), card.getRole()))
            throw new IllegalArgumentException("该卡属于「" + card.getRole() + "」职责，只有对应职责组员可交付");
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("请选择要交付的文件");
        String original = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
        String ext = original.contains(".") ? original.substring(original.lastIndexOf('.') + 1).toLowerCase() : "";
        Set<String> allowed = Set.of(card.getAllowedTypes().toLowerCase().split(","));
        if (!allowed.contains(ext)) throw new IllegalArgumentException("文件格式不允许，仅支持：" + card.getAllowedTypes());
        try {
            Path dir = Paths.get(uploadDir).toAbsolutePath().normalize();
            Files.createDirectories(dir);
            String safeName = UUID.randomUUID().toString().replace("-", "") + "." + ext;
            file.transferTo(dir.resolve(safeName).toFile());
            Delivery d = new Delivery();
            d.setTaskCardId(card.getId()); d.setMemberId(me.getId());
            d.setFileName(original); d.setFileType(ext);
            d.setFilePath("/uploads/" + safeName); d.setFileSize(file.getSize());
            d.setNote(note == null ? "" : note.trim());
            d.setReviewStatus("PENDING");   // 待验收：组长/要求卡创建者 通过或打回
            deliveryRepo.save(d);
            card.setStatus("DONE"); taskRepo.save(card);
            memberRepo.findById(card.getCreatorId()).ifPresent(creator ->
                    notify(creator.getId(), "DELIVERY", me.getNickname() + " 交付了「" + card.getTitle() + "」：" + original, d.getId()));
            return ok(d);
        } catch (Exception e) {
            throw new IllegalStateException("文件保存失败：" + e.getMessage());
        }
    }

    /** 按职责查看所有组员的交付物（跨职责可见） */
    public Map<String, Object> listGallery(String token, String role) {
        Member me = requireMember(token);
        List<TaskCard> cards = (role == null || role.isBlank())
                ? taskRepo.findByTeamIdOrderByIdDesc(me.getTeamId())
                : taskRepo.findByTeamIdAndRoleOrderByIdDesc(me.getTeamId(), role);
        List<Delivery> all = cards.isEmpty() ? List.of()
                : deliveryRepo.findByTaskCardIdInOrderByIdDesc(cards.stream().map(TaskCard::getId).collect(Collectors.toList()));
        List<Map<String, Object>> out = new ArrayList<>();
        for (Delivery d : all) {
            TaskCard c = cards.stream().filter(x -> Objects.equals(x.getId(), d.getTaskCardId())).findFirst().orElse(null);
            Member m = memberRepo.findById(d.getMemberId()).orElse(null);
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("id", d.getId()); x.put("fileName", d.getFileName());
            x.put("fileType", d.getFileType()); x.put("filePath", d.getFilePath());
            x.put("fileSize", d.getFileSize()); x.put("note", d.getNote());
            x.put("createdAt", d.getCreatedAt());
            x.put("role", c == null ? "" : c.getRole());
            x.put("cardTitle", c == null ? "" : c.getTitle());
            x.put("memberName", m == null ? "组员" : m.getNickname());
            String reviewer = null;
            if (d.getReviewedBy() != null) { Member rv = memberRepo.findById(d.getReviewedBy()).orElse(null); reviewer = rv == null ? null : rv.getNickname(); }
            x.put("reviewStatus", d.getReviewStatus() == null ? "PENDING" : d.getReviewStatus());
            x.put("reviewNote", d.getReviewNote());
            x.put("reviewedBy", reviewer);
            x.put("reviewedAt", d.getReviewedAt());
            out.add(x);
        }
        return ok(out);
    }

    // ============ 4.1 交付验收（组长 / 要求卡创建者：通过 或 打回） ============
    @Transactional
    public Map<String, Object> reviewDelivery(String token, Long deliveryId, String status, String note) {
        Member me = requireMember(token);
        Delivery d = deliveryRepo.findById(deliveryId).orElseThrow(() -> new IllegalArgumentException("交付记录不存在"));
        TaskCard card = requireTask(d.getTaskCardId());
        if (!Objects.equals(card.getTeamId(), me.getTeamId())) throw new IllegalArgumentException("无权验收其他小组的交付物");
        if (!Boolean.TRUE.equals(me.getLeader()) && !Objects.equals(card.getCreatorId(), me.getId()))
            throw new IllegalArgumentException("只有组长或该要求卡的创建者能验收交付物");
        if (Objects.equals(d.getMemberId(), me.getId()))
            throw new IllegalArgumentException("不能验收自己交付的文件（请由组长或其他评审人验收）");
        String st = status == null ? "" : status.trim().toUpperCase();
        if (!Set.of("ACCEPTED", "REJECTED").contains(st))
            throw new IllegalArgumentException("status 只能是 ACCEPTED（通过）或 REJECTED（打回）");
        String n = note == null ? "" : note.trim();
        if ("REJECTED".equals(st) && n.isBlank())
            throw new IllegalArgumentException("打回需要填写原因（note）");
        d.setReviewStatus(st);
        d.setReviewNote(n);
        d.setReviewedBy(me.getId());
        d.setReviewedAt(LocalDateTime.now());
        deliveryRepo.save(d);
        if ("REJECTED".equals(st)) card.setStatus("TODO");   // 打回 → 回到待交付（可重新交付）
        else card.setStatus("DONE");
        taskRepo.save(card);
        if (!Objects.equals(d.getMemberId(), me.getId())) {
            String msg = "ACCEPTED".equals(st) ? "通过验收" : "被打回：" + n;
            notify(d.getMemberId(), "REVIEW", "你交付的「" + d.getFileName() + "」" + msg, d.getId());
        }
        return ok(d);
    }

    // ============ 5. 主页面精选（策划docx选1篇、美术png全部作背景） ============
    @Transactional
    public Map<String, Object> setFeaturedDesignDoc(String token, Long deliveryId) {
        Member me = requireMember(token);
        Delivery d = deliveryRepo.findById(deliveryId).orElseThrow(() -> new IllegalArgumentException("交付记录不存在"));
        TaskCard c = requireTask(d.getTaskCardId());
        if (!Objects.equals(c.getTeamId(), me.getTeamId()) || !"docx".equals(d.getFileType()))
            throw new IllegalArgumentException("只能选本组策划卡交付的 docx 文档");
        if (!"策划".equals(c.getRole())) throw new IllegalArgumentException("只能选策划职责的 docx");
        featuredRepo.findByTeamIdAndKindOrderBySortOrderAscIdAsc(me.getTeamId(), "DESIGN_DOC")
                    .forEach(featuredRepo::delete);
        Featured f = new Featured();
        f.setTeamId(me.getTeamId()); f.setKind("DESIGN_DOC"); f.setDeliveryId(deliveryId); f.setSortOrder(0);
        featuredRepo.save(f);
        return ok(f);
    }

    @Transactional
    public Map<String, Object> addFeaturedArtBg(String token, Long deliveryId) {
        Member me = requireMember(token);
        Delivery d = deliveryRepo.findById(deliveryId).orElseThrow(() -> new IllegalArgumentException("交付记录不存在"));
        TaskCard c = requireTask(d.getTaskCardId());
        if (!Objects.equals(c.getTeamId(), me.getTeamId()) || !"png".equals(d.getFileType()))
            throw new IllegalArgumentException("只能选本组美术卡交付的 png 图片");
        if (!"美术".equals(c.getRole())) throw new IllegalArgumentException("只能选美术职责的 png");
        boolean exists = featuredRepo.findByTeamIdAndKindOrderBySortOrderAscIdAsc(me.getTeamId(), "ART_BG")
                .stream().anyMatch(f -> Objects.equals(f.getDeliveryId(), deliveryId));
        if (!exists) {
            Featured f = new Featured();
            f.setTeamId(me.getTeamId()); f.setKind("ART_BG"); f.setDeliveryId(deliveryId);
            f.setSortOrder((int) featuredRepo.findByTeamIdAndKindOrderBySortOrderAscIdAsc(me.getTeamId(), "ART_BG").size());
            featuredRepo.save(f);
        }
        return ok(featMap(me.getTeamId()));
    }

    @Transactional
    public Map<String, Object> removeFeaturedArtBg(String token, Long deliveryId) {
        Member me = requireMember(token);
        featuredRepo.findByTeamIdAndKindOrderBySortOrderAscIdAsc(me.getTeamId(), "ART_BG")
                    .stream().filter(f -> Objects.equals(f.getDeliveryId(), deliveryId))
                    .forEach(featuredRepo::delete);
        return ok(featMap(me.getTeamId()));
    }

    private Map<String, Object> featMap(Long teamId) {
        Map<String, Object> data = new LinkedHashMap<>();
        // 策划：可选一篇 docx 放主页面（单选）
        Featured doc = featuredRepo.findByTeamIdAndKindOrderBySortOrderAscIdAsc(teamId, "DESIGN_DOC")
                .stream().findFirst().orElse(null);
        List<Delivery> docD = doc == null ? List.of() : deliveryRepo.findByIdIn(List.of(doc.getDeliveryId()));
        data.put("designDoc", docD.isEmpty() ? null : docD.get(0));

        // 美术：该职责下交付的所有 png 自动展示在主页面背景（需求原话：美术页面的所有 png 都会展示在主页背景图上）
        // 手动置顶(featured ART_BG)排前，其余自动补在后面，按 id 去重
        List<Long> artCardIds = taskRepo.findByTeamIdAndRoleOrderByIdDesc(teamId, "美术")
                .stream().map(TaskCard::getId).collect(Collectors.toList());
        Map<Long, Delivery> byId = new LinkedHashMap<>();
        List<Long> order = new ArrayList<>();
        if (!artCardIds.isEmpty()) {
            for (Delivery d : deliveryRepo.findByTaskCardIdInOrderByIdDesc(artCardIds)) {
                if ("png".equals(d.getFileType())) byId.put(d.getId(), d);
            }
        }
        for (Featured f : featuredRepo.findByTeamIdAndKindOrderBySortOrderAscIdAsc(teamId, "ART_BG")) {
            if (f.getDeliveryId() != null && !order.contains(f.getDeliveryId())) order.add(f.getDeliveryId());
        }
        for (Long id : order) {
            if (!byId.containsKey(id))
                deliveryRepo.findById(id).filter(d -> "png".equals(d.getFileType())).ifPresent(d -> byId.put(d.getId(), d));
        }
        for (Delivery d : byId.values()) if (!order.contains(d.getId())) order.add(d.getId());
        List<Delivery> artD = new ArrayList<>();
        for (Long id : order) { Delivery d = byId.get(id); if (d != null) artD.add(d); }
        data.put("artBackgrounds", artD);
        return data;
    }

    /** 主页面聚合：小组信息 + 主创意 + 精选策划文档 + 美术背景图 + 统计 */
    public Map<String, Object> mainPage(String token) {
        Member me = requireMember(token);
        Team t = requireTeam(me.getTeamId());
        Idea main = t.getMainIdeaId() == null ? null : ideaRepo.findById(t.getMainIdeaId()).orElse(null);
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("team", t);
        data.put("mainIdea", main == null ? null : Map.of("id", main.getId(), "summary", main.getSummary(),
                                                          "detail", main.getDetail(), "refImage", main.getRefImage(), "votes", main.getVotes()));
        data.putAll(featMap(t.getId()));
        data.put("stats", Map.of(
                "ideas", ideaRepo.countByTeamId(t.getId()),
                "members", memberRepo.countByTeamId(t.getId()),
                "tasks", taskRepo.findByTeamIdOrderByIdDesc(t.getId()).size(),
                "votes", voteRepo.countByTeamId(t.getId())));
        return ok(data);
    }

    // ============ 6. 通知与统计 ============
    public Map<String, Object> listNotifications(String token) {
        Member me = requireMember(token);
        return ok(notifRepo.findByMemberIdOrderByIdDesc(me.getId()));
    }
    @Transactional
    public Map<String, Object> markNotificationsRead(String token) {
        Member me = requireMember(token);
        for (Notification n : notifRepo.findByMemberIdOrderByIdDesc(me.getId())) {
            if (!Boolean.TRUE.equals(n.getRead())) { n.setRead(true); notifRepo.save(n); }
        }
        return ok(true);
    }
    /** 排期相关变更（新增排期任务/依赖）→ 排期版本 +1（供组长确认应用时做乐观锁） */
    private void bumpScheduleVersion(Long teamId) {
        teamRepo.findById(teamId).ifPresent(t -> {
            int v = t.getScheduleVersion() == null ? 1 : t.getScheduleVersion();
            t.setScheduleVersion(v + 1);
            teamRepo.save(t);
        });
    }

    /** 导出项目档案：整组数据快照（团队/成员/创意/交付/排期/决策），便于归档备份与答辩 */
    @SuppressWarnings("unchecked")
    public Map<String, Object> exportArchive(String token) {
        Member me = requireMember(token);
        Team t = requireTeam(me.getTeamId());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("format", "gamejam-archive-v1");
        out.put("exportedAt", LocalDateTime.now().toString());
        Map<String, Object> team = new LinkedHashMap<>();
        team.put("id", t.getId()); team.put("name", t.getName()); team.put("phase", t.getPhase());
        team.put("description", t.getDescription()); team.put("mainIdeaId", t.getMainIdeaId());
        team.put("deadlineAt", t.getDeadlineAt()); team.put("scheduleVersion", t.getScheduleVersion());
        team.put("createdAt", t.getCreatedAt());
        out.put("team", team);
        Map<String, Object> info = (Map<String, Object>) teamInfo(token).get("data");
        out.put("members", info == null ? List.of() : info.get("members"));
        out.put("ideas", listIdeas(token).get("data"));
        out.put("tasks", listTaskCards(token, null).get("data"));
        out.put("gallery", listGallery(token, null).get("data"));
        out.put("mainPage", mainPage(token).get("data"));
        out.put("schedule", scheduleService.getSchedule(token).get("data"));
        out.put("scheduleDecisions", scheduleService.decisions(token).get("data"));
        out.put("stats", stats(token).get("data"));
        return ok(out);
    }

    public Map<String, Object> stats(String token) {
        Member me = requireMember(token);
        Long teamId = me.getTeamId();
        Map<String, Object> byRole = new LinkedHashMap<>();
        for (String r : List.of("策划", "程序", "音乐", "美术")) {
            List<Long> cardIds = taskRepo.findByTeamIdAndRoleOrderByIdDesc(teamId, r).stream().map(TaskCard::getId).collect(Collectors.toList());
            long c = cardIds.size();
            List<Delivery> ds = cardIds.isEmpty() ? List.of() : deliveryRepo.findByTaskCardIdInOrderByIdDesc(cardIds);
            long done = ds.stream().map(Delivery::getTaskCardId).distinct().count();
            long accepted = ds.stream().filter(x -> "ACCEPTED".equals(x.getReviewStatus())).map(Delivery::getTaskCardId).distinct().count();
            byRole.put(r, Map.of("total", c, "done", done, "accepted", accepted));
        }
        List<Idea> ideas = ideaRepo.findByTeamIdOrderByVotesDescIdAsc(teamId);
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("byRole", byRole);
        data.put("ideaLabels", ideas.stream().map(Idea::getSummary).collect(Collectors.toList()));
        data.put("ideaVotes", ideas.stream().map(i -> i.getVotes() == null ? 0 : i.getVotes()).collect(Collectors.toList()));
        data.put("unread", notifRepo.countByMemberIdAndReadFalse(me.getId()));
        return ok(data);
    }
}
