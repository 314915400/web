package com.example.gamejam.controller;

import com.example.gamejam.service.GameJamService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * GameJam 交付系统 · REST 接口入口
 * 所有接口统一返回 {success:true, data:...} 或 {success:false, message:...}
 * 身份靠加入小组时下发的 token（前端存 localStorage，请求头 X-Token 传入）
 */
@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api")
public class GameJamController {

    private final GameJamService svc;
    public GameJamController(GameJamService svc) { this.svc = svc; }

    /** 统一异常处理：把业务校验信息返回给前端 */
    @ExceptionHandler({IllegalArgumentException.class, IllegalStateException.class})
    public ResponseEntity<Map<String, Object>> handle(RuntimeException e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("success", false); m.put("message", e.getMessage());
        return ResponseEntity.badRequest().body(m);
    }

    private String tk(@RequestHeader(value = "X-Token", required = false) String token) { return token; }

    // ---- 1. 小组与成员 ----
    @PostMapping("/team/create")
    public Object createTeam(@RequestBody Map<String, String> b) {
        return svc.createTeam(b.get("name"), b.get("password"), b.get("description"),
                              b.get("leaderName"), b.get("role"), b.get("note"), b.get("skills"));
    }
    @PostMapping("/team/join")
    public Object joinTeam(@RequestBody Map<String, String> b) {
        return svc.joinTeam(b.get("name"), b.get("password"), b.get("nickname"),
                            b.get("role"), b.get("note"), b.get("skills"));
    }
    @GetMapping("/team/info")
    public Object teamInfo(@RequestHeader(value = "X-Token", required = false) String t) { return svc.teamInfo(t); }
    @PostMapping("/team/phase")
    public Object setPhase(@RequestHeader(value = "X-Token", required = false) String t, @RequestBody Map<String, String> b) {
        return svc.setPhase(t, b.get("phase"));
    }

    // ---- 2. 头脑风暴 ----
    @PostMapping("/ideas")
    public Object createIdea(@RequestHeader(value = "X-Token", required = false) String t, @RequestBody Map<String, String> b) {
        return svc.createIdea(t, b.get("summary"), b.get("detail"), b.get("refImage"));
    }
    @GetMapping("/ideas")
    public Object listIdeas(@RequestHeader(value = "X-Token", required = false) String t) { return svc.listIdeas(t); }
    @PutMapping("/ideas/{id}")
    public Object updateIdea(@RequestHeader(value = "X-Token", required = false) String t,
                             @PathVariable Long id, @RequestBody Map<String, String> b) {
        return svc.updateIdea(t, id, b.get("summary"), b.get("detail"), b.get("refImage"));
    }
    @GetMapping("/ideas/{id}/comments")
    public Object listComments(@RequestHeader(value = "X-Token", required = false) String t, @PathVariable Long id) {
        return svc.listComments(t, id);
    }
    @PostMapping("/ideas/{id}/comments")
    public Object commentIdea(@RequestHeader(value = "X-Token", required = false) String t,
                              @PathVariable Long id, @RequestBody Map<String, Object> b) {
        Long parentId = b.get("parentId") == null ? null : Long.valueOf(b.get("parentId").toString());
        return svc.commentIdea(t, id, String.valueOf(b.get("content")), parentId);
    }
    /** 卡片滑动表态：右滑 LIKE（喜欢）/ 左滑 PASS（不喜欢）。body {action:"LIKE"|"PASS"} */
    @PostMapping("/ideas/{id}/react")
    public Object react(@RequestHeader(value = "X-Token", required = false) String t,
                        @PathVariable Long id, @RequestBody Map<String, String> b) {
        return svc.react(t, id, b.get("action"));
    }

    // ---- 3. 投票 ----
    @PostMapping("/ideas/{id}/vote")
    public Object vote(@RequestHeader(value = "X-Token", required = false) String t, @PathVariable Long id) {
        return svc.vote(t, id);
    }
    @PostMapping("/vote/settle")
    public Object settleVote(@RequestHeader(value = "X-Token", required = false) String t) { return svc.settleVote(t); }

