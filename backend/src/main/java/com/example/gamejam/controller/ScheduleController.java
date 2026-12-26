package com.example.gamejam.controller;

import com.example.gamejam.exception.ScheduleConflictException;
import com.example.gamejam.service.ScheduleService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 限时排期与重排接口：
 *  POST /api/schedule/deadline   组长设置截止时间（minutesFromNow 分钟或 at ISO 时间）
 *  POST /api/schedule/block      组长设置某成员暂不可用（minutes 分钟后恢复；0 清除）
 *  GET  /api/schedule            当前排期（依赖/互斥/可用性/截止约束检查 + 关键链 + 原因）
 *  POST /api/schedule/replan     重新排期：返回当前问题原因 + 三个备选方案（换人/并行/缩减范围）
 *  POST /api/schedule/apply      组长确认应用某方案（人工选择 → 写回任务 + 决策留痕）
 *  GET  /api/schedule/decisions  重排决策历史（延期前后排期快照）
 */
@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api/schedule")
public class ScheduleController {

    private final ScheduleService svc;
    public ScheduleController(ScheduleService svc) { this.svc = svc; }

    @ExceptionHandler({IllegalArgumentException.class, IllegalStateException.class})
    public ResponseEntity<Map<String, Object>> handle(RuntimeException e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("success", false); m.put("message", e.getMessage());
        return ResponseEntity.badRequest().body(m);
    }

    /** 排期版本冲突（乐观锁）：HTTP 409 + 当前版本号，提示刷新重试 */
    @ExceptionHandler(ScheduleConflictException.class)
    public ResponseEntity<Map<String, Object>> handleConflict(ScheduleConflictException e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("success", false); m.put("code", "SCHEDULE_VERSION_CONFLICT");
        m.put("message", e.getMessage()); m.put("currentVersion", e.getCurrentVersion());
        return ResponseEntity.status(HttpStatus.CONFLICT).body(m);
    }

    @PostMapping("/deadline")
    public Object deadline(@RequestHeader(value = "X-Token", required = false) String t,
                           @RequestBody(required = false) Map<String, Object> b) {
        if (b == null) b = Collections.emptyMap();
        return svc.setDeadline(t, b.get("minutesFromNow"), b.get("at") == null ? null : String.valueOf(b.get("at")));
    }

    @PostMapping("/block")
    public Object block(@RequestHeader(value = "X-Token", required = false) String t, @RequestBody Map<String, Object> b) {
        Object mid = b.get("memberId");
        if (mid == null) throw new IllegalArgumentException("请提供 memberId");
        Long memberId = Long.valueOf(String.valueOf(mid));
        return svc.setBlocked(t, memberId, b.get("minutes"), b.get("reason") == null ? null : String.valueOf(b.get("reason")));
    }

    @GetMapping
    public Object schedule(@RequestHeader(value = "X-Token", required = false) String t) { return svc.getSchedule(t); }

    @PostMapping("/replan")
    public Object replan(@RequestHeader(value = "X-Token", required = false) String t) { return svc.replan(t); }

    @PostMapping("/apply")
    public Object apply(@RequestHeader(value = "X-Token", required = false) String t, @RequestBody Map<String, Object> b) {
        Integer expectedVersion = b.get("expectedVersion") == null ? null : Integer.valueOf(String.valueOf(b.get("expectedVersion")));
        return svc.apply(t, b.get("option") == null ? null : String.valueOf(b.get("option")),
                         b.get("note") == null ? null : String.valueOf(b.get("note")), expectedVersion);
    }

    @GetMapping("/decisions")
    public Object decisions(@RequestHeader(value = "X-Token", required = false) String t) { return svc.decisions(t); }
}
