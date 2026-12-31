#!/usr/bin/env node
/**
 * GameJam 交付系统 · 逐条验收证据生成器
 * ------------------------------------------------------------
 * 作用：对着真实运行的后端（SpringBoot + MySQL）从空库完整走一遍业务，
 *      逐条记录「请求 / 预期 / 实际 / 结论」，生成 docs/acceptance 下的证据文件。
 * 用法：
 *     node tools/acceptance.mjs
 * 环境变量：
 *     API_BASE=http://localhost:8080    （后端地址，默认本机8080）
 *     EVIDENCE_DIR=docs/acceptance      （证据输出目录）
 * 前置：数据库为空库（脚本会用「第9组-影子农场」组名，重复运行请先清空/重建库）。
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.env.REPO_ROOT || process.cwd();
const API = (process.env.API_BASE || 'http://localhost:8080').replace(/\/$/, '');
const OUT = path.resolve(ROOT, process.env.EVIDENCE_DIR || 'docs/acceptance');
const RAW = path.join(OUT, 'raw');
fs.mkdirSync(RAW, { recursive: true });

const TEAM = '第9组-影子农场';
const PWD = 'jam2026';

// ------------------------------------------------------------
// 接口 → 控制器代码位置（证据「匹配到 Java 业务接口」的凭据）
// ------------------------------------------------------------
const META = {
  'POST /api/team/create': ['controller/GameJamController.java', 'GameJamController#createTeam'],
  'POST /api/team/join': ['controller/GameJamController.java', 'GameJamController#joinTeam'],
  'GET /api/team/info': ['controller/GameJamController.java', 'GameJamController#teamInfo'],
  'POST /api/team/phase': ['controller/GameJamController.java', 'GameJamController#setPhase'],
  'POST /api/ideas': ['controller/GameJamController.java', 'GameJamController#createIdea'],
  'GET /api/ideas': ['controller/GameJamController.java', 'GameJamController#listIdeas'],
  'PUT /api/ideas/{id}': ['controller/GameJamController.java', 'GameJamController#updateIdea'],
  'GET /api/ideas/{id}/comments': ['controller/GameJamController.java', 'GameJamController#listComments'],
  'POST /api/ideas/{id}/comments': ['controller/GameJamController.java', 'GameJamController#commentIdea'],
  'POST /api/ideas/{id}/react': ['controller/GameJamController.java', 'GameJamController#react'],
  'POST /api/ideas/{id}/vote': ['controller/GameJamController.java', 'GameJamController#vote'],
  'POST /api/vote/settle': ['controller/GameJamController.java', 'GameJamController#settleVote'],
  'POST /api/tasks': ['controller/GameJamController.java', 'GameJamController#createTask'],
  'GET /api/tasks': ['controller/GameJamController.java', 'GameJamController#listTasks'],
  'POST /api/tasks/{id}/deliver': ['controller/GameJamController.java', 'GameJamController#deliver'],
  'GET /api/gallery': ['controller/GameJamController.java', 'GameJamController#gallery'],
  'POST /api/featured/design-doc': ['controller/GameJamController.java', 'GameJamController#setDesignDoc'],
  'POST /api/featured/art-bg': ['controller/GameJamController.java', 'GameJamController#addArtBg'],
  'DELETE /api/featured/art-bg/{deliveryId}': ['controller/GameJamController.java', 'GameJamController#removeArtBg'],
  'GET /api/main': ['controller/GameJamController.java', 'GameJamController#mainPage'],
  'GET /api/notifications': ['controller/GameJamController.java', 'GameJamController#notifications'],
  'POST /api/notifications/read': ['controller/GameJamController.java', 'GameJamController#readNotifications'],
  'GET /api/stats': ['controller/GameJamController.java', 'GameJamController#stats'],
  'POST /api/deliveries/{id}/review': ['controller/GameJamController.java', 'GameJamController#reviewDelivery'],
  'GET /api/export': ['controller/GameJamController.java', 'GameJamController#exportArchive'],
  'POST /api/schedule/deadline': ['controller/ScheduleController.java', 'ScheduleController#deadline → ScheduleService#setDeadline'],
  'POST /api/schedule/block': ['controller/ScheduleController.java', 'ScheduleController#block → ScheduleService#setBlocked'],
  'GET /api/schedule': ['controller/ScheduleController.java', 'ScheduleController#schedule → ScheduleService#getSchedule'],
  'POST /api/schedule/replan': ['controller/ScheduleController.java', 'ScheduleController#replan → ScheduleService#replan'],
  'POST /api/schedule/apply': ['controller/ScheduleController.java', 'ScheduleController#apply → ScheduleService#apply'],
  'GET /api/schedule/decisions': ['controller/ScheduleController.java', 'ScheduleController#decisions → ScheduleService#decisions'],
};

// ------------------------------------------------------------
// 基础：记录、脱敏、HTTP、步骤
// ------------------------------------------------------------
let seq = 0;
const records = [];
const failures = [];
const tokens = new Map();   // token → 成员昵称（只用于脱敏显示）

function ck(cond, detail = '') { return { pass: !!cond, detail: String(detail || '') }; }
function redactString(s) {
  let out = s;
  for (const [tk, name] of tokens) if (tk && out.includes(tk)) out = out.split(tk).join(`<${name}-token>`);
  return out;
}
function redactDeep(v) {
  return JSON.parse(JSON.stringify(v, (k, val) => (typeof val === 'string' ? redactString(val) : val)));
}

async function http(method, pathname, { token, body, form } = {}) {
  const headers = {};
  let payload;
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  if (form) payload = form.body;
  if (token) headers['X-Token'] = token;
  const res = await fetch(API + pathname, { method, headers, body: payload });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-json */ }
  return { status: res.status, json, text };
}

async function step(def) {
  const { name, endpoint, role, token, method, path: p, body, form, expectedStatus, expect, check } = def;
  const r = await http(method, p, { token, body, form });
  let res;
  if (r.status !== expectedStatus) res = { pass: false, detail: `预期 HTTP ${expectedStatus}，实际 ${r.status}` };
  else if (check) { try { res = check(r) || { pass: false, detail: 'check 无返回值' }; } catch (e) { res = { pass: false, detail: 'check 异常: ' + e.message }; } }
  else res = { pass: true, detail: '' };

  seq++;
  const [srcFile, handler] = META[endpoint] || ['—', '—'];
  const rec = {
    id: seq,
    name,
    endpoint,
    javaSource: srcFile,
    handler,
    request: {
      method,
      path: p,
      auth: role || '—',
      headers: token ? { 'X-Token': '<token>' } : {},
      body: form ? { multipart: true, file: form.fileInfo, note: form.note } : (body === undefined ? null : body),
    },
    expected: { httpStatus: expectedStatus, assertion: expect || '' },
    actual: { httpStatus: r.status, body: r.json !== null ? r.json : r.text.slice(0, 600) },
    pass: !!res.pass,
    failReason: res.pass ? '' : res.detail,
  };
  records.push(rec);
  if (!rec.pass) failures.push(rec);
  r.pass = rec.pass;
  return r;
}

// 从仓库内已有交付文件（backend/uploads）取真实文件内容，按指定扩展名上传
function makeFile(ext, displayName, note) {
  const dir = path.join(ROOT, 'backend', 'uploads');
  const src = fs.readdirSync(dir).find((f) => f.toLowerCase().endsWith(ext));
  if (!src) throw new Error('backend/uploads 里找不到样例文件：' + ext);
  const buf = fs.readFileSync(path.join(dir, src));
  const fd = new FormData();
  fd.append('file', new Blob([buf]), displayName);
  fd.append('note', note || '');
  return { body: fd, fileInfo: `${displayName}（${buf.length} bytes）`, note: note || '', ext };
}

const fmt = (v) => (typeof v === 'number' ? v : v == null ? '—' : v);
const list = (arr) => (arr || []).map((x) => x.title || x.summary || x.fileName || x.nickname || x.name || x.content || String(x)).join('、');

// ============================================================
// 验收场景
// ============================================================
const T = {};      // 成员 token
const M = {};      // 成员 memberId
const captured = {}; // 留作排期专项证据