    // ---- 4. 要求卡片与交付 ----
    @PostMapping("/tasks")
    public Object createTask(@RequestHeader(value = "X-Token", required = false) String t, @RequestBody Map<String, Object> b) {
        Long assigneeId = b.get("assigneeId") == null ? null : Long.valueOf(String.valueOf(b.get("assigneeId")));
        Integer estimateMin = b.get("estimateMin") == null ? null : Integer.valueOf(String.valueOf(b.get("estimateMin")));
        Integer minEstimateMin = b.get("minEstimateMin") == null ? null : Integer.valueOf(String.valueOf(b.get("minEstimateMin")));
        Boolean optional = b.get("optional") == null ? null : Boolean.valueOf(String.valueOf(b.get("optional")));
        String skill = b.get("skill") == null ? null : String.valueOf(b.get("skill"));
        List<Long> dependsOn = null;
        Object depObj = b.get("dependsOn");
        if (depObj instanceof List<?> list) {
            dependsOn = new ArrayList<>();
            for (Object o : list) if (o != null) dependsOn.add(Long.valueOf(String.valueOf(o)));
        }
        return svc.createTaskCard(t, str(b.get("role")), str(b.get("title")), str(b.get("params")), str(b.get("allowedTypes")),
                assigneeId, estimateMin, minEstimateMin, optional, skill, dependsOn);
    }

    private static String str(Object o) { return o == null ? null : String.valueOf(o); }
    @GetMapping("/tasks")
    public Object listTasks(@RequestHeader(value = "X-Token", required = false) String t,
                            @RequestParam(required = false) String role) { return svc.listTaskCards(t, role); }
    @PostMapping("/tasks/{id}/deliver")
    public Object deliver(@RequestHeader(value = "X-Token", required = false) String t,
                          @PathVariable Long id, @RequestParam("file") MultipartFile file,
                          @RequestParam(required = false) String note) {
        return svc.deliver(t, id, file, note);
    }
    @PostMapping("/deliveries/{id}/review")
    public Object reviewDelivery(@RequestHeader(value = "X-Token", required = false) String t,
                                 @PathVariable Long id, @RequestBody Map<String, Object> b) {
        return svc.reviewDelivery(t, id,
                b.get("status") == null ? null : String.valueOf(b.get("status")),
                b.get("note") == null ? null : String.valueOf(b.get("note")));
    }
    @GetMapping("/export")
    public Object exportArchive(@RequestHeader(value = "X-Token", required = false) String t) { return svc.exportArchive(t); }
    @GetMapping("/gallery")
    public Object gallery(@RequestHeader(value = "X-Token", required = false) String t,
                          @RequestParam(required = false) String role) { return svc.listGallery(t, role); }

    // ---- 5. 主页面精选与聚合 ----
    @PostMapping("/featured/design-doc")
    public Object setDesignDoc(@RequestHeader(value = "X-Token", required = false) String t, @RequestBody Map<String, Object> b) {
        return svc.setFeaturedDesignDoc(t, Long.valueOf(b.get("deliveryId").toString()));
    }
    @PostMapping("/featured/art-bg")
    public Object addArtBg(@RequestHeader(value = "X-Token", required = false) String t, @RequestBody Map<String, Object> b) {
        return svc.addFeaturedArtBg(t, Long.valueOf(b.get("deliveryId").toString()));
    }
    @DeleteMapping("/featured/art-bg/{deliveryId}")
    public Object removeArtBg(@RequestHeader(value = "X-Token", required = false) String t, @PathVariable Long deliveryId) {
        return svc.removeFeaturedArtBg(t, deliveryId);
    }
    @GetMapping("/main")
    public Object mainPage(@RequestHeader(value = "X-Token", required = false) String t) { return svc.mainPage(t); }

    // ---- 6. 通知与统计 ----
    @GetMapping("/notifications")
    public Object notifications(@RequestHeader(value = "X-Token", required = false) String t) { return svc.listNotifications(t); }
    @PostMapping("/notifications/read")
    public Object readNotifications(@RequestHeader(value = "X-Token", required = false) String t) { return svc.markNotificationsRead(t); }
    @GetMapping("/stats")
    public Object stats(@RequestHeader(value = "X-Token", required = false) String t) { return svc.stats(t); }
}
