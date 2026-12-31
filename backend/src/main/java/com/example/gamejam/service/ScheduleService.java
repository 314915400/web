package com.example.gamejam.service;

import com.example.gamejam.entity.*;
import com.example.gamejam.exception.ScheduleConflictException;
import com.example.gamejam.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

/**
 * 限时任务排期与重排服务（任务依赖 + 限时重排）
 *
 * 同时满足的约束：
 *   1) 前置依赖：后置任务开始 ≥ 所有前置任务结束（「整合打包」等待「素材绘制」「程序Demo」）
 *   2) 同一成员同一时间只能做一件事（同一负责人任务区间不重叠）
 *   3) 成员暂不可用期间（blockedUntil 之前）不能安排任务
 *   4) 尽量在团队截止时间（team.deadlineAt）前完成
 *
 * 算法：关键路径优先的列表调度（list scheduling）：
 *   - 先按 DAG 计算每个任务到末端的剩余路径长度 cp（critical path）
 *   - 每步从「前置都已完成」的就绪任务中取 cp 最大者，排到其负责人最早空闲时刻
 *   - 排完即可检查可行性、定位关键链与阻塞原因
 * 超时的备选方案（自动建议，不自动改动数据）：
 *   A 换人：把受延期影响的负责人任务改派给具备相同技能且可用的成员
 *   B 先做可并行工作：不换人/不压缩，只调整执行顺序，先把能并行的工作推前
 *   C 缩减范围：放弃可选任务（optional）并压缩关键链上可压缩的工时（minEstimateMin）
 * 应用：组长确认（人工选择）后写回任务字段，并把重排前后排期、约束检查快照存入 gj_schedule_decision。
 */
@Service
public class ScheduleService {

    private static final double EPS = 0.01;   // 分钟容差

    private final TeamRepository teamRepo;
    private final MemberRepository memberRepo;
    private final TaskCardRepository taskRepo;
    private final TaskDependencyRepository depRepo;
    private final ScheduleDecisionRepository decisionRepo;
    private final ObjectMapper json;

    public ScheduleService(TeamRepository teamRepo, MemberRepository memberRepo, TaskCardRepository taskRepo,
                           TaskDependencyRepository depRepo, ScheduleDecisionRepository decisionRepo,
                           ObjectMapper json) {
        this.teamRepo = teamRepo; this.memberRepo = memberRepo; this.taskRepo = taskRepo;
        this.depRepo = depRepo; this.decisionRepo = decisionRepo; this.json = json;
    }

