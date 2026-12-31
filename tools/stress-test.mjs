#!/usr/bin/env node
/**
 * concurrency / stress test · 并发一致性验证（Node 22 零依赖）
 * 针对真实运行中的 SpringBoot + MySQL（默认已跑过 acceptance.mjs 的种子数据）：
 *   TS01 同一成员并发投同一张卡 12 次 → 仅 1 次成功（应用层预检 + DB 唯一约束兜底），票数只 +1
 *   TS02 8 个组长会话并发确认应用同一排期方案 → 仅 1 次成功，其余 7 次 HTTP 409 + SCHEDULE_VERSION_CONFLICT（乐观锁）
 * 产出：docs/acceptance/concurrency-evidence.json
 * 用法：node tools/stress-test.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = (process.env.API_BASE || 'http://localhost:8080').replace(/\/$/, '');
const OUT = path.join(ROOT, 'docs', 'acceptance');
const TEAM = '第9组-影子农场';
const PWD = 'jam2026';

async function http(method, p, { token, body } = {}) {
  const headers = {};
  let payload;
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  if (token) headers['X-Token'] = token;
  const res = await fetch(API + p, { method, headers, body: payload });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* ignore */ }
  return { status: res.status, json };
}

const results = [];
function record(id, name, expected, actual, pass) {
  results.push({ id, name, expected, actual, pass });
  console.log(`${pass ? '[PASS]' : '[FAIL]'} ${id} ${name} — ${actual}`);
}

async function main() {
  // 登录组员（同名登回原身份）
  const tokens = {};
  for (const [nick, role] of [['周柏至', '策划'], ['陈晨', '策划'], ['赵敏', '美术']]) {
    const r = await http('POST', '/api/team/join', { body: { name: TEAM, password: PWD, nickname: nick, role } });
    if (!r.json?.success) throw new Error(`加入失败 ${nick}: ${JSON.stringify(r.json)}`);
    tokens[nick] = r.json.data.member.token;
  }
  const leader = tokens['周柏至'];

  // ---------------- TS01 并发投票防重 ----------------
  await http('POST', '/api/team/phase', { token: leader, body: { phase: 'voting' } });
  const ideasRes = await http('GET', '/api/ideas', { token: tokens['陈晨'] });
  const ideas = ideasRes.json.data.items || ideasRes.json.data;
  // 选一张「陈晨没投过」的卡（陈晨在 acceptance 中只投了主创意，这里选历史票数最低的那张）
  const target = [...ideas].sort((a, b) => (a.votes || 0) - (b.votes || 0))[0];
  const beforeVotes = target.votes || 0;
  const N1 = 12;
  const voteResults = await Promise.all(Array.from({ length: N1 }, () =>
    http('POST', `/api/ideas/${target.id}/vote`, { token: tokens['陈晨'], body: {} })));
  const voteOk = voteResults.filter(r => r.status === 200 && r.json?.success).length;
  const voteRejected = voteResults.filter(r => r.status === 400).length;
  const afterIdeas = (await http('GET', '/api/ideas', { token: tokens['陈晨'] })).json.data;
  const afterList = afterIdeas.items || afterIdeas;
  const afterVotes = (afterList.find(i => i.id === target.id) || {}).votes;
  record('TS01', `同一成员并发投同一张卡 ${N1} 次（votes: ${beforeVotes} → ${afterVotes}）`,
    `仅 1 次 200 成功、${N1 - 1} 次 400「你已经投过这张卡了」，票数只 +1`,
    `200×${voteOk}、400×${voteRejected}、票数增量 ${afterVotes - beforeVotes}`,
    voteOk === 1 && voteRejected === N1 - 1 && afterVotes - beforeVotes === 1);
  await http('POST', '/api/team/phase', { token: leader, body: { phase: 'delivery' } });

  // ---------------- TS02 并发确认排期：乐观锁 409 ----------------
  await http('POST', '/api/schedule/deadline', { token: leader, body: { minutesFromNow: 120 } });
  const info = (await http('GET', '/api/team/info', { token: leader })).json.data;
  const li = info.members.find(m => m.nickname === '李明');
  await http('POST', '/api/schedule/block', { token: leader, body: { memberId: li.id, minutes: 60, reason: '并发压测：李明（程序）暂不可用 60 分钟' } });
  const rp = await http('POST', '/api/schedule/replan', { token: leader, body: {} });
  const options = rp.json?.data?.options || [];
  const feasible = options.find(o => o.feasible) || options[0];
  const version = rp.json?.data?.schedule?.version;
  if (!feasible || version == null) throw new Error('重排没有给出可应用方案或版本号：' + JSON.stringify(rp.json?.data?.advice));
  const beforeDec = (await http('GET', '/api/schedule/decisions', { token: leader })).json.data || [];
  const N2 = 8;
  const applyResults = await Promise.all(Array.from({ length: N2 }, (_, i) =>
    http('POST', '/api/schedule/apply', {
      token: leader,
      body: { option: feasible.key, note: `并发压测第 ${i + 1} 个会话确认：${feasible.title}`, expectedVersion: version }
    })));
  const ok = applyResults.filter(r => r.status === 200 && r.json?.success).length;
  const conflicts = applyResults.filter(r => r.status === 409 && r.json?.code === 'SCHEDULE_VERSION_CONFLICT').length;
  const afterDec = (await http('GET', '/api/schedule/decisions', { token: leader })).json.data || [];
  const sample409 = applyResults.find(r => r.status === 409);
  record('TS02', `组长 ${N2} 个并发会话用同一 expectedVersion=${version} 确认应用同一方案（${feasible.key}）`,
    `仅 1 次 200 成功，其余 ${N2 - 1} 次 HTTP 409 + code=SCHEDULE_VERSION_CONFLICT（带 currentVersion）；决策表只新增 1 条`,
    `200×${ok}、409×${conflicts}、决策 ${beforeDec.length} → ${afterDec.length}、409示例 currentVersion=${sample409?.json?.currentVersion}`,
    ok === 1 && conflicts === N2 - 1 && afterDec.length - beforeDec.length === 1);

  const out = {
    title: 'GameJam 交付系统 · 并发一致性压测证据',
    generatedAt: new Date().toISOString(),
    baseUrl: API,
    environment: 'Spring Boot 3.3.4 + MySQL 8.4（真实接口并发请求，非模拟）',
    totals: { cases: results.length, passed: results.filter(r => r.pass).length },
    cases: results,
    detail: {
      vote: { ideaId: target.id, beforeVotes, afterVotes, statuses: voteResults.map(r => r.status) },
      schedule: {
        option: feasible.key, expectedVersion: version,
        statuses: applyResults.map(r => r.status),
        conflictSample: sample409 ? sample409.json : null,
        decisionsBefore: beforeDec.length, decisionsAfter: afterDec.length
      }
    }
  };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'concurrency-evidence.json'), JSON.stringify(out, null, 2));
  console.log(`\n============ 并发一致性压测：${out.totals.passed}/${out.totals.cases} 通过 ============`);
  if (out.totals.passed !== out.totals.cases) process.exitCode = 1;
}

main().catch(e => { console.error('压测脚本异常：', e); process.exitCode = 1; });