const run = async () => {
  // 探活
  const probe = await fetch(API + '/index.html').catch(() => null);
  if (!probe || !probe.ok) throw new Error('后端不可达：' + API + '（请先启动 SpringBoot）');

  // ------------------------------------------------------------
  // 一、小组与成员（组名+可选密码，加入选职责+备注+技能）
  // ------------------------------------------------------------
  let r = await step({
    name: '组长创建小组（带密码）', endpoint: 'POST /api/team/create', role: '周柏至（创建组长）',
    method: 'POST', path: '/api/team/create',
    body: { name: TEAM, password: PWD, description: '48h GameJam · 主题「影子」', leaderName: '周柏至', role: '策划', note: '组长 / 玩法策划', skills: '策划,整合' },
    expectedStatus: 200, expect: 'success=true，返回 team.id 与组长 token，leader=true',
    check: (r) => ck(r.json.success && r.json.data.team.id > 0 && !!r.json.data.member.token && r.json.data.member.leader === true, 'teamId=' + r.json.data.team.id),
  });
  if (!r.json || !r.json.success) throw new Error('创建小组失败：' + r.text);
  const teamId = r.json.data.team.id;
  T.leader = r.json.data.member.token; M.leader = r.json.data.member.id;
  tokens.set(T.leader, '周柏至');

  await step({
    name: '错误密码加入被拒', endpoint: 'POST /api/team/join', role: '访客（未入组）',
    method: 'POST', path: '/api/team/join', body: { name: TEAM, password: 'wrong-password', nickname: '路人甲', role: '程序' },
    expectedStatus: 400, expect: 'success=false，message 含「小组密码不正确」',
    check: (r) => ck(r.json.success === false && /密码/.test(r.json.message), r.json.message),
  });

  const joinDefs = [
    ['李明', '程序', '程序', 'Unity / Java 程序', 'li'],
    ['王芳', '音乐', '音乐', '作曲 / 音效', 'wang'],
    ['赵敏', '美术', '美术,素材', '原画 / 素材绘制（唯一会做素材）', 'zhao'],
    ['陈晨', '策划', '策划,文案', '关卡 / 文案', 'chen'],
  ];
  for (const [nickname, role, skills, note, key] of joinDefs) {
    const rr = await step({
      name: `组员加入并挑选职责：${nickname}（${role}，技能 ${skills}）`, endpoint: 'POST /api/team/join', role: `组员 ${nickname}`,
      method: 'POST', path: '/api/team/join', body: { name: TEAM, password: PWD, nickname, role, note, skills },
      expectedStatus: 200, expect: 'success=true，member.role 与 skills 正确，返回 token',
      check: (x) => ck(x.json.success && x.json.data.member.role === role && x.json.data.member.skills === skills, 'memberId=' + x.json.data.member.id),
    });
    T[key] = rr.json.data.member.token; M[key] = rr.json.data.member.id;
    tokens.set(T[key], nickname);
  }

  await step({
    name: '查看小组信息（5 名成员，成员列表不泄露 token/anonCode）', endpoint: 'GET /api/team/info', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/team/info', expectedStatus: 200,
    expect: 'members 共 5 人，每项含 nickname/role/skills，不含 token 与 anonCode',
    check: (r) => ck(r.json.success && r.json.data.members.length === 5 && r.json.data.members.every((m) => m.token === undefined && m.anonCode === undefined && !!m.skills), 'members=' + r.json.data.members.length),
  });

  // ------------------------------------------------------------
  // 二、头脑风暴：匿名创意卡、意见/回复/通知、修改权限
  // ------------------------------------------------------------
  const ideas = [
    ['leader', '影子农场：种植物长出影子，剪影变道具', '白天种植物，夜晚把影子剪下来当种子，长出新的影子植物；5 章 30 关；手绘紫黄剪纸风。'],
    ['li', '像素地牢 Run：随机地牢跑酷', '每局随机生成地牢，收集影子碎片升级技能，越跑越快。'],
    ['wang', '节拍花园：节奏养成', '跟着 BGM 的节拍点击，花开得越准长得越快。'],
    ['zhao', '纸上王国：折纸解谜', '把现实场景折成纸模来解谜，手工艺质感 + 光影机关。'],
  ];
  const I = {};
  for (const [key, summary, detail] of ideas) {
    const rr = await step({
      name: `制作匿名创意卡：${summary.slice(0, 12)}…`, endpoint: 'POST /api/ideas', role: key, token: T[key],
      method: 'POST', path: '/api/ideas', body: { summary, detail, refImage: '' }, expectedStatus: 200,
      expect: '创建成功；卡片只存匿名编号（authorAnonCode），不存 memberId（不记名）',
      check: (x) => ck(x.json.success && x.json.data.id > 0 && !('memberId' in x.json.data), 'ideaId=' + x.json.data.id),
    });
    I[key] = rr.json.data.id;
  }

  await step({
    name: '查看全部创意卡（匿名）：仅 mine 标记自己那张', endpoint: 'GET /api/ideas', role: '王芳（音乐）', token: T.wang,
    method: 'GET', path: '/api/ideas', expectedStatus: 200,
    expect: '返回 4 张卡；含 votes/likes/myReaction/commentCount/mine；不含作者身份字段',
    check: (r) => ck(Array.isArray(r.json.data) && r.json.data.length === 4
      && r.json.data.filter((i) => i.mine).length === 1
      && r.json.data.every((i) => i.authorAnonCode === undefined && i.authorId === undefined)
      && r.json.data.every((i) => typeof i.likes === 'number' && 'myReaction' in i), 'cards=' + r.json.data.length),
  });

  await step({
    name: '制作者修改自己的创意卡', endpoint: 'PUT /api/ideas/{id}', role: '周柏至（制作者）', token: T.leader,
    method: 'PUT', path: `/api/ideas/${I.leader}`,
    body: { summary: '影子农场：种植物长出影子，剪影变道具（已修订）', detail: '白天种植物，夜晚剪影；影子成长改为 S 曲线；5 章 30 关。' },
    expectedStatus: 200, expect: 'success=true，summary 已更新',
    check: (r) => ck(r.json.success && r.json.data.summary.includes('已修订'), r.json.data.summary),
  });
  await step({
    name: '非制作者修改他人创意卡被拒', endpoint: 'PUT /api/ideas/{id}', role: '李明（非制作者）', token: T.li,
    method: 'PUT', path: `/api/ideas/${I.leader}`, body: { summary: '被篡改' }, expectedStatus: 400,
    expect: 'success=false，message 含「只有该创意卡的制作者…能修改」',
    check: (r) => ck(r.json.success === false && /制作者/.test(r.json.message), r.json.message),
  });

  await step({
    name: '查看某卡的意见列表（初始为空）', endpoint: 'GET /api/ideas/{id}/comments', role: '李明（程序）', token: T.li,
    method: 'GET', path: `/api/ideas/${I.leader}/comments`, expectedStatus: 200,
    expect: 'success=true，返回数组（此时为空）',
    check: (r) => ck(r.json.success && Array.isArray(r.json.data) && r.json.data.length === 0, 'len=' + r.json.data.length),
  });
  const cm = await step({
    name: '李明对周柏至的匿名创意卡发表意见', endpoint: 'POST /api/ideas/{id}/comments', role: '李明（程序）', token: T.li,
    method: 'POST', path: `/api/ideas/${I.leader}/comments`, body: { content: '玩法有潜力，建议影子成长做成曲线' }, expectedStatus: 200,
    expect: 'success=true，意见入库并通知卡片制作者',
    check: (r) => ck(r.json.success && r.json.data.id > 0, 'commentId=' + r.json.data.id),
  });
  const parentId = cm.json.data.id;
  await step({
    name: '制作者周柏至回复该意见', endpoint: 'POST /api/ideas/{id}/comments', role: '周柏至（制作者）', token: T.leader,
    method: 'POST', path: `/api/ideas/${I.leader}/comments`, body: { content: '好建议，已把影子成长改成 S 曲线', parentId }, expectedStatus: 200,
    expect: 'success=true，回复挂在 parentId 下并通知被回复者',
    check: (r) => ck(r.json.success && r.json.data.parentId === parentId, 'replyId=' + r.json.data.id),
  });
  await step({
    name: '回复后查看意见列表（2 条：意见 + 回复）', endpoint: 'GET /api/ideas/{id}/comments', role: '周柏至（制作者）', token: T.leader,
    method: 'GET', path: `/api/ideas/${I.leader}/comments`, expectedStatus: 200,
    expect: '返回 2 条；回复带 parentId；ownerReply 标识制作者发言',
    check: (r) => ck(r.json.success && r.json.data.length === 2 && r.json.data.some((c) => c.parentId === parentId) && r.json.data.some((c) => c.ownerReply === true), 'len=' + r.json.data.length),
  });

  await step({
    name: '滑动表态：李明右滑喜欢（LIKE）', endpoint: 'POST /api/ideas/{id}/react', role: '李明（程序）', token: T.li,
    method: 'POST', path: `/api/ideas/${I.leader}/react`, body: { action: 'LIKE' }, expectedStatus: 200,
    expect: 'success=true，action=LIKE，likes=1',
    check: (r) => ck(r.json.success && r.json.data.action === 'LIKE' && r.json.data.likes === 1, 'likes=' + r.json.data.likes),
  });
  await step({
    name: '滑动表态：王芳左滑不喜欢（PASS）', endpoint: 'POST /api/ideas/{id}/react', role: '王芳（音乐）', token: T.wang,
    method: 'POST', path: `/api/ideas/${I.leader}/react`, body: { action: 'PASS' }, expectedStatus: 200,
    expect: 'success=true，action=PASS（不计入喜欢数）',
    check: (r) => ck(r.json.success && r.json.data.action === 'PASS' && r.json.data.likes === 1, 'likes=' + r.json.data.likes),
  });
  await step({
    name: '滑动表态：赵敏右滑喜欢（likes=2）', endpoint: 'POST /api/ideas/{id}/react', role: '赵敏（美术）', token: T.zhao,
    method: 'POST', path: `/api/ideas/${I.leader}/react`, body: { action: 'LIKE' }, expectedStatus: 200,
    expect: 'success=true，likes=2',
    check: (r) => ck(r.json.success && r.json.data.likes === 2, 'likes=' + r.json.data.likes),
  });
  await step({
    name: '非法表态 action 被拒', endpoint: 'POST /api/ideas/{id}/react', role: '李明（程序）', token: T.li,
    method: 'POST', path: `/api/ideas/${I.leader}/react`, body: { action: 'XX' }, expectedStatus: 400,
    expect: 'success=false，message 含「LIKE」「PASS」',
    check: (r) => ck(r.json.success === false && /LIKE/.test(r.json.message), r.json.message),
  });
  await step({
    name: '表态后查看列表：likes 与 myReaction 生效', endpoint: 'GET /api/ideas', role: '李明（程序）', token: T.li,
    method: 'GET', path: '/api/ideas', expectedStatus: 200,
    expect: '李明的 myReaction=LIKE，该卡 likes=2',
    check: (r) => { const i = r.json.data.find((x) => x.id === I.leader); return ck(i && i.likes === 2 && i.myReaction === 'LIKE', JSON.stringify({ likes: i && i.likes, myReaction: i && i.myReaction })); },
  });

  await step({
    name: '制作者收到「新意见」通知', endpoint: 'GET /api/notifications', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/notifications', expectedStatus: 200,
    expect: '包含 type=COMMENT 的通知（你的匿名创意卡「…」收到新意见…）',
    check: (r) => ck(r.json.success && r.json.data.some((n) => n.type === 'COMMENT' && /收到新意见/.test(n.content)), 'COMMENT 条数=' + r.json.data.filter((n) => n.type === 'COMMENT').length),
  });
  await step({
    name: '被回复者收到「回复」通知', endpoint: 'GET /api/notifications', role: '李明（程序）', token: T.li,
    method: 'GET', path: '/api/notifications', expectedStatus: 200,
    expect: '李明收到 type=REPLY 的通知（周柏至 回复了你的意见：…）',
    check: (r) => ck(r.json.success && r.json.data.some((n) => n.type === 'REPLY' && /回复/.test(n.content)), 'REPLY 条数=' + r.json.data.filter((n) => n.type === 'REPLY').length),
  });
  await step({
    name: '全部通知标为已读', endpoint: 'POST /api/notifications/read', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/notifications/read', body: {}, expectedStatus: 200,
    expect: 'success=true',
    check: (r) => ck(r.json.success === true, ''),
  });
  await step({
    name: '已读后通知列表：read 全为 true', endpoint: 'GET /api/notifications', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/notifications', expectedStatus: 200,
    expect: '所有通知 read=true',
    check: (r) => ck(r.json.success && r.json.data.every((n) => n.read === true), 'total=' + r.json.data.length),
  });

  // ------------------------------------------------------------
  // 三、投票环节（含投票防重）
  // ------------------------------------------------------------
  await step({
    name: '非组长切换阶段被拒', endpoint: 'POST /api/team/phase', role: '李明（程序）', token: T.li,
    method: 'POST', path: '/api/team/phase', body: { phase: 'voting' }, expectedStatus: 400,
    expect: 'success=false，message 含「只有组长能切换阶段」',
    check: (r) => ck(r.json.success === false && /组长/.test(r.json.message), r.json.message),
  });
  await step({
    name: '组长切换到投票阶段（voting）', endpoint: 'POST /api/team/phase', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/team/phase', body: { phase: 'voting' }, expectedStatus: 200,
    expect: 'success=true，team.phase=voting',
    check: (r) => ck(r.json.success && r.json.data.phase === 'voting', 'phase=' + r.json.data.phase),
  });
  await step({
    name: '投票：周柏至投「像素地牢 Run」', endpoint: 'POST /api/ideas/{id}/vote', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: `/api/ideas/${I.li}/vote`, body: {}, expectedStatus: 200,
    expect: 'success=true，votes=1',
    check: (r) => ck(r.json.success && r.json.data.votes === 1, 'votes=' + r.json.data.votes),
  });
  await step({
    name: '投票防重：周柏至对同一张卡再投被拒', endpoint: 'POST /api/ideas/{id}/vote', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: `/api/ideas/${I.li}/vote`, body: {}, expectedStatus: 400,
    expect: 'success=false，message=「你已经投过这张卡了」；数据库 UK(member_id, idea_id) 兜底',
    check: (r) => ck(r.json.success === false && /已经投过/.test(r.json.message), r.json.message),
  });
  const voters = [['li', '李明'], ['wang', '王芳'], ['zhao', '赵敏'], ['chen', '陈晨']];
  let expectVotes = 0;
  for (const [key, name] of voters) {
    expectVotes++;
    await step({
      name: `投票：${name} 投主创意「影子农场」`, endpoint: 'POST /api/ideas/{id}/vote', role: `${name}（组员）`, token: T[key],
      method: 'POST', path: `/api/ideas/${I.leader}/vote`, body: {}, expectedStatus: 200,
      expect: `success=true，votes=${expectVotes}`,
      check: (r) => ck(r.json.success && r.json.data.votes === expectVotes, 'votes=' + r.json.data.votes),
    });
  }
  await step({
    name: '非组长结算被拒', endpoint: 'POST /api/vote/settle', role: '李明（程序）', token: T.li,
    method: 'POST', path: '/api/vote/settle', body: {}, expectedStatus: 400,
    expect: 'success=false，message 含「只有组长能结束投票并结算」',
    check: (r) => ck(r.json.success === false && /组长/.test(r.json.message), r.json.message),
  });
  await step({
    name: '组长结束投票并结算：影子农场 4 票成为主创意', endpoint: 'POST /api/vote/settle', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/vote/settle', body: {}, expectedStatus: 200,
    expect: 'success=true，mainIdea.id=影子农场卡，team.phase=delivery',
    check: (r) => ck(r.json.success && r.json.data.mainIdea.id === I.leader && r.json.data.team.phase === 'delivery', `mainIdea=${r.json.data.mainIdea.id}`),
  });

  // ------------------------------------------------------------
  // 四、要求卡片与交付
  // ------------------------------------------------------------
  const mkTaskDefs = [
    ['design', '策划', '游戏策划案文档', '完整策划案：玩法/关卡/美术方向，docx', 'docx'],
    ['prog', '程序', '可运行 Demo 压缩包', '含源码与运行说明，zip', 'zip'],
    ['music', '音乐', 'BGM 与音效包', '白天/夜晚主题曲 + 3 音效，zip', 'zip'],
    ['art1', '美术', '主视觉概念图', '1200×675，png 或 jpg', 'png,jpg'],
    ['art2', '美术', '场景背景图', '夜森林 / 玻璃海，png 1024×576', 'png'],
  ];
  const K = {};
  for (const [key, role, title, params, allowedTypes] of mkTaskDefs) {
    const rr = await step({
      name: `创建${role}要求卡：${title}`, endpoint: 'POST /api/tasks', role: '周柏至（组长）', token: T.leader,
      method: 'POST', path: '/api/tasks', body: { role, title, params, allowedTypes }, expectedStatus: 200,
      expect: 'success=true；不传 assigneeId → 普通要求卡，不进入排期',
      check: (r) => ck(r.json.success && r.json.data.id > 0 && r.json.data.assigneeId === null, 'taskId=' + r.json.data.id),
    });
    K[key] = rr.json.data.id;
  }
  await step({
    name: '程序组员待办列表：只把本职责卡标为 myTodo', endpoint: 'GET /api/tasks', role: '李明（程序）', token: T.li,
    method: 'GET', path: '/api/tasks', expectedStatus: 200,
    expect: '共 5 张要求卡；仅「程序」卡 myTodo=true',
    check: (r) => ck(r.json.success && r.json.data.length === 5 && r.json.data.filter((t) => t.myTodo).length === 1 && r.json.data.find((t) => t.myTodo).role === '程序', 'total=' + r.json.data.length),
  });

  // 交付（正向 + 负向）
  const D = {};
  r = await step({
    name: '程序交付 zip：可运行 Demo（本职责）', endpoint: 'POST /api/tasks/{id}/deliver', role: '李明（程序）', token: T.li,
    method: 'POST', path: `/api/tasks/${K.prog}/deliver`, form: makeFile('.zip', 'gamejam-demo.zip', 'v0.1 可运行 Demo'),
    expectedStatus: 200, expect: 'success=true，fileType=zip，filePath=/uploads/…',
    check: (r) => ck(r.json.success && r.json.data.fileType === 'zip' && String(r.json.data.filePath).startsWith('/uploads/'), 'fileName=' + r.json.data.fileName),
  });
  D.prog = r.json.data ? r.json.data.id : null;

  await step({
    name: '非对应职责交付被拒（程序交美术卡）', endpoint: 'POST /api/tasks/{id}/deliver', role: '李明（程序）', token: T.li,
    method: 'POST', path: `/api/tasks/${K.art1}/deliver`, form: makeFile('.png', '非法交付.png', '越权测试'),
    expectedStatus: 400, expect: 'success=false，message 含「只有对应职责组员可交付」',
    check: (r) => ck(r.json.success === false && /职责/.test(r.json.message), r.json.message),
  });
  await step({
    name: '交付通道格式校验（美术卡拒收 zip）', endpoint: 'POST /api/tasks/{id}/deliver', role: '赵敏（美术）', token: T.zhao,
    method: 'POST', path: `/api/tasks/${K.art1}/deliver`, form: makeFile('.zip', '格式不对.zip', '格式测试'),
    expectedStatus: 400, expect: 'success=false，message 含「文件格式不允许，仅支持：png,jpg」',
    check: (r) => ck(r.json.success === false && /格式/.test(r.json.message), r.json.message),
  });

  r = await step({
    name: '策划交付 docx：游戏策划案', endpoint: 'POST /api/tasks/{id}/deliver', role: '周柏至（策划）', token: T.leader,
    method: 'POST', path: `/api/tasks/${K.design}/deliver`, form: makeFile('.docx', '策划案-影子农场.docx', 'v1.0 完整策划案'),
    expectedStatus: 200, expect: 'success=true，fileType=docx',
    check: (r) => ck(r.json.success && r.json.data.fileType === 'docx', 'fileName=' + r.json.data.fileName),
  });
  D.design = r.json.data ? r.json.data.id : null;

  r = await step({
    name: '音乐交付 zip：BGM 与音效包', endpoint: 'POST /api/tasks/{id}/deliver', role: '王芳（音乐）', token: T.wang,
    method: 'POST', path: `/api/tasks/${K.music}/deliver`, form: makeFile('.zip', 'bgm-pack.zip', '白天/夜晚主题曲 + 音效'),
    expectedStatus: 200, expect: 'success=true，fileType=zip',
    check: (r) => ck(r.json.success && r.json.data.fileType === 'zip', 'fileName=' + r.json.data.fileName),
  });
  D.music = r.json.data ? r.json.data.id : null;

  r = await step({
    name: '美术交付 png：主视觉概念图', endpoint: 'POST /api/tasks/{id}/deliver', role: '赵敏（美术）', token: T.zhao,
    method: 'POST', path: `/api/tasks/${K.art1}/deliver`, form: makeFile('.png', '主视觉-影子农场.png', '主视觉海报'),
    expectedStatus: 200, expect: 'success=true，fileType=png',
    check: (r) => ck(r.json.success && r.json.data.fileType === 'png', 'fileName=' + r.json.data.fileName),
  });
  D.artMain = r.json.data ? r.json.data.id : null;

  r = await step({
    name: '美术交付 jpg：主视觉旧版', endpoint: 'POST /api/tasks/{id}/deliver', role: '赵敏（美术）', token: T.zhao,
    method: 'POST', path: `/api/tasks/${K.art1}/deliver`, form: makeFile('.jpg', '主视觉-影子农场-旧版.jpg', '旧版草图'),
    expectedStatus: 200, expect: 'success=true，fileType=jpg',
    check: (r) => ck(r.json.success && r.json.data.fileType === 'jpg', 'fileName=' + r.json.data.fileName),
  });
  D.artJpg = r.json.data ? r.json.data.id : null;

  r = await step({
    name: '美术交付 png：场景背景-夜森林', endpoint: 'POST /api/tasks/{id}/deliver', role: '赵敏（美术）', token: T.zhao,
    method: 'POST', path: `/api/tasks/${K.art2}/deliver`, form: makeFile('.png', '场景背景-夜森林.png', '第2章场景'),
    expectedStatus: 200, expect: 'success=true，fileType=png',
    check: (r) => ck(r.json.success && r.json.data.fileType === 'png', 'fileName=' + r.json.data.fileName),
  });
  D.artBg = r.json.data ? r.json.data.id : null;

  r = await step({
    name: '职责展厅：跨职责查看全部交付（6 个文件）', endpoint: 'GET /api/gallery', role: '王芳（音乐）', token: T.wang,
    method: 'GET', path: '/api/gallery', expectedStatus: 200,
    expect: '6 个交付文件（design1 + prog1 + music1 + art1×2 + art2×1），每项带 role/filePath',
    check: (r) => ck(r.json.success && r.json.data.length === 6 && r.json.data.every((g) => g.filePath && g.role), 'count=' + r.json.data.length),
  });
  await step({
    name: '职责展厅按职责筛选：美术 3 个文件', endpoint: 'GET /api/gallery', role: '李明（程序）', token: T.li,
    method: 'GET', path: '/api/gallery?role=' + encodeURIComponent('美术'), expectedStatus: 200,
    expect: '只返回美术职责的 3 个文件（2 png + 1 jpg）',
    check: (r) => ck(r.json.success && r.json.data.length === 3 && r.json.data.every((g) => g.role === '美术'), 'count=' + r.json.data.length),
  });

  // ------------------------------------------------------------
  // 4.1 交付验收（通过 / 打回 / 返工重交 / 越权 / 自验收 / 缺原因）
  // ------------------------------------------------------------
  await step({
    name: '验收：组长通过程序交付的 Demo zip', endpoint: 'POST /api/deliveries/{id}/review', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: `/api/deliveries/${D.prog}/review`, body: { status: 'ACCEPTED', note: 'Demo 可运行，通过验收' }, expectedStatus: 200,
    expect: 'success=true，reviewStatus=ACCEPTED，任务卡 DONE',
    check: (r) => ck(r.json.success && r.json.data.reviewStatus === 'ACCEPTED' && r.json.data.reviewedBy > 0, 'reviewStatus=' + r.json.data.reviewStatus),
  });
  await step({
    name: '验收：组长通过音乐交付的 BGM 包', endpoint: 'POST /api/deliveries/{id}/review', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: `/api/deliveries/${D.music}/review`, body: { status: 'ACCEPTED', note: 'BGM 与音效符合要求' }, expectedStatus: 200,
    expect: 'success=true，reviewStatus=ACCEPTED',
    check: (r) => ck(r.json.success && r.json.data.reviewStatus === 'ACCEPTED', ''),
  });
  await step({
    name: '验收：组长打回美术主视觉（填写原因）', endpoint: 'POST /api/deliveries/{id}/review', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: `/api/deliveries/${D.artMain}/review`, body: { status: 'REJECTED', note: '主视觉里主角占比太小，请按 16:9 放大主角后重新出一版' }, expectedStatus: 200,
    expect: 'success=true，reviewStatus=REJECTED，任务卡回到 TODO（待返工）',
    check: (r) => ck(r.json.success && r.json.data.reviewStatus === 'REJECTED' && /占比太小/.test(r.json.data.reviewNote || ''), ''),
  });
  await step({
    name: '被打回人（赵敏）收到 REVIEW 通知', endpoint: 'GET /api/notifications', role: '赵敏（美术）', token: T.zhao,
    method: 'GET', path: '/api/notifications', expectedStatus: 200,
    expect: '包含 type=REVIEW 的通知，内容含「被打回」与原因',
    check: (r) => ck(r.json.data.some((n) => n.type === 'REVIEW' && /被打回/.test(n.content)), ''),
  });
  const r2 = await step({
    name: '返工重交：赵敏按意见交付 v2 主视觉 png', endpoint: 'POST /api/tasks/{id}/deliver', role: '赵敏（美术）', token: T.zhao,
    method: 'POST', path: `/api/tasks/${K.art1}/deliver`, form: makeFile('.png', '主视觉-影子农场-v2.png', '按验收意见放大主角后重新交付'),
    expectedStatus: 200, expect: 'success=true，新交付 reviewStatus=PENDING，任务卡恢复 DONE',
    check: (r) => ck(r.json.success && r.json.data.reviewStatus === 'PENDING', 'deliveryId=' + r.json.data.id),
  });
  D.artMain2 = r2.json && r2.json.data ? r2.json.data.id : null;
  await step({
    name: '验收：组长通过返工后的主视觉 v2', endpoint: 'POST /api/deliveries/{id}/review', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: `/api/deliveries/${D.artMain2}/review`, body: { status: 'ACCEPTED', note: '主角占比已按 16:9 放大，通过' }, expectedStatus: 200,
    expect: 'success=true，reviewStatus=ACCEPTED',
    check: (r) => ck(r.json.success && r.json.data.reviewStatus === 'ACCEPTED', ''),
  });
  await step({
    name: '验收：组长通过美术场景背景图（夜森林）', endpoint: 'POST /api/deliveries/{id}/review', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: `/api/deliveries/${D.artBg}/review`, body: { status: 'ACCEPTED', note: '场景背景符合规格' }, expectedStatus: 200,
    expect: 'success=true，reviewStatus=ACCEPTED',
    check: (r) => ck(r.json.success && r.json.data.reviewStatus === 'ACCEPTED', ''),
  });
  await step({
    name: '越权验收被拒：普通组员不能验收', endpoint: 'POST /api/deliveries/{id}/review', role: '李明（程序）', token: T.li,
    method: 'POST', path: `/api/deliveries/${D.design}/review`, body: { status: 'ACCEPTED', note: '越权' }, expectedStatus: 400,
    expect: 'success=false，message 含「只有组长或该要求卡的创建者能验收交付物」',
    check: (r) => ck(r.json.success === false && /只有组长或该要求卡的创建者/.test(r.json.message), r.json.message),
  });
  await step({
    name: '不能验收自己交付的文件（组长验收自己的策划 docx）', endpoint: 'POST /api/deliveries/{id}/review', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: `/api/deliveries/${D.design}/review`, body: { status: 'ACCEPTED', note: '自评' }, expectedStatus: 400,
    expect: 'success=false，message 含「不能验收自己交付的文件」',
    check: (r) => ck(r.json.success === false && /不能验收自己交付的文件/.test(r.json.message), r.json.message),
  });
  await step({
    name: '打回未填写原因被拒', endpoint: 'POST /api/deliveries/{id}/review', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: `/api/deliveries/${D.artJpg}/review`, body: { status: 'REJECTED', note: '  ' }, expectedStatus: 400,
    expect: 'success=false，message 含「打回需要填写原因」',
    check: (r) => ck(r.json.success === false && /打回需要填写原因/.test(r.json.message), r.json.message),
  });
  await step({
    name: '非法验收状态被拒', endpoint: 'POST /api/deliveries/{id}/review', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: `/api/deliveries/${D.artJpg}/review`, body: { status: 'SOMETHING', note: 'x' }, expectedStatus: 400,
    expect: 'success=false，message 含「status 只能是 ACCEPTED 或 REJECTED」',
    check: (r) => ck(r.json.success === false && /status 只能是 ACCEPTED/.test(r.json.message), r.json.message),
  });
  await step({
    name: '验收后展厅回看：7 个交付（4 通过 / 1 打回 / 2 待验收）', endpoint: 'GET /api/gallery', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/gallery', expectedStatus: 200,
    expect: '7 个交付：ACCEPTED=4（prog/music/artMain2/artBg）、REJECTED=1（artMain 旧版）、PENDING=2（design/artJpg）；每项带 reviewStatus',
    check: (r) => {
      const g = r.json.data;
      const cnt = (st) => g.filter((x) => (x.reviewStatus || 'PENDING') === st).length;
      return ck(g.length === 7 && cnt('ACCEPTED') === 4 && cnt('REJECTED') === 1 && cnt('PENDING') === 2,
        `total=${g.length} accepted=${cnt('ACCEPTED')} rejected=${cnt('REJECTED')} pending=${cnt('PENDING')}`);
    },
  });
  await step({
    name: '统计接口：职责完成情况（含验收通过）+ 创意票数排行', endpoint: 'GET /api/stats', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/stats', expectedStatus: 200,
    expect: 'byRole 策划1/程序1/音乐1/美术2；done 全等；accepted 策划0/程序1/音乐1/美术2；ideaVotes 最高 4',
    check: (r) => {
      const b = r.json.data.byRole;
      return ck(r.json.success
        && b['策划'].total === 1 && b['程序'].total === 1 && b['音乐'].total === 1 && b['美术'].total === 2
        && b['策划'].done === 1 && b['程序'].done === 1 && b['音乐'].done === 1 && b['美术'].done === 2
        && b['策划'].accepted === 0 && b['程序'].accepted === 1 && b['音乐'].accepted === 1 && b['美术'].accepted === 2
        && Math.max(...r.json.data.ideaVotes) === 4, JSON.stringify(b));
    },
  });
  await step({
    name: '二轮优化：项目健康度 / 验收分布 / 成员贡献（一屏看懂项目状态）', endpoint: 'GET /api/stats', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/stats', expectedStatus: 200,
    expect: 'reviewDist 统计 7 个交付（待验收2/通过4/打回1）；memberContrib 5 人含交付数/排期工时；health 含 score、grade、5 项 breakdown、risks 预警',
    check: (r) => {
      const d = r.json.data;
      const rd = d.reviewDist || {}, mc = d.memberContrib || [], h = d.health || {};
      const zhao = mc.find(x => x.nickname === '赵敏');
      return ck(r.json.success && rd.total === 7 && rd.accepted === 4 && rd.pending === 2 && rd.rejected === 1
        && mc.length === 5 && zhao && zhao.deliveries >= 4
        && typeof h.score === 'number' && h.score >= 0 && h.score <= 100 && !!h.grade
        && h.breakdown && typeof h.breakdown.delivery === 'number' && typeof h.breakdown.schedule === 'number'
        && Array.isArray(h.risks) && h.risks.length >= 1,
        `rd=${JSON.stringify(rd)}, health=${h.score}/${h.grade}, risks=${(h.risks||[]).length}`);
    },
  });

  // ------------------------------------------------------------
  // 五、主页面精选：策划 docx 选一篇 + 美术 png 自动背景
  // ------------------------------------------------------------
  await step({
    name: '设为首页策划文档（策划 docx 单选）', endpoint: 'POST /api/featured/design-doc', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/featured/design-doc', body: { deliveryId: D.design }, expectedStatus: 200,
    expect: 'success=true，记录 DESIGN_DOC 精选',
    check: (r) => ck(r.json.success === true, 'featuredId=' + (r.json.data && r.json.data.id)),
  });
  await step({
    name: '美术 png 加入首页背景（置顶）', endpoint: 'POST /api/featured/art-bg', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/featured/art-bg', body: { deliveryId: D.artMain }, expectedStatus: 200,
    expect: 'success=true，返回 {designDoc, artBackgrounds}；所有美术 png 自动在背景中',
    check: (r) => ck(r.json.success && Array.isArray(r.json.data.artBackgrounds) && r.json.data.artBackgrounds.length >= 2, 'bg=' + (r.json.data.artBackgrounds || []).length),
  });
  await step({
    name: '取消置顶某张美术背景', endpoint: 'DELETE /api/featured/art-bg/{deliveryId}', role: '周柏至（组长）', token: T.leader,
    method: 'DELETE', path: `/api/featured/art-bg/${D.artMain}`, expectedStatus: 200,
    expect: 'success=true（美术全部 png 仍自动出现在首页背景，置顶记录被移除）',
    check: (r) => ck(r.json.success === true, ''),
  });
  await step({
    name: '主页面聚合：主创意 + 精选策划 docx + 美术背景', endpoint: 'GET /api/main', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/main', expectedStatus: 200,
    expect: 'mainIdea.summary 含影子农场；designDoc=策划案-影子农场.docx；artBackgrounds≥2',
    check: (r) => ck(r.json.success && String(r.json.data.mainIdea.summary).includes('影子农场')
      && r.json.data.designDoc && r.json.data.designDoc.fileName === '策划案-影子农场.docx'
      && r.json.data.artBackgrounds.length >= 2, `bg=${r.json.data.artBackgrounds.length}`),
  });

  // ------------------------------------------------------------
  // 六、限时排期 + 任务依赖 + 延期重排（核心重做）
  // ------------------------------------------------------------
  const schTasks = [
    ['supply', '美术', '素材绘制（主视觉）', '主视觉 1200×675 png', 'png', '素材', M.zhao, 60, 45, false, []],
    ['demo', '程序', '程序 Demo', '可运行 Demo 打包', 'zip', '程序', M.li, 50, 40, false, []],
    ['bgm', '音乐', 'BGM 与音效', '白天/夜晚主题曲 + 音效', 'zip', '音乐', M.wang, 40, 30, false, []],
    ['level', '策划', '关卡文案', '关卡表 + 文案说明', 'docx', '文案', M.chen, 30, 20, false, []],
    ['integ', '策划', '整合打包', '整合素材、程序、音乐、文案并打包', 'zip', '整合', M.leader, 30, 15, false, null],
    ['video', '策划', '演示视频（可选）', '提交演示视频（可选，可放弃）', 'zip', '整合', M.leader, 20, 15, true, null],
  ];
  const ST = {};
  const ids = {};
  // 先创建前四个
  for (const [key, role, title, params, allowedTypes, skill, assigneeId, est, minEst, optional, deps] of schTasks.slice(0, 4)) {
    const rr = await step({
      name: `创建排期任务：${title}（${role} · 预计 ${est} 分钟）`, endpoint: 'POST /api/tasks', role: '周柏至（组长）', token: T.leader,
      method: 'POST', path: '/api/tasks',
      body: { role, title, params, allowedTypes, skill, assigneeId, estimateMin: est, minEstimateMin: minEst, optional },
      expectedStatus: 200, expect: 'success=true，assigneeId/estimateMin/minEstimateMin 入库（进入排期）',
      check: (r) => ck(r.json.success && r.json.data.assigneeId === assigneeId && r.json.data.estimateMin === est, 'taskId=' + r.json.data.id),
    });
    ST[key] = rr.json.data.id; ids[key] = ST[key];
  }
  // 整合打包：依赖素材与程序
  r = await step({
    name: '创建排期任务：整合打包（依赖「素材绘制」与「程序 Demo」）', endpoint: 'POST /api/tasks', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/tasks',
    body: { role: '策划', title: '整合打包', params: '整合素材、程序、音乐、文案并打包', allowedTypes: 'zip', skill: '整合', assigneeId: M.leader, estimateMin: 30, minEstimateMin: 15, dependsOn: [ST.supply, ST.demo] },
    expectedStatus: 200, expect: 'success=true；依赖 [素材绘制, 程序Demo] 入库，无环',
    check: (r) => ck(r.json.success && r.json.data.id > 0, 'taskId=' + r.json.data.id),
  });
  ST.integ = r.json.data.id;
  // 演示视频（可选）：依赖音乐与关卡
  r = await step({
    name: '创建排期任务：演示视频（可选，依赖「BGM 与音效」「关卡文案」）', endpoint: 'POST /api/tasks', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/tasks',
    body: { role: '策划', title: '演示视频（可选）', params: '提交演示视频（可选，可放弃）', allowedTypes: 'zip', skill: '整合', assigneeId: M.leader, estimateMin: 20, minEstimateMin: 15, optional: true, dependsOn: [ST.bgm, ST.level] },
    expectedStatus: 200, expect: 'success=true，optional=true',
    check: (r) => ck(r.json.success && r.json.data.optional === true, 'taskId=' + r.json.data.id),
  });
  ST.video = r.json.data.id;

  await step({
    name: '依赖不存在被拒（约束校验）', endpoint: 'POST /api/tasks', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/tasks',
    body: { role: '策划', title: '错误依赖任务', params: '', allowedTypes: 'zip', assigneeId: M.leader, estimateMin: 10, dependsOn: [999999] },
    expectedStatus: 400, expect: 'success=false，message 含「前置任务不存在」',
    check: (r) => ck(r.json.success === false && /前置任务不存在/.test(r.json.message), r.json.message),
  });

  await step({
    name: '非组长设置截止时间被拒', endpoint: 'POST /api/schedule/deadline', role: '李明（程序）', token: T.li,
    method: 'POST', path: '/api/schedule/deadline', body: { minutesFromNow: 120 }, expectedStatus: 400,
    expect: 'success=false，message 含「只有组长」',
    check: (r) => ck(r.json.success === false && /组长/.test(r.json.message), r.json.message),
  });
  const deadlineRes = await step({
    name: '组长设置交付截止时间：+120 分钟', endpoint: 'POST /api/schedule/deadline', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/schedule/deadline', body: { minutesFromNow: 120 }, expectedStatus: 200,
    expect: 'success=true，deadlineInMin ≈ 120',
    check: (r) => ck(r.json.success && r.json.data.deadlineInMin > 119 && r.json.data.deadlineInMin <= 120, 'deadlineInMin=' + r.json.data.deadlineInMin),
  });

  const base = await step({
    name: '查看基准排期：依赖/互斥/可用性/截止 约束检查', endpoint: 'GET /api/schedule', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/schedule', expectedStatus: 200,
    expect: '6 个排期任务；makespan=110 ≤ 120；feasible=true；4 项约束检查为 true；关键链含「素材绘制→整合打包」',
    check: (r) => {
      const d = r.json.data;
      return ck(r.json.success && d.items.length === 6 && d.feasible === true && d.makespanMin <= 120 + 0.01
        && d.constraints.dependencySatisfied === true && d.constraints.noSameMemberOverlap === true
        && d.constraints.availabilityRespected === true && d.constraints.deadlineMet === true,
        `makespan=${d.makespanMin}, feasible=${d.feasible}, chain=${JSON.stringify(d.criticalChain)}`);
    },
  });
  await step({
    name: '二轮优化：CPM 关键路径分析（最早/最晚开始 + 浮动时间 + 关键任务标记）', endpoint: 'GET /api/schedule', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/schedule', expectedStatus: 200,
    expect: '每个排期任务含 earliestStartMin/latestStartMin/latestEndMin/slackMin/critical；cpm 汇总 criticalCount≥1、totalSlackMin≥0；关键任务浮动时间为 0',
    check: (r) => {
      const d = r.json.data, items = d.items || [], cpm = d.cpm || {};
      const allHave = items.length > 0 && items.every(it => typeof it.slackMin === 'number' && typeof it.critical === 'boolean'
        && typeof it.latestStartMin === 'number' && typeof it.earliestStartMin === 'number' && typeof it.latestEndMin === 'number');
      const criticalOk = items.filter(it => it.critical).every(it => it.slackMin <= 0.01);
      const nonCritical = items.filter(it => !it.critical);
      return ck(r.json.success && allHave && criticalOk && cpm.criticalCount >= 1 && cpm.totalSlackMin >= 0
        && cpm.criticalCount === items.length - nonCritical.length,
        `critical=${cpm.criticalCount}, totalSlack=${cpm.totalSlackMin}, buffer=${cpm.bufferMin}, items=${items.length}`);
    },
  });
  captured.baseline = base.json ? base.json.data : null;

  await step({
    name: '非组长设置成员不可用被拒', endpoint: 'POST /api/schedule/block', role: '李明（程序）', token: T.li,
    method: 'POST', path: '/api/schedule/block', body: { memberId: M.zhao, minutes: 40 }, expectedStatus: 400,
    expect: 'success=false，message 含「只有组长」',
    check: (r) => ck(r.json.success === false && /组长/.test(r.json.message), r.json.message),
  });
  await step({
    name: '模拟延期：唯一会做素材的赵敏暂不可用 40 分钟', endpoint: 'POST /api/schedule/block', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/schedule/block', body: { memberId: M.zhao, minutes: 40, reason: '美术延期 40 分钟' }, expectedStatus: 200,
    expect: 'success=true，blockedMin=40（到点自动恢复）',
    check: (r) => ck(r.json.success && r.json.data.blockedMin === 40 && r.json.data.nickname === '赵敏', 'blockedMin=' + r.json.data.blockedMin),
  });

  const afterBlock = await step({
    name: '延期后查看排期：可行变 false，并说明原因与关键链', endpoint: 'GET /api/schedule', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/schedule', expectedStatus: 200,
    expect: 'feasible=false；overMin>0；约束仍满足依赖/互斥/可用性，仅 deadlineMet=false；reasons 说明赵敏不可用→素材→整合链路',
    check: (r) => {
      const d = r.json.data;
      const reasons = (d.reasons || []).join(' | ');
      return ck(r.json.success && d.feasible === false && d.overMin > 0
        && d.constraints.dependencySatisfied === true && d.constraints.noSameMemberOverlap === true
        && d.constraints.availabilityRespected === true && d.constraints.deadlineMet === false
        && /赵敏/.test(reasons) && /素材绘制/.test(reasons) && /关键链/.test(reasons),
        `makespan=${d.makespanMin}, over=${d.overMin}, reasons=${reasons.slice(0, 160)}`);
    },
  });
  captured.afterBlock = afterBlock.json ? afterBlock.json.data : null;

  const replan = await step({
    name: '重新排期：自动给出 3 个备选方案（换人 / 并行 / 缩减范围）', endpoint: 'POST /api/schedule/replan', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/schedule/replan', body: {}, expectedStatus: 200,
    expect: 'options=3：reassign 不可行（素材只有赵敏会）；parallel 不可行（130 分超 10）；reduce 可行（115 分≤120）',
    check: (r) => {
      const o = r.json.data.options || [];
      const by = Object.fromEntries(o.map((x) => [x.key, x]));
      return ck(r.json.success && o.length === 3 && by.reassign && by.parallel && by.reduce
        && by.reassign.feasible === false && by.parallel.feasible === false && by.reduce.feasible === true
        && by.reduce.makespanMin <= 120, `reduce=${by.reduce && by.reduce.makespanMin}, parallel=${by.parallel && by.parallel.makespanMin}`);
    },
  });
  captured.replan = replan.json ? replan.json.data : null;
  const V = replan.json && replan.json.data && replan.json.data.schedule ? replan.json.data.schedule.version : null;

  await step({
    name: '应用不可行方案被拒（parallel 仍超 10 分钟）', endpoint: 'POST /api/schedule/apply', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/schedule/apply', body: { option: 'parallel', note: '试试并行', expectedVersion: V }, expectedStatus: 400,
    expect: 'success=false，message 含「仍无法按时完成」',
    check: (r) => ck(r.json.success === false && /仍无法按时完成|仍超/.test(r.json.message), r.json.message),
  });
  await step({
    name: '非组长确认应用被拒', endpoint: 'POST /api/schedule/apply', role: '李明（程序）', token: T.li,
    method: 'POST', path: '/api/schedule/apply', body: { option: 'reduce', note: '越权', expectedVersion: V }, expectedStatus: 400,
    expect: 'success=false，message 含「只有组长能确认并应用重排方案」',
    check: (r) => ck(r.json.success === false && /组长/.test(r.json.message), r.json.message),
  });
  await step({
    name: '确认应用缺少排期版本被拒', endpoint: 'POST /api/schedule/apply', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/schedule/apply', body: { option: 'reduce', note: '没带 expectedVersion' }, expectedStatus: 400,
    expect: 'success=false，message 含「缺少 expectedVersion」',
    check: (r) => ck(r.json.success === false && /缺少 expectedVersion/.test(r.json.message), r.json.message),
  });
  const apply = await step({
    name: '组长确认应用方案C（缩减范围）：放弃可选演示视频 + 压缩素材绘制 60→45', endpoint: 'POST /api/schedule/apply', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/schedule/apply',
    body: { option: 'reduce', note: '采用缩减范围：放弃可选演示视频，素材绘制压缩到45分钟（组长周柏至确认）', expectedVersion: V },
    expectedStatus: 200,
    expect: 'success=true；decisionId；appliedChanges=2（drop/compress）；after.feasible=true（≤120）',
    check: (r) => {
      const d = r.json.data;
      return ck(r.json.success && d.decisionId > 0 && Array.isArray(d.appliedChanges) && d.appliedChanges.length === 2
        && d.after && d.after.feasible === true && d.before && d.before.feasible === false,
        `decisionId=${d.decisionId}, after=${d.after && d.after.makespanMin}`);
    },
  });
  captured.apply = apply.json ? apply.json.data : null;

  await step({
    name: '并发冲突保护：旧页面用过期的 expectedVersion 再确认 → HTTP 409', endpoint: 'POST /api/schedule/apply', role: '周柏至（组长）', token: T.leader,
    method: 'POST', path: '/api/schedule/apply',
    body: { option: 'reduce', note: '旧页面上的确认（应被冲突拦下）', expectedVersion: V },
    expectedStatus: 409,
    expect: 'HTTP 409，code=SCHEDULE_VERSION_CONFLICT，currentVersion=V+1，message 含「排期已被更新」',
    check: (r) => ck(r.json.success === false && r.json.code === 'SCHEDULE_VERSION_CONFLICT'
      && r.json.currentVersion === V + 1 && /排期已被更新/.test(r.json.message),
      JSON.stringify({ code: r.json.code, cur: r.json.currentVersion, expect: V + 1 })),
  });

  await step({
    name: '应用后查看排期：可行恢复，约束全部通过', endpoint: 'GET /api/schedule', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/schedule', expectedStatus: 200,
    expect: 'feasible=true；makespan≈115≤120；演示视频已 DROPPED 不在排期；4 项约束全 true',
    check: (r) => {
      const d = r.json.data;
      return ck(r.json.success && d.feasible === true && d.makespanMin <= 120 + 0.01
        && !d.items.some((x) => x.taskId === ST.video)
        && d.constraints.dependencySatisfied === true && d.constraints.noSameMemberOverlap === true
        && d.constraints.availabilityRespected === true && d.constraints.deadlineMet === true,
        `makespan=${d.makespanMin}, constraints=${JSON.stringify(d.constraints)}`);
    },
  });
  await step({
    name: '决策留痕：可回看人工选择与延期前后完整排期', endpoint: 'GET /api/schedule/decisions', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/schedule/decisions', expectedStatus: 200,
    expect: '至少 1 条决策：option=reduce，note 含人工选择说明，before.feasible=false，after.feasible=true',
    check: (r) => {
      const d = r.json.data && r.json.data[0];
      return ck(r.json.success && r.json.data.length >= 1 && d.option === 'reduce'
        && /组长周柏至确认/.test(d.note) && d.before && d.after
        && d.before.feasible === false && d.after.feasible === true,
        `decisions=${r.json.data.length}, actor=${d && d.actor}`);
    },
  });

  await step({
    name: '导出项目档案：团队/成员/创意/交付/排期/决策 全量快照', endpoint: 'GET /api/export', role: '周柏至（组长）', token: T.leader,
    method: 'GET', path: '/api/export', expectedStatus: 200,
    expect: '包含 team,members(5),ideas(4),tasks(≥11),gallery(7),mainPage,schedule,stats,scheduleDecisions(≥1)',
    check: (r) => {
      const d = r.json.data;
      return ck(r.json.success && d.team && d.team.name === TEAM && d.members.length === 5 && d.ideas.length === 4
        && Array.isArray(d.tasks) && d.tasks.length >= 11 && d.gallery.length === 7
        && d.schedule && typeof d.schedule.makespanMin === 'number'
        && Array.isArray(d.scheduleDecisions) && d.scheduleDecisions.length >= 1
        && d.mainPage && d.stats, `members=${d.members.length} ideas=${d.ideas.length} tasks=${d.tasks.length} gallery=${d.gallery.length}`);
    },
  });

  // 先能回读交付文件：重排后交付物仍可查询
  await step({
    name: '重排后回读交付文件：展厅仍可查全部 7 个文件', endpoint: 'GET /api/gallery', role: '王芳（音乐）', token: T.wang,
    method: 'GET', path: '/api/gallery', expectedStatus: 200,
    expect: '7 个交付文件（含返工后 v2）仍可回读（排期变化不影响已交付文件）',
    check: (r) => ck(r.json.success && r.json.data.length === 7, 'count=' + r.json.data.length),
  });
  // 静态交付文件可下载（辅助证据，不计入 Java 业务接口数）
  const g = await http('GET', '/api/gallery', { token: T.leader });
  const filePath = g.json && g.json.data && g.json.data[0] && g.json.data[0].filePath;
  if (filePath) {
    const dl = await fetch(API + filePath);
    seq++;
    records.push({
      id: seq, name: '已交付文件可下载回读（/uploads 静态映射）', endpoint: 'GET /uploads/{file}', javaSource: 'config/UploadConfig.java', handler: '静态资源映射',
      request: { method: 'GET', path: filePath, auth: '周柏至（组长）', headers: {}, body: null },
      expected: { httpStatus: 200, assertion: '已交付文件通过 /uploads/** 可读取' },
      actual: { httpStatus: dl.status, body: `binary ${dl.headers.get('content-length') || ''} bytes` },
      pass: dl.status === 200, failReason: dl.status === 200 ? '' : 'HTTP ' + dl.status,
    });
    if (dl.status !== 200) failures.push(records[records.length - 1]);
  }
};