    // ============================================================
    // 基础工具
    // ============================================================
    private Member requireMember(String token) {
        if (token == null || token.isBlank()) throw new IllegalArgumentException("请先加入小组");
        Member m = memberRepo.findByToken(token);
        if (m == null) throw new IllegalArgumentException("登录令牌无效，请重新加入小组");
        return m;
    }
    private Team requireTeam(Long id) {
        return teamRepo.findById(id).orElseThrow(() -> new IllegalArgumentException("小组不存在"));
    }
    private Map<String, Object> ok(Object data) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("success", true); m.put("data", data); return m;
    }
    private static double d(Object v, double def) {
        if (v == null) return def;
        if (v instanceof Number n) return n.doubleValue();
        try { return Double.parseDouble(v.toString().trim()); } catch (Exception e) { return def; }
    }
    private static double minutesBetween(LocalDateTime from, LocalDateTime to) {
        return Duration.between(from, to).toMillis() / 60000.0;
    }
    private static double round1(double v) { return Math.round(v * 10) / 10.0; }
    private static String fmt(double v) {
        if (Math.abs(v - Math.rint(v)) < 0.05) return String.valueOf((long) Math.rint(v));
        return String.format("%.1f", v);
    }
    /** 成员从 now 起还需等待多少分钟才可用（blockedUntil 未到 → >0） */
    private static double blockedMinutes(Member m, LocalDateTime now) {
        if (m == null || m.getBlockedUntil() == null) return 0;
        double v = minutesBetween(now, m.getBlockedUntil());
        return v > 0 ? v : 0;
    }
    /** 成员是否具备某技能：skills 逗号分隔（缺省用职责）；或职责/备注直接匹配 */
    private static boolean hasSkill(Member m, String skill) {
        if (skill == null || skill.isBlank()) return true;
        String s = skill.trim();
        String pool = m.getSkills() == null || m.getSkills().isBlank() ? m.getRole() : m.getSkills();
        if (pool != null) {
            for (String x : pool.split("[,，、/\\s]+")) if (x.trim().equals(s)) return true;
        }
        if (s.equals(m.getRole())) return true;
        return m.getNote() != null && ("," + m.getNote().replace(" ", "") + ",").contains("," + s + ",");
    }

    // ============================================================
    // 1. 截止时间 / 成员暂不可用
    // ============================================================
    @Transactional
    public Map<String, Object> setDeadline(String token, Object minutesFromNow, String atIso) {
        Member me = requireMember(token);
        if (!Boolean.TRUE.equals(me.getLeader())) throw new IllegalArgumentException("只有组长能设置截止时间");
        Team t = requireTeam(me.getTeamId());
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime dl;
        if (atIso != null && !atIso.isBlank()) {
            try { dl = LocalDateTime.parse(atIso.trim()); }
            catch (Exception e) { throw new IllegalArgumentException("截止时间格式应为 ISO 本地时间，如 2026-12-26T21:00:00"); }
            if (!dl.isAfter(now)) throw new IllegalArgumentException("截止时间必须晚于现在");
        } else {
            double mins = d(minutesFromNow, 120);
            if (mins <= 0) throw new IllegalArgumentException("截止时间必须晚于现在（minutesFromNow 需 > 0）");
            dl = now.plusSeconds(Math.round(mins * 60));
        }
        t.setDeadlineAt(dl);
        int newV = (t.getScheduleVersion() == null ? 1 : t.getScheduleVersion()) + 1;
        t.setScheduleVersion(newV);          // 截止变了 → 排期版本 +1（旧的 apply 请求将冲突）
        teamRepo.save(t);
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("teamId", t.getId());
        o.put("deadlineAt", dl);
        o.put("deadlineInMin", round1(minutesBetween(now, dl)));
        o.put("version", newV);
        return ok(o);
    }

    @Transactional
    public Map<String, Object> setBlocked(String token, Long memberId, Object minutes, String reason) {
        Member me = requireMember(token);
        if (!Boolean.TRUE.equals(me.getLeader())) throw new IllegalArgumentException("只有组长能设置成员暂时不可用");
        Member target = memberRepo.findById(memberId).orElseThrow(() -> new IllegalArgumentException("成员不存在"));
        if (!Objects.equals(target.getTeamId(), me.getTeamId()))
            throw new IllegalArgumentException("不能操作其他小组的成员");
        double mins = d(minutes, 0);
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime until = mins > 0 ? now.plusSeconds(Math.round(mins * 60)) : null;
        target.setBlockedUntil(until);
        memberRepo.save(target);
        Team team = requireTeam(me.getTeamId());
        int newV = (team.getScheduleVersion() == null ? 1 : team.getScheduleVersion()) + 1;
        team.setScheduleVersion(newV);       // 可用性变了 → 排期版本 +1
        teamRepo.save(team);
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("memberId", target.getId());
        o.put("nickname", target.getNickname());
        o.put("skills", target.getSkills() == null ? target.getRole() : target.getSkills());
        o.put("blockedUntil", until);
        o.put("blockedMin", mins > 0 ? round1(mins) : 0);
        o.put("reason", reason == null ? "" : reason.trim());
        o.put("version", newV);
        return ok(o);
    }

    // ============================================================
    // 2. 依赖管理 / 环检测
    // ============================================================
    private Map<Long, List<Long>> depMap(Long teamId) {
        Map<Long, List<Long>> m = new LinkedHashMap<>();
        for (TaskDependency dp : depRepo.findByTeamId(teamId))
            m.computeIfAbsent(dp.getTaskId(), k -> new ArrayList<>()).add(dp.getDependsOnId());
        for (List<Long> l : m.values()) Collections.sort(l);
        return m;
    }

    /** 为任务新增前置依赖并立即检测环（有环抛 IllegalArgumentException，事务回滚） */
    @Transactional
    public void addDependencies(Long teamId, Long taskId, List<Long> dependsOn) {
        if (dependsOn == null || dependsOn.isEmpty()) return;
        if (taskRepo.findById(taskId).isEmpty()) throw new IllegalArgumentException("任务不存在");
        for (Long depId : new LinkedHashSet<>(dependsOn)) {
            if (depId == null) continue;
            if (depId.equals(taskId)) throw new IllegalArgumentException("任务不能依赖自己");
            TaskCard d = taskRepo.findById(depId).orElseThrow(() -> new IllegalArgumentException("前置任务不存在：id=" + depId));
            if (!Objects.equals(d.getTeamId(), teamId)) throw new IllegalArgumentException("前置任务必须属于同一小组");
            depRepo.save(new TaskDependency(teamId, taskId, depId));
        }
        depRepo.flush();
        assertAcyclic(teamId);
    }

    /** 检测整组任务依赖是否有环 */
    public void assertAcyclic(Long teamId) {
        List<TaskCard> tasks = taskRepo.findByTeamIdOrderByIdDesc(teamId);
        Map<Long, List<Long>> deps = depMap(teamId);
        Set<Long> active = new HashSet<>();
        for (TaskCard c : tasks) if (!"DROPPED".equals(c.getStatus())) active.add(c.getId());
        Map<Long, Integer> color = new HashMap<>();
        for (Long id : active) {
            if (color.getOrDefault(id, 0) == 0) {
                if (dfsCycle(id, deps, active, color)) throw new IllegalArgumentException("任务依赖存在循环，请检查前置关系");
            }
        }
    }
    private boolean dfsCycle(Long id, Map<Long, List<Long>> deps, Set<Long> active, Map<Long, Integer> color) {
        color.put(id, 1);
        for (Long nx : deps.getOrDefault(id, Collections.emptyList())) {
            if (!active.contains(nx)) continue;
            int c = color.getOrDefault(nx, 0);
            if (c == 1) return true;
            if (c == 0 && dfsCycle(nx, deps, active, color)) return true;
        }
        color.put(id, 2);
        return false;
    }

    // ============================================================
    // 3. 排期模型与计算
    // ============================================================
    static class PlanTask {
        TaskCard card; long assigneeId; String assigneeName;
        double duration; double minDuration; boolean optional; String skill;
        List<Long> deps = new ArrayList<>();
    }
    static class PlanItem {
        long taskId; String title; String role; long assigneeId; String assigneeName;
        double startMin; double endMin; List<Long> dependsOn; boolean optional; String skill; String status;
        // ---- CPM（关键路径法）分析字段：最早/最晚开始、最晚结束、浮动时间（slack）与是否关键任务 ----
        double earliestStartMin; double latestStartMin; double latestEndMin; double slackMin; boolean critical;
        Map<String, Object> toMap(LocalDateTime now) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("taskId", taskId); m.put("title", title); m.put("role", role);
            m.put("assigneeId", assigneeId); m.put("assigneeName", assigneeName);
            m.put("skill", skill); m.put("optional", optional); m.put("status", status);
            m.put("dependsOn", dependsOn);
            m.put("startMin", round1(startMin)); m.put("endMin", round1(endMin));
            m.put("startAt", now.plusSeconds(Math.round(startMin * 60)).withNano(0).toString());
            m.put("endAt", now.plusSeconds(Math.round(endMin * 60)).withNano(0).toString());
            m.put("earliestStartMin", round1(earliestStartMin));
            m.put("latestStartMin", round1(latestStartMin));
            m.put("latestEndMin", round1(latestEndMin));
            m.put("slackMin", round1(slackMin));
            m.put("critical", critical);
            return m;
        }
    }
    static class Plan {
        boolean feasible; double makespanMin; Double deadlineInMin; double overMin;
        List<PlanItem> items = new ArrayList<>();
        List<Long> criticalChain = new ArrayList<>();
        List<String> reasons = new ArrayList<>();
        Map<String, Object> constraints = new LinkedHashMap<>();
        List<Map<String, Object>> members = new ArrayList<>();
        // CPM 汇总
        int criticalCount; double totalSlackMin; Double bufferMin;
    }

    /** 只把「显式指定了负责人」的任务纳入排期（老的要求卡没有 assigneeId，不参与） */
    private Map<Long, PlanTask> buildModel(Team team, List<Member> members, List<TaskCard> tasks,
                                           Map<Long, List<Long>> deps, Map<Long, Long> assignOverride,
                                           Map<Long, Double> durOverride, Set<Long> dropped) {
        Map<Long, Member> memberById = new HashMap<>();
        for (Member m : members) memberById.put(m.getId(), m);
        Map<Long, PlanTask> all = new LinkedHashMap<>();
        for (TaskCard c : tasks) {
            if (c.getAssigneeId() == null) continue;          // 未纳入排期的普通要求卡
            if ("DROPPED".equals(c.getStatus())) continue;
            if (dropped != null && dropped.contains(c.getId())) continue;
            Long aid = assignOverride != null && assignOverride.containsKey(c.getId()) ? assignOverride.get(c.getId()) : c.getAssigneeId();
            Member asg = memberById.get(aid);
            if (asg == null) throw new IllegalArgumentException("任务「" + c.getTitle() + "」的负责人不在本组（memberId=" + aid + "）");
            PlanTask t = new PlanTask();
            t.card = c; t.assigneeId = aid; t.assigneeName = asg.getNickname();
            double dur = durOverride != null && durOverride.containsKey(c.getId()) ? durOverride.get(c.getId())
                    : (c.getEstimateMin() == null || c.getEstimateMin() <= 0 ? 30.0 : c.getEstimateMin());
            t.duration = dur;
            double minD = c.getMinEstimateMin() != null && c.getMinEstimateMin() > 0 ? Math.min(c.getMinEstimateMin(), dur) : dur;
            t.minDuration = minD;
            t.optional = Boolean.TRUE.equals(c.getOptional());
            t.skill = c.getSkill() == null || c.getSkill().isBlank() ? c.getRole() : c.getSkill().trim();
            t.deps = new ArrayList<>(deps.getOrDefault(c.getId(), Collections.emptyList()));
            all.put(c.getId(), t);
        }
        for (PlanTask t : all.values()) {
            for (Long dd : t.deps) {
                if (!all.containsKey(dd))
                    throw new IllegalArgumentException("任务「" + t.card.getTitle() + "」依赖的前置任务（id=" + dd + "）不存在或已被放弃，无法排期");
            }
        }
        return all;
    }

    private double criticalPath(Long id, Map<Long, PlanTask> all, Map<Long, List<PlanTask>> children,
                                Map<Long, Double> memo, Set<Long> visiting) {
        if (memo.containsKey(id)) return memo.get(id);
        if (!visiting.add(id)) throw new IllegalArgumentException("任务依赖存在循环，无法排期");
        double best = 0;
        for (PlanTask ch : children.getOrDefault(id, Collections.emptyList()))
            best = Math.max(best, criticalPath(ch.card.getId(), all, children, memo, visiting));
        visiting.remove(id);
        double v = all.get(id).duration + best;
        memo.put(id, v);
        return v;
    }

    /**
     * 计算排期。
     * @param mode "cp" = 关键路径优先（默认）；"parallel" = 负责人可用的任务优先（先做可并行工作）
     */
    private Plan compute(Team team, List<Member> members, List<TaskCard> tasks, Map<Long, List<Long>> deps,
                         Map<Long, Long> assignOverride, Map<Long, Double> durOverride, Set<Long> dropped,
                         LocalDateTime now, String mode) {
        Map<Long, PlanTask> all = buildModel(team, members, tasks, deps, assignOverride, durOverride, dropped);
        Map<Long, Member> memberById = new HashMap<>();
        for (Member m : members) memberById.put(m.getId(), m);

        Map<Long, List<PlanTask>> children = new HashMap<>();
        for (PlanTask t : all.values())
            for (Long dd : t.deps) children.computeIfAbsent(dd, k -> new ArrayList<>()).add(t);
        Map<Long, Double> cpMemo = new HashMap<>();
        for (Long id : new ArrayList<>(all.keySet())) criticalPath(id, all, children, cpMemo, new HashSet<>());

        Map<Long, Double> freeAt = new HashMap<>();
        Map<Long, Double> endAt = new HashMap<>();
        for (Member m : members) freeAt.put(m.getId(), blockedMinutes(m, now));
        Set<Long> done = new HashSet<>();
        List<PlanItem> items = new ArrayList<>();

        while (done.size() < all.size()) {
            List<PlanTask> ready = new ArrayList<>();
            for (PlanTask t : all.values()) {
                if (done.contains(t.card.getId())) continue;
                boolean ok = true;
                for (Long dd : t.deps) if (!done.contains(dd)) { ok = false; break; }
                if (ok) ready.add(t);
            }
            if (ready.isEmpty()) throw new IllegalArgumentException("任务依赖存在循环，无法排期");
            PlanTask pick = null;
            for (PlanTask t : ready) {
                if (pick == null) { pick = t; continue; }
                double cpT = cpMemo.getOrDefault(t.card.getId(), 0.0), cpP = cpMemo.getOrDefault(pick.card.getId(), 0.0);
                boolean better;
                if ("parallel".equals(mode)) {
                    boolean bt = blockedMinutes(memberById.get(t.assigneeId), now) > EPS;
                    boolean bp = blockedMinutes(memberById.get(pick.assigneeId), now) > EPS;
                    if (bt != bp) better = !bt;
                    else if (Math.abs(cpT - cpP) > 1e-9) better = cpT > cpP;
                    else better = t.card.getId() < pick.card.getId();
                } else {
                    if (Math.abs(cpT - cpP) > 1e-9) better = cpT > cpP;
                    else better = t.card.getId() < pick.card.getId();
                }
                if (better) pick = t;
            }
            double depEnd = 0;
            for (Long dd : pick.deps) depEnd = Math.max(depEnd, endAt.getOrDefault(dd, 0.0));
            double start = Math.max(depEnd, freeAt.getOrDefault(pick.assigneeId, 0.0));
            double end = start + pick.duration;
            freeAt.put(pick.assigneeId, end);
            endAt.put(pick.card.getId(), end);
            done.add(pick.card.getId());

            PlanItem it = new PlanItem();
            it.taskId = pick.card.getId(); it.title = pick.card.getTitle(); it.role = pick.card.getRole();
            it.assigneeId = pick.assigneeId; it.assigneeName = pick.assigneeName;
            it.startMin = start; it.endMin = end;
            it.dependsOn = pick.deps; it.optional = pick.optional; it.skill = pick.skill;
            it.status = pick.card.getStatus();
            items.add(it);
        }
        items.sort(Comparator.<PlanItem>comparingDouble(x -> x.startMin).thenComparingLong(x -> x.taskId));

        Plan p = new Plan();
        p.items = items;
        p.makespanMin = 0;
        for (PlanItem it : items) p.makespanMin = Math.max(p.makespanMin, it.endMin);
        LocalDateTime dl = team.getDeadlineAt();
        p.deadlineInMin = dl == null ? null : minutesBetween(now, dl);
        if (p.deadlineInMin == null) { p.feasible = true; p.overMin = 0; }
        else { p.overMin = Math.max(0, p.makespanMin - p.deadlineInMin); p.feasible = p.makespanMin <= p.deadlineInMin + EPS; }

        Map<Long, PlanItem> byId = new LinkedHashMap<>();
        for (PlanItem it : items) byId.put(it.taskId, it);

        // ---- 关键链：从最晚结束的任务沿「最晚结束的前置」回溯 ----
        LinkList: {
            PlanItem tip = null;
            for (PlanItem it : items) {
                if (tip == null || it.endMin > tip.endMin + 1e-9 || (Math.abs(it.endMin - tip.endMin) <= 1e-9 && it.taskId < tip.taskId)) tip = it;
            }
            LinkedList<Long> chain = new LinkedList<>();
            PlanItem cur = tip; int guard = 0;
            while (cur != null && guard++ < 500) {
                chain.addFirst(cur.taskId);
                PlanItem prev = null;
                for (Long dd : cur.dependsOn) {
                    PlanItem di = byId.get(dd);
                    if (di == null) continue;
                    if (prev == null || di.endMin > prev.endMin + 1e-9) prev = di;
                }
                // 同一负责人：紧贴在本任务开始前结束的上一任务，也是「资源前置」（同一成员同时只能做一件事）
                for (PlanItem oi : items) {
                    if (oi.taskId == cur.taskId) continue;
                    if (oi.assigneeId == cur.assigneeId && Math.abs(oi.endMin - cur.startMin) <= EPS) {
                        if (prev == null || oi.endMin > prev.endMin + 1e-9) prev = oi;
                    }
                }
                cur = prev;
            }
            p.criticalChain = new ArrayList<>(chain);
        }

        // ---- 约束检查 ----
        boolean depsOk = true, depPresent = true, overlapFree = true, availOk = true;
        for (PlanItem it : items) {
            double depEnd = 0;
            for (Long dd : it.dependsOn) {
                PlanItem di = byId.get(dd);
                if (di == null) { depPresent = false; depsOk = false; }
                else depEnd = Math.max(depEnd, di.endMin);
            }
            if (it.startMin + EPS < depEnd) depsOk = false;
            Member asg = memberById.get(it.assigneeId);
            if (asg != null && it.startMin + EPS < blockedMinutes(asg, now)) availOk = false;
        }
        Map<Long, List<PlanItem>> per = new LinkedHashMap<>();
        for (PlanItem it : items) per.computeIfAbsent(it.assigneeId, k -> new ArrayList<>()).add(it);
        for (List<PlanItem> l : per.values()) {
            l.sort(Comparator.comparingDouble(x -> x.startMin));
            for (int i = 1; i < l.size(); i++) if (l.get(i).startMin + EPS < l.get(i - 1).endMin) overlapFree = false;
        }
        p.constraints.put("dependencySatisfied", depsOk && depPresent);
        p.constraints.put("allDependenciesScheduled", depPresent);
        p.constraints.put("noSameMemberOverlap", overlapFree);
        p.constraints.put("availabilityRespected", availOk);
        p.constraints.put("deadlineMet", p.feasible);

        // ---- CPM 关键路径法：最早/最晚开始与浮动时间（slack）----
        // 前置关系 = 任务依赖边 + 同一负责人按时间先后串起来的「资源边」（同人同一时间只能做一件事）
        Map<Long, List<Long>> succ = new LinkedHashMap<>();
        for (PlanItem it : items) succ.put(it.taskId, new ArrayList<>());
        for (PlanItem it : items) for (Long dd : it.dependsOn) {
            if (succ.containsKey(dd)) succ.get(dd).add(it.taskId);
        }
        Map<Long, List<PlanItem>> byAsg = new LinkedHashMap<>();
        for (PlanItem it : items) byAsg.computeIfAbsent(it.assigneeId, k -> new ArrayList<>()).add(it);
        for (List<PlanItem> l : byAsg.values()) {
            l.sort(Comparator.comparingDouble((PlanItem x) -> x.startMin).thenComparingLong((PlanItem x) -> x.taskId));
            for (int i = 1; i < l.size(); i++) succ.get(l.get(i - 1).taskId).add(l.get(i).taskId);
        }
        Map<Long, List<Long>> preds = new LinkedHashMap<>();
        for (PlanItem it : items) preds.put(it.taskId, new ArrayList<>());
        for (Map.Entry<Long, List<Long>> e : succ.entrySet())
            for (Long s : e.getValue()) preds.get(s).add(e.getKey());
        Map<Long, Double> esMemo = new HashMap<>(), lfMemo = new HashMap<>();
        // 成员「暂不可用」截止时刻作为其任务的可用基线：ES 至少要到成员可用的那一刻
        Map<Long, Double> blockedBase = new HashMap<>();
        for (Member m : members) blockedBase.put(m.getId(), blockedMinutes(m, now));
        // 正向：ES = max(所有前置任务 EF, 负责人可用基线)；第一个任务 ES = 负责人可用基线
        for (PlanItem it : items) cpmES(it.taskId, byId, preds, esMemo, blockedBase);
        // 反向：以当前排期总工期 makespan 为项目终点，LF = min(后继任务 LS)，LS = LF - 工期
        for (PlanItem it : items) cpmLF(it.taskId, byId, succ, lfMemo, p.makespanMin);
        int crit = 0; double totalSlack = 0;
        for (PlanItem it : items) {
            double es = esMemo.getOrDefault(it.taskId, 0.0);
            double lf = lfMemo.getOrDefault(it.taskId, p.makespanMin);
            double ls = lf - (it.endMin - it.startMin);
            it.earliestStartMin = es;
            it.latestStartMin = ls;
            it.latestEndMin = lf;
            // 列表调度可能因「成员暂不可用」让实际开始晚于 ES，此时按 ES-LS 计算的负浮动记为 0（已无缓冲）
            it.slackMin = Math.max(0, ls - es);
            it.critical = it.slackMin <= EPS;
            if (it.critical) crit++; else totalSlack += it.slackMin;
        }
        p.criticalCount = crit;
        p.totalSlackMin = round1(totalSlack);
        p.bufferMin = p.deadlineInMin == null ? null : round1(p.deadlineInMin - p.makespanMin);

        // ---- 成员负载 ----
        for (Member m : members) {
            double load = 0;
            for (PlanItem it : items) if (it.assigneeId == m.getId()) load += (it.endMin - it.startMin);
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("id", m.getId()); x.put("nickname", m.getNickname()); x.put("role", m.getRole());
            x.put("skills", m.getSkills() == null || m.getSkills().isBlank() ? m.getRole() : m.getSkills());
            x.put("blockedMin", round1(blockedMinutes(m, now)));
            x.put("blockedUntil", m.getBlockedUntil());
            x.put("loadMin", round1(load));
            p.members.add(x);
        }

        // ---- 人话原因 ----
        List<String> rs = new ArrayList<>();
        if (items.isEmpty()) {
            rs.add("还没有纳入排期的任务：创建要求卡时指定负责人、预计工时后才会进入排期。");
        }
        for (Member m : members) {
            double bm = blockedMinutes(m, now);
            if (bm > EPS) rs.add(m.getNickname() + " 暂不可用（还剩约 " + fmt(bm) + " 分钟），这段时间不能给她/他安排任务。");
        }
        for (PlanItem it : items) {
            Member asg = memberById.get(it.assigneeId);
            double bm = blockedMinutes(asg, now);
            if (bm > EPS && it.startMin > EPS && it.startMin + EPS >= bm)
                rs.add("「" + it.title + "」由 " + it.assigneeName + " 负责：受暂不可用影响，最早 " + fmt(bm) + " 分开始 → " + fmt(it.startMin) + "~" + fmt(it.endMin) + " 分。");
        }
        for (int i = 1; i < p.criticalChain.size(); i++) {
            PlanItem ci = byId.get(p.criticalChain.get(i));
            if (ci == null) continue;
            double depEnd = 0;
            for (Long dd : ci.dependsOn) { PlanItem di = byId.get(dd); if (di != null) depEnd = Math.max(depEnd, di.endMin); }
            if (!ci.dependsOn.isEmpty() && ci.startMin <= depEnd + EPS) {
                rs.add("「" + ci.title + "」要等前置任务全部完成才能开始 → " + fmt(ci.startMin) + "~" + fmt(ci.endMin) + " 分。");
            } else {
                rs.add("「" + ci.title + "」要等 " + ci.assigneeName + " 做完上一件事才能开始 → " + fmt(ci.startMin) + "~" + fmt(ci.endMin) + " 分。");
            }
        }
        if (!items.isEmpty()) {
            if (p.criticalChain.size() > 1)
                rs.add("关键链：" + chainTitles(p.criticalChain, byId) + "。");
            if (p.criticalCount > 0)
                rs.add("CPM 分析：关键任务 " + p.criticalCount + " 项（浮动时间 0 分钟），非关键任务合计可浮动 " + fmt(p.totalSlackMin) + " 分钟"
                        + (p.bufferMin == null ? "。" : "；距截止缓冲 " + fmt(Math.max(0, p.bufferMin)) + " 分钟。"));
            if (p.deadlineInMin == null) rs.add("尚未设置截止时间；当前预计 " + fmt(p.makespanMin) + " 分钟完成。");
            else if (p.feasible) rs.add("预计 " + fmt(p.makespanMin) + " 分钟完成，截止 " + fmt(p.deadlineInMin) + " 分钟 → 可按时交付。");
            else rs.add("预计 " + fmt(p.makespanMin) + " 分钟完成，超过截止（" + fmt(p.deadlineInMin) + " 分钟）" + fmt(p.overMin) + " 分钟。");
        }
        p.reasons = rs;
        return p;
    }

    private String chainTitles(List<Long> chain, Map<Long, PlanItem> byId) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < chain.size(); i++) {
            PlanItem x = byId.get(chain.get(i));
            if (i > 0) sb.append(" → ");
            sb.append(x == null ? ("#" + chain.get(i)) : ("「" + x.title + "」"));
        }
        return sb.toString();
    }

    /** CPM 正向递推：任务的最早开始 ES = 所有前置任务（依赖 + 同人资源前置）的 EF 最大值 */
    private double cpmES(Long id, Map<Long, PlanItem> byId, Map<Long, List<Long>> preds,
                         Map<Long, Double> memo, Map<Long, Double> blockedBase) {
        if (memo.containsKey(id)) return memo.get(id);
        double best = 0;
        PlanItem self = byId.get(id);
        if (self != null) best = blockedBase.getOrDefault(self.assigneeId, 0.0);   // 成员暂不可用期间不能排班
        for (Long p : preds.getOrDefault(id, Collections.emptyList())) {
            PlanItem pi = byId.get(p);
            if (pi == null) continue;
            double ef = cpmES(p, byId, preds, memo, blockedBase) + (pi.endMin - pi.startMin);
            best = Math.max(best, ef);
        }
        memo.put(id, best);
        return best;
    }

    /** CPM 反向递推：任务的最晚结束 LF = 所有后继任务（依赖后继 + 同人下一任务）的最晚开始 LS 的最小值 */
    private double cpmLF(Long id, Map<Long, PlanItem> byId, Map<Long, List<Long>> succ, Map<Long, Double> memo, double makespan) {
        if (memo.containsKey(id)) return memo.get(id);
        List<Long> next = succ.getOrDefault(id, Collections.emptyList());
        double best = Double.MAX_VALUE;
        for (Long s : next) {
            PlanItem si = byId.get(s);
            if (si == null) continue;
            double ls = cpmLF(s, byId, succ, memo, makespan) - (si.endMin - si.startMin);
            best = Math.min(best, ls);
        }
        if (best == Double.MAX_VALUE) best = makespan;   // 无后继 → 以项目总工期为 LF
        memo.put(id, best);
        return best;
    }

    private Map<String, Object> scheduleMap(Plan p, Team team, LocalDateTime now) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("now", now.toString());
        m.put("version", team.getScheduleVersion() == null ? 1 : team.getScheduleVersion());
        m.put("deadlineAt", team.getDeadlineAt());
        m.put("deadlineInMin", p.deadlineInMin == null ? null : round1(p.deadlineInMin));
        m.put("feasible", p.feasible);
        m.put("makespanMin", round1(p.makespanMin));
        m.put("overMin", round1(p.overMin));
        List<Map<String, Object>> its = new ArrayList<>();
        for (PlanItem it : p.items) its.add(it.toMap(now));
        m.put("items", its);
        m.put("members", p.members);
        m.put("constraints", p.constraints);
        m.put("criticalChain", p.criticalChain);
        m.put("reasons", p.reasons);
        Map<String, Object> cpm = new LinkedHashMap<>();
        cpm.put("criticalCount", p.criticalCount);
        cpm.put("totalSlackMin", round1(p.totalSlackMin));
        cpm.put("bufferMin", p.bufferMin);
        cpm.put("note", "CPM 关键路径法：前置=依赖+同负责人资源前置；浮动时间=最晚开始-最早开始；关键任务浮动为 0");
        m.put("cpm", cpm);
        return m;
    }

    // ============================================================
    // 4. 对外：查看当前排期
    // ============================================================
    public Map<String, Object> getSchedule(String token) {
        Member me = requireMember(token);
        Team t = requireTeam(me.getTeamId());
        LocalDateTime now = LocalDateTime.now();
        List<Member> members = memberRepo.findByTeamId(t.getId());
        List<TaskCard> tasks = taskRepo.findByTeamIdOrderByIdDesc(t.getId());
        Plan p = compute(t, members, tasks, depMap(t.getId()), null, null, null, now, "cp");
        return ok(scheduleMap(p, t, now));
    }

    // ============================================================
    // 5. 对外：重新排期（返回 当前原因 + 三个备选方案，不改数据）
    // ============================================================
    public Map<String, Object> replan(String token) {
        Member me = requireMember(token);
        Team t = requireTeam(me.getTeamId());
        LocalDateTime now = LocalDateTime.now();
        List<Member> members = memberRepo.findByTeamId(t.getId());
        List<TaskCard> tasks = taskRepo.findByTeamIdOrderByIdDesc(t.getId());
        Map<Long, List<Long>> deps = depMap(t.getId());
        Plan base = compute(t, members, tasks, deps, null, null, null, now, "cp");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("schedule", scheduleMap(base, t, now));
        out.put("reasons", base.reasons);
        out.put("criticalChain", base.criticalChain);
        List<Map<String, Object>> options = new ArrayList<>();
        String advice;
        if (base.items.isEmpty()) {
            advice = "还没有纳入排期的任务：创建要求卡时指定负责人、预计工时即可进入排期。";
        } else if (base.deadlineInMin == null) {
            advice = "尚未设置截止时间：请先设置截止（如 +120 分钟）再重新排期。";
        } else if (base.feasible) {
            advice = "当前排期可按时完成（预计 " + fmt(base.makespanMin) + " 分钟 / 截止 " + fmt(base.deadlineInMin) + " 分钟），无需重排。";
        } else {
            options.add(optionReassign(t, members, tasks, deps, base, now));
            options.add(optionParallel(t, members, tasks, deps, base, now));
            options.add(optionReduce(t, members, tasks, deps, base, now));
            boolean any = false;
            for (Map<String, Object> o : options) if (Boolean.TRUE.equals(o.get("feasible"))) any = true;
            advice = any ? "有可按时完成的备选方案：请组长确认（人工选择）后应用——自动建议本身不会改动任务。"
                         : "没有能在截止前完成的方案：建议顺延截止或增加人手后再排。";
        }
        out.put("options", options);
        out.put("advice", advice);
        return ok(out);
    }

    private Map<String, Object> optBase(String key, String title, Plan p, Team team, LocalDateTime now) {
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("key", key); o.put("title", title);
        o.put("feasible", p.feasible);
        o.put("makespanMin", round1(p.makespanMin));
        o.put("overMin", round1(p.overMin));
        o.put("schedule", scheduleMap(p, team, now));
        return o;
    }
    private Map<String, Object> changeOf(String kind, Long taskId, String title, String display) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("kind", kind); m.put("taskId", taskId); m.put("title", title); m.put("display", display);
        return m;
    }

    /** 方案A：换人——把「负责人暂不可用」的任务改派给具备相同技能、当前可用的成员 */
    private Map<String, Object> optionReassign(Team team, List<Member> members, List<TaskCard> tasks,
                                               Map<Long, List<Long>> deps, Plan base, LocalDateTime now) {
        Map<Long, Member> mb = new HashMap<>();
        for (Member m : members) mb.put(m.getId(), m);
        Map<Long, PlanTask> model = buildModel(team, members, tasks, deps, null, null, null);
        Map<Long, Long> override = new LinkedHashMap<>();
        List<Map<String, Object>> changes = new ArrayList<>();
        List<String> details = new ArrayList<>();
        for (PlanItem it : base.items) {
            Member cur = mb.get(it.assigneeId);
            if (cur == null || blockedMinutes(cur, now) <= EPS) continue;
            PlanTask pt = model.get(it.taskId);
            if (pt == null) continue;
            Member sub = null;
            for (Member m : members) {
                if (m.getId().equals(cur.getId())) continue;
                if (blockedMinutes(m, now) > EPS) continue;
                if (hasSkill(m, pt.skill)) { sub = m; break; }
            }
            if (sub != null) {
                override.put(it.taskId, sub.getId());
                Map<String, Object> ch = changeOf("reassign", it.taskId, it.title, "「" + it.title + "」改派：" + cur.getNickname() + " → " + sub.getNickname());
                ch.put("toMemberId", sub.getId());
                changes.add(ch);
                details.add("「" + it.title + "」改派：" + cur.getNickname() + " → " + sub.getNickname() + "（具备技能「" + pt.skill + "」）");
            } else {
                details.add("「" + it.title + "」需要技能「" + pt.skill + "」：组内只有 " + cur.getNickname() + " 具备，且其暂不可用 → 没有可替换的成员");
            }
        }
        Plan p = compute(team, members, tasks, deps, override.isEmpty() ? null : override, null, null, now, "cp");
        Map<String, Object> o = optBase("reassign", "方案A · 换人（改派负责人）", p, team, now);
        o.put("changes", changes); o.put("details", details);
        String sum;
        if (changes.isEmpty()) {
            sum = "换人不可行：";
            if (details.isEmpty()) sum += "没有因暂不可用而受阻的负责人任务。";
            else sum += String.join("；", details) + "。";
        } else if (p.feasible) {
            sum = "改派 " + changes.size() + " 个任务给可用成员后，预计 " + fmt(p.makespanMin) + " 分钟完成，可按时交付。";
        } else {
            sum = "改派后仍需 " + fmt(p.makespanMin) + " 分钟，仍超 " + fmt(p.overMin) + " 分钟。";
        }
        o.put("summary", sum);
        return o;
    }

    /** 方案B：先做可并行工作——不换人、不压缩，只调整执行顺序，先把不受延期影响的任务推前 */
    private Map<String, Object> optionParallel(Team team, List<Member> members, List<TaskCard> tasks,
                                               Map<Long, List<Long>> deps, Plan base, LocalDateTime now) {
        Plan p = compute(team, members, tasks, deps, null, null, null, now, "parallel");
        Map<Long, PlanItem> by = new LinkedHashMap<>();
        for (PlanItem it : p.items) by.put(it.taskId, it);
        List<String> details = new ArrayList<>();
        List<String> parallel = new ArrayList<>();
        for (PlanItem it : p.items) if (it.startMin <= EPS && it.endMin > EPS) parallel.add(it.title + "（" + it.assigneeName + "）");
        if (!parallel.isEmpty()) details.add("不换人、不压缩：0 分即可并行开工的有 " + String.join("、", parallel));
        String chain = p.criticalChain.isEmpty() ? "" : chainTitles(p.criticalChain, by);
        Map<String, Object> o = optBase("parallel", "方案B · 先做可并行工作（只调执行顺序）", p, team, now);
        o.put("changes", new ArrayList<>());
        o.put("details", details);
        String sum;
        if (p.feasible) {
            sum = "仅调整执行顺序（先做可并行的工作）即可按时完成：预计 " + fmt(p.makespanMin) + " 分钟。";
        } else {
            sum = "并行不可行：不动负责人和工时，只能把能并行的工作提前（" + String.join("、", parallel) + "）；关键链仍是 "
                    + chain + "，预计 " + fmt(p.makespanMin) + " 分钟，超 " + fmt(p.overMin) + " 分钟。";
        }
        o.put("summary", sum);
        return o;
    }

    /** 方案C：缩减范围——放弃可选任务（optional），再压缩关键链上可压缩的工时（minEstimateMin） */
    private Map<String, Object> optionReduce(Team team, List<Member> members, List<TaskCard> tasks,
                                             Map<Long, List<Long>> deps, Plan base, LocalDateTime now) {
        Map<Long, PlanTask> model = buildModel(team, members, tasks, deps, null, null, null);
        Set<Long> hasDependent = new HashSet<>();
        for (Map.Entry<Long, List<Long>> e : deps.entrySet())
            for (Long dd : e.getValue()) if (!Objects.equals(e.getKey(), dd)) hasDependent.add(dd);

        Map<Long, Double> dur = new HashMap<>();
        Set<Long> dropped = new LinkedHashSet<>();
        List<Map<String, Object>> changes = new ArrayList<>();
        List<String> details = new ArrayList<>();

        for (PlanItem it : base.items) {
            if (!it.optional) continue;
            if (hasDependent.contains(it.taskId)) { details.add("可选任务「" + it.title + "」有后置依赖，不能直接放弃"); continue; }
            dropped.add(it.taskId);
            changes.add(changeOf("drop", it.taskId, it.title, "放弃可选任务「" + it.title + "」（省 " + fmt(model.get(it.taskId).duration) + " 分钟）"));
            details.add("放弃可选任务「" + it.title + "」（省 " + fmt(model.get(it.taskId).duration) + " 分钟）");
        }
        Plan p = compute(team, members, tasks, deps, null, null, dropped, now, "cp");
        int guard = 0;
        while (p.deadlineInMin != null && !p.feasible && guard++ < 40) {
            Long pickId = null; double slack = 0; double target = 0;
            for (Long cid : p.criticalChain) {
                PlanTask pt = model.get(cid);
                if (pt == null) continue;
                double cur = dur.getOrDefault(cid, pt.duration);
                double sl = cur - pt.minDuration;
                if (sl > slack + 1e-9) { slack = sl; pickId = cid; target = pt.minDuration; }
            }
            if (pickId == null) break;
            PlanTask pt = model.get(pickId);
            double from = dur.getOrDefault(pickId, pt.duration);
            dur.put(pickId, target);
            Map<String, Object> ch = changeOf("compress", pickId, pt.card.getTitle(), "压缩「" + pt.card.getTitle() + "」：" + fmt(from) + " → " + fmt(target) + " 分钟（精简版）");
            ch.put("fromMin", from); ch.put("toMin", target);
            changes.add(ch);
            details.add("压缩「" + pt.card.getTitle() + "」：" + fmt(from) + " → " + fmt(target) + " 分钟（精简版）");
            p = compute(team, members, tasks, deps, null, dur.isEmpty() ? null : dur, dropped, now, "cp");
        }
        Map<String, Object> o = optBase("reduce", "方案C · 缩减范围（放弃可选项 + 压缩工时）", p, team, now);
        o.put("changes", changes); o.put("details", details);
        String sum;
        if (changes.isEmpty()) {
            sum = "缩减范围不可行：没有可选任务可放弃，关键链上也没有可压缩的工时。";
        } else if (p.feasible) {
            sum = "缩减范围后可按时完成：" + String.join("；", details) + " → 预计 " + fmt(p.makespanMin) + " 分钟（截止 " + fmt(p.deadlineInMin) + " 分钟）。";
        } else {
            sum = "即便缩减范围（" + String.join("；", details) + "），仍需 " + fmt(p.makespanMin) + " 分钟，超 " + fmt(p.overMin) + " 分钟。";
        }
        o.put("summary", sum);
        return o;
    }

    // ============================================================
    // 6. 组长确认并应用方案（人工选择），写回任务 + 决策留痕
    // ============================================================
    @Transactional
    public Map<String, Object> apply(String token, String option, String note, Integer expectedVersion) {
        Member me = requireMember(token);
        if (!Boolean.TRUE.equals(me.getLeader())) throw new IllegalArgumentException("只有组长能确认并应用重排方案");
        if (option == null || !Set.of("reassign", "parallel", "reduce").contains(option.trim()))
            throw new IllegalArgumentException("option 只能是 reassign / parallel / reduce");
        option = option.trim();
        // 并发保护：行锁读取 Team（SELECT ... FOR UPDATE）把并发 apply 串行化，
        // 再与 expectedVersion 比对；过期版本 → 409，不静默覆盖（乐观锁 + 行锁双保险）
        Team t = teamRepo.findByIdForUpdate(me.getTeamId())
                .orElseThrow(() -> new IllegalArgumentException("小组不存在"));
        // 乐观锁：组长确认应用前，排期不能已被其他操作改动（如别人改了截止/成员不可用/另一位组长先应用了方案）
        int curVer = t.getScheduleVersion() == null ? 1 : t.getScheduleVersion();
        if (expectedVersion == null)
            throw new IllegalArgumentException("缺少 expectedVersion（排期版本）：请先 GET /api/schedule 或 /api/schedule/replan 获取最新排期再确认");
        if (!expectedVersion.equals(curVer))
            throw new ScheduleConflictException(curVer, expectedVersion);
        LocalDateTime now = LocalDateTime.now();
        List<Member> members = memberRepo.findByTeamId(t.getId());
        List<TaskCard> tasks = taskRepo.findByTeamIdOrderByIdDesc(t.getId());
        Map<Long, List<Long>> deps = depMap(t.getId());
        Plan before = compute(t, members, tasks, deps, null, null, null, now, "cp");
        if (before.deadlineInMin == null) throw new IllegalArgumentException("尚未设置截止时间，无法应用重排方案");
        if (before.feasible) throw new IllegalArgumentException("当前排期已经可以按时完成，不需要应用重排方案");

        Map<String, Object> chosen;
        if ("reassign".equals(option)) chosen = optionReassign(t, members, tasks, deps, before, now);
        else if ("parallel".equals(option)) chosen = optionParallel(t, members, tasks, deps, before, now);
        else chosen = optionReduce(t, members, tasks, deps, before, now);

        if (!Boolean.TRUE.equals(chosen.get("feasible")))
            throw new IllegalArgumentException("方案「" + chosen.get("title") + "」仍无法按时完成（超 " + chosen.get("overMin") + " 分钟），不能应用，请改选可行方案");

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> changes = (List<Map<String, Object>>) chosen.get("changes");
        if (changes == null) changes = Collections.emptyList();
        for (Map<String, Object> ch : changes) {
            Long tid = Long.valueOf(String.valueOf(ch.get("taskId")));
            TaskCard card = taskRepo.findById(tid).orElseThrow(() -> new IllegalArgumentException("任务不存在：id=" + tid));
            if (!Objects.equals(card.getTeamId(), t.getId())) throw new IllegalArgumentException("任务不属于本组");
            String kind = String.valueOf(ch.get("kind"));
            if ("reassign".equals(kind)) {
                Long to = Long.valueOf(String.valueOf(ch.get("toMemberId")));
                card.setAssigneeId(to);
            } else if ("compress".equals(kind)) {
                card.setEstimateMin((int) Math.round(Double.parseDouble(String.valueOf(ch.get("toMin")))));
            } else if ("drop".equals(kind)) {
                card.setStatus("DROPPED");
            }
            taskRepo.save(card);
        }
        taskRepo.flush();

        Plan after = compute(t, members, taskRepo.findByTeamIdOrderByIdDesc(t.getId()), deps, null, null, null, now, "cp");
        if (!after.feasible) throw new IllegalStateException("应用后仍超时，已回滚（请检查方案变化）");

        ScheduleDecision dec = new ScheduleDecision();
        dec.setTeamId(t.getId());
        dec.setOptionKey(option);
        dec.setOptionTitle(String.valueOf(chosen.get("title")));
        dec.setNote(note == null ? "" : note.trim());
        dec.setActorId(me.getId()); dec.setActorName(me.getNickname());
        dec.setBeforeJson(writeJson(scheduleMap(before, t, now)));
        dec.setAfterJson(writeJson(scheduleMap(after, t, now)));
        decisionRepo.save(dec);
        int newVer = curVer + 1;
        t.setScheduleVersion(newVer);          // 应用成功 → 版本 +1（旧版本请求随之失效）
        teamRepo.save(t);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("decisionId", dec.getId());
        out.put("version", newVer);
        out.put("option", option);
        out.put("optionTitle", chosen.get("title"));
        out.put("note", dec.getNote());
        out.put("actor", me.getNickname());
        out.put("appliedChanges", changes);
        out.put("before", scheduleMap(before, t, now));
        out.put("after", scheduleMap(after, t, now));
        return ok(out);
    }

    public Map<String, Object> decisions(String token) {
        Member me = requireMember(token);
        List<Map<String, Object>> out = new ArrayList<>();
        for (ScheduleDecision d : decisionRepo.findByTeamIdOrderByIdDesc(me.getTeamId())) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", d.getId());
            m.put("option", d.getOptionKey());
            m.put("optionTitle", d.getOptionTitle());
            m.put("note", d.getNote());
            m.put("actor", d.getActorName());
            m.put("createdAt", d.getCreatedAt());
            m.put("before", readJson(d.getBeforeJson()));
            m.put("after", readJson(d.getAfterJson()));
            out.add(m);
        }
        return ok(out);
    }
    private String writeJson(Object o) {
        try { return json.writeValueAsString(o); } catch (Exception e) { return "{}"; }
    }
    private Object readJson(String s) {
        if (s == null || s.isBlank()) return null;
        try { return json.readValue(s, Map.class); } catch (Exception e) { return s; }
    }
}
