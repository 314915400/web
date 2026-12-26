package com.example.gamejam.exception;

/**
 * 排期并发冲突：组长确认应用时携带的 expectedVersion 与当前 team.scheduleVersion 不一致
 * （别人刚改过截止/成员可用性/先应用了方案）。HTTP 409，提示刷新后重试。
 */
public class ScheduleConflictException extends RuntimeException {
    private final Integer currentVersion;
    private final Integer expectedVersion;

    public ScheduleConflictException(Integer currentVersion, Integer expectedVersion) {
        super("排期已被更新（你基于版本 " + expectedVersion + "，当前版本 " + currentVersion + "），请刷新排期后重试");
        this.currentVersion = currentVersion;
        this.expectedVersion = expectedVersion;
    }
    public Integer getCurrentVersion() { return currentVersion; }
    public Integer getExpectedVersion() { return expectedVersion; }
}