// ============================================================
// 执行 + 生成证据
// ============================================================
let error = null;
try {
  await run();
} catch (e) {
  error = e;
  console.error('验收脚本中断:', e.message);
}

const safeCases = redactDeep(records);
const business = safeCases.filter((c) => c.javaSource !== 'config/UploadConfig.java');
const epMap = new Map();
for (const c of business) {
  if (!epMap.has(c.endpoint)) epMap.set(c.endpoint, { endpoint: c.endpoint, handler: c.handler, source: c.javaSource, cases: 0, passed: 0, failed: 0 });
  const e = epMap.get(c.endpoint);
  e.cases++; if (c.pass) e.passed++; else e.failed++;
}
const endpoints = [...epMap.values()].sort((a, b) => a.endpoint.localeCompare(b.endpoint));
const passedCases = records.filter((c) => c.pass).length;

for (const c of safeCases) {
  const slug = c.request.path.replace(/^\/api\//, '').replace(/[?#].*$/, '').replace(/\//g, '_').replace(/[^\w\u4e00-\u9fa5-]/g, '').slice(0, 60);
  fs.writeFileSync(path.join(RAW, `${String(c.id).padStart(3, '0')}_${c.request.method}_${slug}.json`),
    JSON.stringify({ id: c.id, name: c.name, endpoint: c.endpoint, request: c.request, expected: c.expected, actual: c.actual, pass: c.pass, failReason: c.failReason }, null, 2));
}

const generatedAt = new Date().toISOString();
const summary = {
  title: 'GameJam 交付系统 · 逐条验收证据',
  generatedAt,
  baseUrl: API,
  database: { type: 'MySQL', version: '8.4', name: 'gamejam_db' },
  reproduce: 'node tools/acceptance.mjs  （先启动 SpringBoot，并用空库）',
  totals: {
    cases: records.length, passed: passedCases, failed: records.length - passedCases,
    javaBusinessCases: business.length, javaBusinessPassed: business.filter((c) => c.pass).length,
    endpoints: endpoints.length, endpointsPassed: endpoints.filter((e) => e.failed === 0).length,
    auxiliaryCases: records.length - business.length,
  },
  endpoints,
  cases: safeCases,
};
fs.writeFileSync(path.join(OUT, 'api-evidence.json'), JSON.stringify(summary, null, 2));

// ---- Markdown 证据 ----
const lines = [];
lines.push('# GameJam 交付系统 · 逐条验收证据（请求 / 预期 / 实际）', '');
lines.push(`- 生成时间：${generatedAt}`);
lines.push(`- 后端地址：${API}`);
lines.push(`- 数据库：MySQL 8.4 · gamejam_db（真实存取，非模拟数据）`);
lines.push(`- 复现：\`node tools/acceptance.mjs\`（先启动 SpringBoot，使用空库）`);
lines.push(`- 汇总：**${passedCases} / ${records.length} 条通过**；Java 业务接口 **${endpoints.filter((e) => e.failed === 0).length} / ${endpoints.length} 全部有通过证据**（另 ${records.length - business.length} 条辅助验证）`, '');
lines.push('> 每条用例都包含：真实请求（方法/路径/鉴权/请求体或上传文件）→ 预期（HTTP 状态 + 断言）→ 实际响应 → 结论。原始记录见 `raw/` 目录与 `api-evidence.json`。', '');
lines.push('## 一、接口覆盖总表', '');
lines.push('| Java 业务接口 | 控制器 | 用例数 | 通过 |', '|---|---|---|---|');
for (const e of endpoints) lines.push(`| \`${e.endpoint}\` | ${e.handler} | ${e.cases} | ${e.failed === 0 ? '✅ ' + e.passed + '/' + e.cases : '❌ ' + e.passed + '/' + e.cases} |`);
lines.push('');
lines.push('## 二、逐条验收明细', '');
for (const e of endpoints) {
  lines.push(`### ${e.endpoint}`, '', `- 代码位置：\`backend/src/main/java/com/example/gamejam/${e.source}\` · ${e.handler}`, '');
  for (const c of business.filter((x) => x.endpoint === e.endpoint)) {
    const reqBody = c.request.body ? '`' + JSON.stringify(c.request.body).slice(0, 300) + '`' : '（无）';
    const act = typeof c.actual.body === 'string' ? c.actual.body : JSON.stringify(c.actual.body);
    lines.push(`- **#${c.id} ${c.name}** ${c.pass ? '✅ 通过' : '❌ 未通过'}`);
    lines.push(`  - 请求：\`${c.request.method} ${c.request.path}\` · 身份：${c.request.auth} · 请求体/表单：${reqBody}`);
    lines.push(`  - 预期：HTTP ${c.expected.httpStatus} — ${c.expected.assertion}`);
    lines.push(`  - 实际：HTTP ${c.actual.httpStatus} — ${act.length > 500 ? act.slice(0, 500) + '…' : act}`);
    if (!c.pass) lines.push(`  - 失败原因：${c.failReason}`);
  }
  lines.push('');
}
const aux = safeCases.filter((c) => c.javaSource === 'config/UploadConfig.java');
if (aux.length) {
  lines.push('## 三、辅助验证（非 Java 业务接口）', '');
  for (const c of aux) lines.push(`- **#${c.id} ${c.name}** ${c.pass ? '✅' : '❌'}：\`${c.request.method} ${c.request.path}\` → HTTP ${c.actual.httpStatus}`);
  lines.push('');
}
fs.writeFileSync(path.join(OUT, 'api-evidence.md'), lines.join('\n'));

// ---- 排期专项证据 ----
fs.writeFileSync(path.join(OUT, 'schedule-evidence.json'), JSON.stringify({
  generatedAt,
  scenario: '团队截止 +120 分钟；唯一会做素材的赵敏被设为暂不可用 40 分钟 → 重排 → 组长确认方案 C（缩减范围）',
  baseline: captured.baseline, afterBlock: captured.afterBlock, replan: captured.replan, apply: captured.apply,
}, null, 2).replace(new RegExp(Array.from(tokens.keys()).join('|'), 'g'), m => `<${tokens.get(m)}-token>`));

console.log('================ 逐条验收汇总 ================');
console.log(`用例：${passedCases}/${records.length} 通过`);
console.log(`Java 业务接口：${endpoints.filter((e) => e.failed === 0).length}/${endpoints.length} 全部有通过证据`);
if (failures.length) {
  console.log('失败用例：');
  for (const f of failures) console.log(`  #${f.id} ${f.name} [${f.endpoint}] -> ${f.failReason}`);
}
console.log('证据目录：' + OUT);
if (error) { console.error('脚本异常：', error.stack); process.exitCode = 1; }
if (failures.length) process.exitCode = 1;
