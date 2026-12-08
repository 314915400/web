/* 前端底子：fetch 调后端 CRUD + textContent 防 XSS + Canvas 初始化 */
(function () {
  'use strict';

  // 接口地址：页面由后端托管用相对路径；双击 file:// 打开写完整地址
  const API = location.protocol === 'file:'
    ? 'http://localhost:8080/api/students'
    : '/api/students';

  const list = document.getElementById('list');
  const tip = document.getElementById('tip');

  // GET：渲染列表（textContent 写文本，防止 XSS）
  function load() {
    fetch(API)
      .then(res => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(data => {
        list.textContent = '';
        if (!data.length) {
          const tr = document.createElement('tr');
          const td = document.createElement('td');
          td.colSpan = 5; td.className = 'text-center text-secondary';
          td.textContent = '暂无数据（先提交一条，或确认后端已启动）';
          tr.appendChild(td); list.appendChild(tr);
          return;
        }
        data.forEach(s => {
          const tr = document.createElement('tr');
          [s.name || '—', s.sid || '—', s.className || '—',
           s.score === null || s.score === undefined ? '未录入' : s.score]
            .forEach(text => {
              const td = document.createElement('td');
              td.textContent = text; tr.appendChild(td);
            });
          const td = document.createElement('td');
          const del = document.createElement('button');
          del.className = 'btn btn-sm btn-outline-danger';
          del.textContent = '删除';
          del.onclick = () => fetch(API + '/' + s.id, { method: 'DELETE' }).then(load);
          td.appendChild(del); tr.appendChild(td);
          list.appendChild(tr);
        });
      })
      .catch(() => {
        list.textContent = '';
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5; td.className = 'text-center text-danger';
        td.textContent = '加载失败，请确认后端已启动（http://localhost:8080）';
        tr.appendChild(td); list.appendChild(tr);
      });
  }

  // POST：表单提交
  document.getElementById('form').addEventListener('submit', function (e) {
    e.preventDefault();
    const data = new FormData(this);
    const body = {
      name: data.get('name'),
      sid: data.get('sid'),
      className: data.get('className'),
      score: data.get('score') === '' ? null : Number(data.get('score'))
    };
    fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
      .then(res => res.json())
      .then(r => {
        tip.textContent = '提交成功，记录号 ' + r.id;
        tip.className = 'small mt-2 text-success';
        this.reset(); load();
      }.bind(this))
      .catch(() => { tip.textContent = '提交失败，请确认后端已启动'; tip.className = 'small mt-2 text-danger'; });
  });

  document.getElementById('reload').onclick = load;

  // Canvas 底子：画个网格占位，后续项目可在此做图表/动画
  const ctx = document.getElementById('canvas').getContext('2d');
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
  for (let x = 0; x <= 600; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 120); ctx.stroke(); }
  for (let y = 0; y <= 120; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(600, y); ctx.stroke(); }
  ctx.fillStyle = '#94a3b8'; ctx.font = '14px sans-serif';
  ctx.fillText('Canvas 预留区（第11/12周工具）', 16, 66);

  load();
})();
