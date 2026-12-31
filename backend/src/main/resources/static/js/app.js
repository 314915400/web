/* ============================================================
   GameJam 交付系统 · 前端主脚本
   视图：入口 / 工作台 / 头脑风暴 / 投票 / 待办交付 / 职责展厅 / 主页面 / 统计
   ============================================================ */
(function(){
  'use strict';
  var TOKEN_KEY='gamejam_token';
  var token=localStorage.getItem(TOKEN_KEY)||'';
  var state={team:null,me:null,phase:'brainstorm',view:'entry',bgIndex:0,bgTimer:null,roleFilter:'',
             ideaMode:'deck',ideas:[],deck:null};

  // 后端基地址：由后端托管时用相对路径；直接双击 html (file://) 打开时指向本地 8080
  var API_BASE=location.protocol==='file:'?'http://localhost:8080':'';
  function asset(p){ return p?API_BASE+p:p; }   // /uploads/xxx 交付文件在 file:// 下补全域名

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){
    return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c];});}
  function api(path,opt){
    opt=opt||{}; opt.headers=opt.headers||{};
    if(token) opt.headers['X-Token']=token;
    return fetch(API_BASE+'/api'+path,opt).then(function(r){return r.json().then(function(j){
      if(!j.success) throw new Error(j.message||'请求失败'); return j.data;
    });});
  }
  function post(path,body){return api(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})});}
  function put(path,body){return api(path,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})});}
  function toast(msg,isErr){
    var t=document.getElementById('toast');
    t.innerHTML='<div class="alert '+(isErr?'alert-danger':'alert-success')+' shadow py-2 px-3 mb-0">'+esc(msg)+'</div>';
    setTimeout(function(){t.innerHTML='';},3200);
  }
  function fail(e){toast(e.message||String(e),true);}

  // ---------- 视图切换 ----------
  function go(view){
    if(!token && view!=='entry'){view='entry';}
    state.view=view;
    document.querySelectorAll('.view').forEach(function(v){v.classList.add('d-none');});
    var el=document.getElementById('view-'+view); if(el) el.classList.remove('d-none');
    document.querySelectorAll('#mainNav .nav-link').forEach(function(a){
      a.classList.toggle('active',a.dataset.view===view);
    });
    if(location.hash!=='#'+view) location.hash=view;
    var loaders={workspace:loadWorkspace,brainstorm:loadIdeas,voting:loadVoting,
                 tasks:loadTasks,gallery:loadGallery,mainpage:loadMainPage,stats:loadStats,schedule:loadSchedule};
    if(loaders[view]) loaders[view]().catch(fail);
    refreshNotifBadge();
  }
  window.addEventListener('hashchange',function(){
    var v=location.hash.replace('#','');
    if(v&&v!==state.view&&['workspace','brainstorm','voting','tasks','gallery','mainpage','stats','schedule'].includes(v)) go(v);
  });

  // ---------- 身份与登录态 ----------
  // 兼容两种返回：创建/加入返回 {team, member}；team/info 返回 {team, members, me}
  function applySession(data){
    var mem=data.member||data.me;
    token=mem.token; localStorage.setItem(TOKEN_KEY,token);
    state.me=mem; state.team=data.team; state.phase=data.team.phase;
    document.getElementById('mainNav').style.display='flex';
    document.getElementById('notifBtn').classList.remove('d-none');
    document.getElementById('logoutBtn').classList.remove('d-none');
    document.getElementById('teamTitle').textContent='当前小组：'+data.team.name+'（'+mem.nickname+' · '+mem.role+'）';
    refreshNotifBadge(); go('workspace');
  }
  function boot(){
    if(token){
      api('/team/info').then(function(d){applySession(d);}).catch(function(){token='';localStorage.removeItem(TOKEN_KEY);go('entry');});
    }else{
      var v=location.hash.replace('#','');
      go(['workspace','brainstorm','voting','tasks','gallery','mainpage','stats','schedule'].includes(v)?v:'entry');
    }
  }

  // ---------- 入口表单 ----------
  document.getElementById('createForm').addEventListener('submit',function(e){
    e.preventDefault(); var f=new FormData(e.target);
    post('/team/create',{name:f.get('name'),password:f.get('password'),description:f.get('description'),
      leaderName:f.get('leaderName'),role:f.get('role'),note:f.get('note')})
      .then(applySession).catch(fail);
  });
  document.getElementById('joinForm').addEventListener('submit',function(e){
    e.preventDefault(); var f=new FormData(e.target);
    post('/team/join',{name:f.get('name'),password:f.get('password'),nickname:f.get('nickname'),
      role:f.get('role'),note:f.get('note')}).then(function(d){
        applySession(d);
        toast(d.rejoined ? '欢迎回来，'+d.member.nickname+'！已恢复你原来的身份'
                         : '已加入小组，欢迎 '+d.member.nickname);
      }).catch(fail);
  });
  document.getElementById('logoutBtn').onclick=function(){
    token='';localStorage.removeItem(TOKEN_KEY);
    document.getElementById('mainNav').style.display='none';
    document.getElementById('notifBtn').classList.add('d-none');
    document.getElementById('logoutBtn').classList.add('d-none');
    document.getElementById('teamTitle').textContent='';
    go('entry');
    toast('已退出。回到这里填「组名+密码+你之前用过的昵称」即可登回原身份');
  };

  // ---------- 工作台 ----------
  var PHASES=[['brainstorm','① 头脑风暴'],['voting','② 投票定主创意'],['delivery','③ 要求卡与交付']];
  function loadWorkspace(){
    return api('/team/info').then(function(d){
      state.team=d.team;state.me=d.me;state.phase=d.team.phase;
      document.getElementById('teamTitle').textContent='当前小组：'+d.team.name+'（'+d.me.nickname+' · '+d.me.role+'）';
      document.getElementById('wsSub').textContent=d.team.description||'GameJam 小组工作台';
      var cur=PHASES.findIndex(function(p){return p[0]===d.team.phase;});
      document.getElementById('phaseBar').innerHTML=PHASES.map(function(p,i){
        return '<span class="phase-step '+(i===cur?'on':(i<cur?'done':''))+'">'+p[1]+'</span>';
      }).join('')+'<span class="ms-auto small text-secondary">当前：'+(d.team.phase==='brainstorm'?'头脑风暴':d.team.phase==='voting'?'投票':'交付')+'</span>';
      var act='';
      if(d.me.leader){
        if(d.team.phase==='brainstorm') act='<button class="btn btn-gold btn-sm" data-phase="voting">进入投票环节 →</button>';
        if(d.team.phase==='voting') act='<button class="btn btn-gold btn-sm" data-phase="delivery">进入交付环节 →</button>';
      }else{
        act='<span class="small text-secondary">阶段由组长推进；你已完成加入并选定职责</span>';
      }
      document.getElementById('phaseActions').innerHTML=act;
      document.querySelectorAll('#phaseActions [data-phase]').forEach(function(b){
        b.onclick=function(){post('/team/phase',{phase:b.dataset.phase}).then(function(){toast('阶段已切换');loadWorkspace();}).catch(fail);};
      });
      document.getElementById('memberList').innerHTML=d.members.map(function(m){
        return '<div class="d-flex justify-content-between align-items-center py-2 border-bottom">'
          +'<div><b>'+esc(m.nickname)+'</b> '+(m.leader?'<span class="badge bg-warning text-dark ms-1">组长</span>':'')
          +'<div class="small text-secondary">'+esc(m.note||'—')+'</div></div>'
          +'<span class="role-tag '+esc(m.role)+'">'+esc(m.role)+'</span></div>';
      }).join('');
    });
  }

  // ---------- 头脑风暴 ----------
  function loadIdeas(){
    return api('/ideas').then(function(rows){
      state.ideas=rows; state.deck=null;   // 重新进入回到「未表态」队列
      renderIdeaList(rows);
      renderDeck();
    });
  }

  /* ---- 列表模式渲染 ---- */
  function renderIdeaList(rows){
    document.getElementById('ideaGrid').innerHTML=rows.length?rows.map(function(i){
      return '<div class="col-md-6"><div class="card p-3 idea-card '+(i.mine?'mine':'')+'">'
        +'<div class="d-flex justify-content-between align-items-start mb-2">'
        +'<span class="anon-tag">'+(i.mine?'我的匿名创意卡':'匿名创意卡')+'</span>'
        +'<span class="small text-secondary">❤ '+i.likes+' · '+i.commentCount+' 条意见 · '+i.votes+' 票</span></div>'
        +'<h3 class="h6 page-title mb-1">'+esc(i.summary)+'</h3>'
        +'<p class="small text-secondary mb-2">'+esc(i.detail||'—')+'</p>'
        +(i.refImage?'<img src="'+esc(i.refImage)+'" class="img-fluid rounded mb-2" style="max-height:160px;object-fit:cover">':'')
        +'<div class="d-flex gap-2 flex-wrap align-items-center">'
        +'<button class="btn btn-sm btn-outline-purple" data-comment="'+i.id+'">💬 意见/回复</button>'
        +(i.myReaction?'<span class="small text-secondary">你已'+(i.myReaction==='LIKE'?'❤ 喜欢':'✕ 跳过')+'</span>':'')
        +(i.mine?'<button class="btn btn-sm btn-gold" data-edit="'+i.id+'">✏️ 修改卡片</button>':'')
        +'</div></div></div>';
    }).join(''):'<div class="col-12"><div class="alert alert-light">还没有创意卡，点右上角「制作创意卡」开始</div></div>';
    document.querySelectorAll('[data-comment]').forEach(function(b){b.onclick=function(){openComments(b.dataset.comment);};});
    document.querySelectorAll('[data-edit]').forEach(function(b){b.onclick=function(){openEditIdea(b.dataset.edit);};});
  }

  /* ============================================================
     Tinder 式滑动创意卡
     左滑 = 不喜欢(PASS) · 右滑 = 喜欢(LIKE) · 轻点卡片/💬 = 看评论
     ============================================================ */
  var deck={drag:null};   // 当前拖拽状态 {card,id,sx,sy,dx,dy,moved}

  function deckQueue(){
    // state.deck.list 存在 = 「重新滑一遍」的自定义队列；否则是「我还没表态的卡」
    if(state.deck&&state.deck.list) return state.deck.list.slice(state.deck.idx||0);
    return state.ideas.filter(function(i){return !i.myReaction;});
  }
  function deckCardHtml(i){
    var img=i.refImage?'<img class="deck-img" src="'+esc(i.refImage)+'" alt="参考图" onerror="this.style.display=\'none\'">':'';
    return '<div class="deck-badges">'
      +'<span class="anon-tag">匿名创意卡</span>'
      +(i.mine?'<span class="badge bg-warning text-dark">我的</span>':'')
      +'<span class="deck-votes">🏆 '+i.votes+' 票</span></div>'
      +'<h3 class="deck-title">'+esc(i.summary)+'</h3>'
      +'<p class="deck-detail">'+esc(i.detail||'（暂无详细介绍）')+'</p>'
      +img
      +'<div class="deck-foot"><span class="dk-like">❤ '+i.likes+' 喜欢</span><span>💬 '+i.commentCount+' 条意见</span>'
      +'<span class="dk-cta">轻点卡片看评论 →</span></div>'
      +'<div class="stamp like">喜欢</div><div class="stamp pass">跳过</div>';
  }
  function renderDeck(){
    var stage=document.getElementById('deckStage'), empty=document.getElementById('deckEmpty');
    var rest=deckQueue(), total, seen;
    if(state.deck&&state.deck.list){ total=state.deck.list.length; seen=state.deck.idx||0; }
    else { total=state.ideas.length; seen=total-rest.length; }
    document.getElementById('deckProgress').textContent=total?('已看 '+seen+' / '+total):'还没有创意卡';
    var disabled=!rest.length;
    ['deckLike','deckPass','deckComment'].forEach(function(id){document.getElementById(id).disabled=disabled;});
    if(disabled){ stage.innerHTML=''; empty.classList.remove('d-none'); return; }
    empty.classList.add('d-none');
    // 只渲染最上面 3 张：深度大的先插入（底层），顶部卡最后插入（最上层）
    var n=Math.min(rest.length,3), html='';
    for(var k=n-1;k>=0;k--){
      var i=rest[k], depth=k===0?'top':'depth-'+k;
      html+='<div class="deck-card '+depth+'" data-idea="'+i.id+'">'+deckCardHtml(i)+'</div>';
    }
    stage.innerHTML=html;
    var top=stage.querySelector('.deck-card.top');
    if(top){
      top.addEventListener('pointerdown',function(e){
        if(e.button!==undefined&&e.button!==0) return;
        deck.drag={card:top,id:Number(top.dataset.idea),sx:e.clientX,sy:e.clientY,dx:0,dy:0,moved:false};
        top.classList.add('dragging');
        if(top.setPointerCapture) try{top.setPointerCapture(e.pointerId);}catch(_){}
      });
    }
  }
  document.addEventListener('pointermove',function(e){
    var d=deck.drag; if(!d) return;
    d.dx=e.clientX-d.sx; d.dy=e.clientY-d.sy;
    if(Math.abs(d.dx)>4||Math.abs(d.dy)>4) d.moved=true;
    d.card.style.transform='translate('+d.dx+'px,'+d.dy+'px) rotate('+(d.dx*0.06)+'deg)';
    var lk=d.card.querySelector('.stamp.like'), ps=d.card.querySelector('.stamp.pass');
    if(lk) lk.style.opacity=Math.max(0,Math.min(1,d.dx/110));
    if(ps) ps.style.opacity=Math.max(0,Math.min(1,-d.dx/110));
  });
  document.addEventListener('pointerup',function(e){
    var d=deck.drag; if(!d) return; deck.drag=null;
    d.card.classList.remove('dragging');
    var lk=d.card.querySelector('.stamp.like'), ps=d.card.querySelector('.stamp.pass');
    if(Math.abs(d.dx)>110){ swipeIdea(d.id, d.dx>0?'LIKE':'PASS', d.card); return; }
    // 没到阈值：弹回原位；若几乎没动 = 轻点 → 打开评论
    d.card.style.transform=''; if(lk) lk.style.opacity=0; if(ps) ps.style.opacity=0;
    if(!d.moved) openComments(d.id);
  });
  document.addEventListener('pointercancel',function(){
    var d=deck.drag; if(!d) return; deck.drag=null;
    d.card.classList.remove('dragging'); d.card.style.transform='';
    var lk=d.card.querySelector('.stamp.like'), ps=d.card.querySelector('.stamp.pass');
    if(lk) lk.style.opacity=0; if(ps) ps.style.opacity=0;
  });
  function swipeIdea(id, action, cardEl){
    var idea=state.ideas.filter(function(x){return x.id===id;})[0];
    if(idea){
      var was=idea.myReaction;
      if(was!=='LIKE'&&action==='LIKE') idea.likes=(idea.likes||0)+1;
      if(was==='LIKE'&&action!=='LIKE') idea.likes=Math.max(0,(idea.likes||0)-1);
      idea.myReaction=action;
    }
    if(cardEl){
      cardEl.classList.add(action==='LIKE'?'fly-right':'fly-left');
      var lk=cardEl.querySelector('.stamp.like'), ps=cardEl.querySelector('.stamp.pass');
      if(action==='LIKE'&&lk) lk.style.opacity=1;
      if(action==='PASS'&&ps) ps.style.opacity=1;
    }
    post('/ideas/'+id+'/react',{action:action}).then(function(d){
      if(idea) idea.likes=d.likes;
    }).catch(fail);
    if(state.deck&&state.deck.list) state.deck.idx=(state.deck.idx||0)+1;
    setTimeout(function(){ renderDeck(); renderIdeaList(state.ideas); }, 280);
  }
  document.getElementById('deckLike').onclick=function(){
    var top=document.querySelector('#deckStage .deck-card.top'); if(top) swipeIdea(Number(top.dataset.idea),'LIKE',top);
  };
  document.getElementById('deckPass').onclick=function(){
    var top=document.querySelector('#deckStage .deck-card.top'); if(top) swipeIdea(Number(top.dataset.idea),'PASS',top);
  };
  document.getElementById('deckComment').onclick=function(){
    var top=document.querySelector('#deckStage .deck-card.top'); if(top) openComments(Number(top.dataset.idea));
  };
  document.getElementById('deckRestart').onclick=function(){
    state.deck={list:state.ideas.slice(),idx:0}; renderDeck();
  };
  document.querySelectorAll('#ideaModeSwitch button').forEach(function(b){
    b.onclick=function(){
      state.ideaMode=b.dataset.mode;
      document.querySelectorAll('#ideaModeSwitch button').forEach(function(x){x.classList.toggle('on',x.dataset.mode===state.ideaMode);});
      document.getElementById('deckMode').classList.toggle('d-none',state.ideaMode!=='deck');
      document.getElementById('listMode').classList.toggle('d-none',state.ideaMode!=='list');
    };
  });
  var ideaCache=[];
  function openEditIdea(id){
    api('/ideas').then(function(rows){
      ideaCache=rows;
      var i=rows.find(function(x){return String(x.id)===String(id);});
      var f=document.getElementById('ideaForm');
      f.editId.value=i.id;f.summary.value=i.summary;f.detail.value=i.detail||'';f.refImage.value=i.refImage||'';
      document.querySelector('#ideaModal .modal-title').textContent='修改我的匿名创意卡';
      bootstrap.Modal.getOrCreateInstance(document.getElementById('ideaModal')).show();
    }).catch(fail);
  }
  document.getElementById('ideaForm').addEventListener('submit',function(e){
    e.preventDefault();var f=new FormData(e.target),id=f.get('editId');
    var body={summary:f.get('summary'),detail:f.get('detail'),refImage:f.get('refImage')};
    (id?put('/ideas/'+id,body):post('/ideas',body))
      .then(function(){toast(id?'卡片已修改':'创意卡已加入卡组');bootstrap.Modal.getInstance(document.getElementById('ideaModal')).hide();e.target.reset();loadIdeas();})
      .catch(fail);
  });
  // 打开modal新建时复位标题
  document.getElementById('ideaModal').addEventListener('show.bs.modal',function(){
    document.querySelector('#ideaModal .modal-title').textContent='制作匿名创意卡';
    document.getElementById('ideaForm').editId.value='';
    document.getElementById('ideaForm').reset();
  });

  function openComments(ideaId){
    document.getElementById('commentForm').ideaId.value=ideaId;
    document.getElementById('commentForm').parentId.value='';
    document.getElementById('commentTitle').textContent='意见与回复';
    api('/ideas/'+ideaId+'/comments').then(function(list){renderComments(list);});
    bootstrap.Modal.getOrCreateInstance(document.getElementById('commentModal')).show();
  }
  function renderComments(list){
    document.getElementById('commentList').innerHTML=list.length?list.map(function(c){
      return '<div class="notif-item '+(c.isMine?'':'')+'" style="margin-left:'+(c.parentId?'24px':'0')+'">'
        +'<div><b>'+esc(c.authorName)+'</b> '+(c.ownerReply?'<span class="anon-tag">卡片制作者</span>':'')
        +' <span class="small text-secondary">'+esc((c.createdAt||'').slice(0,16).replace('T',' '))+'</span></div>'
        +'<div>'+esc(c.content)+'</div>'
        +'<button class="btn btn-link btn-sm p-0" data-reply="'+c.id+'">回复</button></div>';
    }).join(''):'<div class="text-secondary small">还没有意见，来说说你的想法</div>';
    document.querySelectorAll('[data-reply]').forEach(function(b){
      b.onclick=function(){document.getElementById('commentForm').parentId.value=b.dataset.reply;toast('已选择回复，请输入内容');};
    });
  }
  document.getElementById('commentForm').addEventListener('submit',function(e){
    e.preventDefault();var f=new FormData(e.target),id=f.get('ideaId');
    post('/ideas/'+id+'/comments',{content:f.get('content'),parentId:f.get('parentId')||null})
      .then(function(){e.target.reset();e.target.ideaId.value=id;
        api('/ideas/'+id+'/comments').then(renderComments);refreshNotifBadge();toast('意见已发送');})
      .catch(fail);
  });

  // ---------- 投票 ----------
  function loadVoting(){
    return api('/ideas').then(function(rows){
      document.getElementById('voteGrid').innerHTML=rows.map(function(i){
        return '<div class="col-md-6"><div class="card p-3">'
          +'<div class="d-flex justify-content-between"><span class="anon-tag">匿名创意卡</span><span class="badge bg-warning text-dark">'+i.votes+' 票</span></div>'
          +'<h3 class="h6 page-title mt-2 mb-1">'+esc(i.summary)+'</h3><p class="small text-secondary">'+esc(i.detail||'')+'</p>'
          +'<button class="btn btn-primary btn-sm" data-vote="'+i.id+'">👍 投它一票</button></div></div>';
      }).join('')||'<div class="col-12"><div class="alert alert-light">还没有创意卡</div></div>';
      document.querySelectorAll('[data-vote]').forEach(function(b){
        b.onclick=function(){post('/ideas/'+b.dataset.vote+'/vote',{}).then(function(){toast('投票成功');loadVoting();}).catch(fail);};
      });
    });
  }
  document.getElementById('settleBtn').onclick=function(){
    post('/vote/settle',{}).then(function(d){toast('主创意已确定：'+d.mainIdea.summary);go('workspace');}).catch(fail);
  };

  // ---------- 待办与要求卡 ----------
  function loadTasks(){
    return api('/tasks').then(function(rows){
      document.getElementById('taskGrid').innerHTML=rows.length?rows.map(function(c){
        var ds=c.deliveries||[];
        return '<div class="col-md-6"><div class="card p-3">'
          +'<div class="d-flex justify-content-between align-items-center"><span class="role-tag '+esc(c.role)+'">'+esc(c.role)+'卡</span>'
          +'<span class="badge '+(c.status==='DONE'?'bg-success':'bg-secondary')+'">'+(c.status==='DONE'?'已交付':'待交付')+'</span></div>'
          +'<h3 class="h6 page-title mt-2 mb-1">'+esc(c.title)+'</h3>'
          +'<p class="small text-secondary mb-2">'+esc(c.params||'—')+'</p>'
          +'<div class="small text-secondary mb-2">交付通道：'+esc(c.allowedTypes)+' · 已交 '+ds.length+' 个文件</div>'
          +(c.myTodo?'<button class="btn btn-gold btn-sm" data-deliver="'+c.id+'">📤 我是'+esc(c.role)+'，去交付</button>'
                    :'<span class="small text-secondary">属于 '+esc(c.role)+' 职责组员待办</span>')
          +'</div></div>';
      }).join(''):'<div class="col-12"><div class="alert alert-light">还没有要求卡，点右上角制作</div></div>';
      document.querySelectorAll('[data-deliver]').forEach(function(b){
        b.onclick=function(){document.getElementById('deliverForm').taskCardId.value=b.dataset.deliver;
          bootstrap.Modal.getOrCreateInstance(document.getElementById('deliverModal')).show();};
      });
    });
  }
  document.getElementById('taskForm').addEventListener('submit',function(e){
    e.preventDefault();var f=new FormData(e.target);
    post('/tasks',{role:f.get('role'),title:f.get('title'),params:f.get('params'),allowedTypes:f.get('allowedTypes')})
      .then(function(){toast('要求卡已发布，对应职责组员会收到通知');bootstrap.Modal.getInstance(document.getElementById('taskModal')).hide();e.target.reset();loadTasks();})
      .catch(fail);
  });
  document.getElementById('deliverForm').addEventListener('submit',function(e){
    e.preventDefault();var f=new FormData(e.target),id=f.get('taskCardId');
    var fd=new FormData();fd.append('file',f.get('file'));fd.append('note',f.get('note')||'');
    api('/tasks/'+id+'/deliver',{method:'POST',body:fd})
      .then(function(){toast('交付成功');bootstrap.Modal.getInstance(document.getElementById('deliverModal')).hide();e.target.reset();loadTasks();refreshNotifBadge();})
      .catch(fail);
  });

  // ---------- 职责展厅 ----------
  function loadGallery(){
    var roles=['全部','策划','程序','音乐','美术'];
    document.getElementById('galleryFilter').innerHTML=roles.map(function(r){
      var v=r==='全部'?'':r;
      return '<button class="btn btn-sm '+(state.roleFilter===v?'btn-primary':'btn-outline-purple')+'" data-role="'+v+'">'+r+'</button>';
    }).join('');
    document.querySelectorAll('#galleryFilter [data-role]').forEach(function(b){
      b.onclick=function(){state.roleFilter=b.dataset.role;loadGallery();};
    });
    return api('/gallery'+(state.roleFilter?'?role='+encodeURIComponent(state.roleFilter):'')).then(function(rows){
      document.getElementById('galleryGrid').innerHTML=rows.length?rows.map(function(d){
        var preview=(d.fileType==='png'||d.fileType==='jpg')
          ?'<img src="'+esc(asset(d.filePath))+'" class="img-fluid rounded mb-2" style="max-height:170px;object-fit:cover">':'';
        var feat='';
        if(d.role==='策划'&&d.fileType==='docx') feat='<button class="btn btn-sm btn-outline-purple" data-doc="'+d.id+'">⭐ 设为首页策划文档</button>';
        if(d.role==='美术'&&d.fileType==='png') feat='<button class="btn btn-sm btn-outline-purple" data-bg="'+d.id+'">🖼 加入首页背景</button>';
        var rs=d.reviewStatus||'PENDING';
        var rsBadge=rs==='ACCEPTED'?'<span class="badge bg-success">已通过</span>':(rs==='REJECTED'?'<span class="badge bg-danger">已打回</span>':'<span class="badge bg-secondary">待验收</span>');
        var reviewBtns='';
        if(state.me&&state.me.leader&&rs==='PENDING')
          reviewBtns='<button class="btn btn-sm btn-outline-success" data-review-ok="'+d.id+'">✓ 通过</button> <button class="btn btn-sm btn-outline-danger" data-review-no="'+d.id+'">✕ 打回</button> ';
        return '<div class="col-md-4"><div class="card p-3">'+preview
          +'<span class="role-tag '+esc(d.role)+'">'+esc(d.role)+'</span> '
          +'<span class="badge bg-light text-dark">'+esc(d.fileType.toUpperCase())+'</span> '+rsBadge
          +'<h3 class="h6 page-title mt-2 mb-1">'+esc(d.fileName)+'</h3>'
          +'<div class="small text-secondary">'+esc(d.cardTitle)+' · 交付人：'+esc(d.memberName)+'</div>'
          +'<div class="small text-secondary mb-1">'+esc(d.note||'')+'</div>'
          +(d.reviewNote?'<div class="small text-danger mb-2">验收意见：'+esc(d.reviewNote)+'</div>':'')
          +'<a class="btn btn-sm btn-primary" href="'+esc(asset(d.filePath))+'" download="'+esc(d.fileName)+'">⬇ 下载</a> '+feat+' '+reviewBtns
          +'</div></div>';
      }).join(''):'<div class="col-12"><div class="alert alert-light">暂无交付物</div></div>';
      document.querySelectorAll('[data-doc]').forEach(function(b){b.onclick=function(){
        post('/featured/design-doc',{deliveryId:b.dataset.doc}).then(function(){toast('已设为首页策划文档');}).catch(fail);};});
      document.querySelectorAll('[data-bg]').forEach(function(b){b.onclick=function(){
        post('/featured/art-bg',{deliveryId:b.dataset.bg}).then(function(){toast('已加入首页背景图');}).catch(fail);};});
      document.querySelectorAll('[data-review-ok]').forEach(function(b){b.onclick=function(){
        post('/deliveries/'+b.dataset.reviewOk+'/review',{status:'ACCEPTED',note:'通过验收'}).then(function(){toast('已通过验收，已通知交付人');loadGallery();}).catch(fail);};});
      document.querySelectorAll('[data-review-no]').forEach(function(b){b.onclick=function(){
        var note=window.prompt('打回原因（必填，会通知交付人重新交付）：','请按需求说明修改后重新交付'); if(note===null) return;
        post('/deliveries/'+b.dataset.reviewNo+'/review',{status:'REJECTED',note:note}).then(function(){toast('已打回，已通知交付人');loadGallery();}).catch(fail);};});
    });
  }

  // ---------- 主页面 ----------
  function loadMainPage(){
    return Promise.all([api('/main'), api('/team/info').catch(function(){return null;})]).then(function(res){
      var d=res[0];
      if(res[1]&&res[1].members) state.members=res[1].members;   // 海报需要成员列表
      state.mainData=d;   // 项目海报导出使用
      var main=d.mainIdea;
      document.getElementById('mainHero').innerHTML=
        '<span class="badge bg-warning text-dark mb-2">主创意</span>'
        +'<h1 class="h2 fw-bold mb-2">'+(main?esc(main.summary):'尚未投票确定主创意')+'</h1>'
        +'<p class="mb-1" style="opacity:.9">'+(main?esc(main.detail||''):esc(d.team.description||''))+'</p>'
        +'<div class="small mt-2" style="opacity:.75">'+esc(d.team.name)+' · '+d.stats.members+' 名成员 · '+d.stats.ideas+' 个创意 · '+d.stats.votes+' 票</div>';
      // 美术 png 全部展示为背景（自动轮播）
      var bgs=d.artBackgrounds||[];
      if(bgs.length){
        var show=function(){document.getElementById('bgLayer').style.backgroundImage='url('+asset(bgs[state.bgIndex%bgs.length].filePath)+')';};
        show(); clearInterval(state.bgTimer);
        if(bgs.length>1) state.bgTimer=setInterval(function(){state.bgIndex=(state.bgIndex+1)%bgs.length;show();},3500);
      }else{
        clearInterval(state.bgTimer);
        document.getElementById('bgLayer').style.backgroundImage='';
      }
      var extra='';
      if(d.designDoc) extra+='<div class="col-md-6"><div class="card p-3"><h2 class="h6 page-title">📄 精选策划文档</h2>'
        +'<p class="small">'+esc(d.designDoc.fileName)+'</p>'
        +'<a class="btn btn-gold btn-sm" href="'+esc(asset(d.designDoc.filePath))+'" download="'+esc(d.designDoc.fileName)+'">下载策划 docx</a></div></div>';
      extra+='<div class="col-md-6"><div class="card p-3"><h2 class="h6 page-title">🖼 美术背景图（'+bgs.length+' 张）</h2>'
        +(bgs.length?'<div class="d-flex gap-2 flex-wrap">'+bgs.map(function(b){
            return '<img src="'+esc(asset(b.filePath))+'" style="width:86px;height:60px;object-fit:cover;border-radius:6px">';}).join('')+'</div>'
          :'<p class="small text-secondary mb-0">前往「职责展厅」，把美术组交付的 png 加入首页背景</p>')+'</div></div>';
      document.getElementById('mainExtras').innerHTML=extra;
    });
  }

  // ---------- 统计：ECharts + Canvas ----------
  function renderHealth(h){
    var el=document.getElementById('healthCard'); if(!el) return;
    var gradeClass = {'优秀':'excellent','良好':'good','需关注':'warn','风险较高':'bad'}[h.grade]||'good';
    var b=h.breakdown||{};
    var rows=[['交付完成',b.delivery,30],['验收通过',b.acceptance,25],['排期可行',b.schedule,25],['团队均衡',b.balance,10],['决策完成',b.decision,10]];
    el.innerHTML='<h2 class="h6 page-title mb-2">项目健康度（后端实时计算）</h2>'
      +'<div class="health-top"><div><span class="health-score">'+h.score+'<small>/ 100</small></span></div>'
      +'<span class="health-grade '+gradeClass+'">'+esc(h.grade)+'</span></div>'
      +'<p class="health-note">评分口径：交付完成 30 + 验收通过 25 + 排期可行 25 + 团队均衡 10 + 决策完成 10，全部根据数据库与排期实算，不写死。</p>'
      +'<div class="health-bars">'+rows.map(function(r){
          var pct=Math.max(0,Math.min(100,Math.round((r[1]||0)/r[2]*100)));
          return '<div class="hb-row"><span>'+r[0]+'</span><div class="hb-track"><div class="hb-fill" style="width:'+pct+'%"></div></div><b>'+r[1]+'/'+r[2]+'</b></div>';
        }).join('')+'</div>';
  }
  function renderRisks(h){
    var el=document.getElementById('riskList'); if(!el) return;
    var lv={high:'高',medium:'中',low:'低'};
    var list=h.risks||[];
    el.innerHTML=list.map(function(r){
      return '<div class="risk-item '+esc(r.level)+'"><span class="risk-dot"></span><div style="flex:1"><b>'+esc(r.title)+'</b><p>'+esc(r.detail||'')+'</p></div><span class="risk-level">'+(lv[r.level]||'低')+'</span></div>';
    }).join('')||'<div class="text-secondary">暂无风险</div>';
  }
  function loadStats(){
    return api('/stats').then(function(d){
      var r=d.byRole, roles=Object.keys(r);
      var rc=echarts.getInstanceByDom(document.getElementById('roleChart'))||echarts.init(document.getElementById('roleChart'));
      rc.setOption({tooltip:{trigger:'axis'},legend:{data:['要求卡总数','已交付','验收通过']},
        xAxis:{type:'category',data:roles},yAxis:{type:'value'},
        series:[{name:'要求卡总数',type:'bar',data:roles.map(function(x){return r[x].total;}),itemStyle:{color:'#7C3AED',borderRadius:[6,6,0,0]}},
                {name:'已交付',type:'bar',data:roles.map(function(x){return r[x].done;}),itemStyle:{color:'#F5B301',borderRadius:[6,6,0,0]}},
                {name:'验收通过',type:'bar',data:roles.map(function(x){return r[x].accepted||0;}),itemStyle:{color:'#22C55E',borderRadius:[6,6,0,0]}}]},true);
      var vc=echarts.getInstanceByDom(document.getElementById('voteChart'))||echarts.init(document.getElementById('voteChart'));
      var vRaw=(d.ideaLabels||[]).map(function(s,i){return {name:s,votes:(d.ideaVotes||[])[i]||0};}).sort(function(a,b){return a.votes-b.votes;});
      vc.setOption({tooltip:{trigger:'axis',axisPointer:{type:'shadow'},formatter:function(ps){var p=ps[0];return esc(vRaw[p.dataIndex].name)+'<br>得票：<b>'+p.value+'</b> 票';}},
        grid:{left:10,right:38,top:8,bottom:8,containLabel:true},
        xAxis:{type:'value',minInterval:1,splitLine:{lineStyle:{color:'#F0EBFA'}},axisLabel:{fontSize:10,color:'#9A90B8'}},
        yAxis:{type:'category',data:vRaw.map(function(x){return x.name.length>9?x.name.slice(0,9)+'…':x.name;}),axisLabel:{fontSize:11,color:'#5B4B86'}},
        series:[{type:'bar',data:vRaw.map(function(x){return x.votes;}),barMaxWidth:16,itemStyle:{color:'#7C3AED',borderRadius:[0,6,6,0]},label:{show:true,position:'right',color:'#F5B301',fontWeight:'bold'}}]},true);
      // 交付验收状态分布（环形图）
      var rd=d.reviewDist||{};
      var pie=echarts.getInstanceByDom(document.getElementById('reviewChart'))||echarts.init(document.getElementById('reviewChart'));
      pie.setOption({tooltip:{trigger:'item',formatter:'{b}：{c} 个（{d}%）'},
        legend:{bottom:0,itemWidth:12,itemHeight:8,textStyle:{fontSize:11,color:'#5B4B86'}},
        series:[{type:'pie',radius:['46%','72%'],center:['50%','44%'],avoidLabelOverlap:true,
          label:{formatter:'{b}\n{c}',fontSize:11,color:'#4B3F6B'},
          data:[{name:'已通过',value:rd.accepted||0,itemStyle:{color:'#22C55E'}},
                {name:'待验收',value:rd.pending||0,itemStyle:{color:'#F5B301'}},
                {name:'已打回',value:rd.rejected||0,itemStyle:{color:'#e11d48'}}]}]},true);
      // 成员贡献：交付数 / 验收通过 柱 + 排期工时折线
      var mc=d.memberContrib||[];
      var bar=echarts.getInstanceByDom(document.getElementById('memberChart'))||echarts.init(document.getElementById('memberChart'));
      bar.setOption({tooltip:{trigger:'axis',axisPointer:{type:'shadow'}},
        legend:{data:['交付数','验收通过','排期工时(分)'],bottom:0,itemWidth:12,itemHeight:8,textStyle:{fontSize:11,color:'#5B4B86'}},
        grid:{left:8,right:12,top:24,bottom:34,containLabel:true},
        xAxis:{type:'category',data:mc.map(function(x){return x.nickname;}),axisLabel:{fontSize:11,color:'#5B4B86'}},
        yAxis:[{type:'value',minInterval:1,splitLine:{lineStyle:{color:'#F0EBFA'}}},{type:'value',splitLine:{show:false}}],
        series:[
          {name:'交付数',type:'bar',data:mc.map(function(x){return x.deliveries;}),barMaxWidth:18,itemStyle:{color:'#7C3AED',borderRadius:[6,6,0,0]}},
          {name:'验收通过',type:'bar',data:mc.map(function(x){return x.accepted;}),barMaxWidth:18,itemStyle:{color:'#F5B301',borderRadius:[6,6,0,0]}},
          {name:'排期工时(分)',type:'line',yAxisIndex:1,data:mc.map(function(x){return x.loadMin||0;}),smooth:true,symbolSize:7,lineStyle:{color:'#22C55E',width:2.5},itemStyle:{color:'#22C55E'}}
        ]},true);
      if(d.health){ renderHealth(d.health); renderRisks(d.health); }
      // Canvas 装饰：紫黄流动粒子（第11/12周 Canvas 工具复用）
      var cv=document.getElementById('fxCanvas'),ctx=cv.getContext('2d');
      var w=cv.width=cv.clientWidth*2,h=cv.height=cv.clientHeight*2;ctx.scale(2,2);
      var pts=[];for(var i=0;i<26;i++)pts.push({x:Math.random()*cv.clientWidth,y:Math.random()*cv.clientHeight,
        vx:(Math.random()-.5)*1.2,vy:(Math.random()-.5)*1.2,r:2+Math.random()*3,c:i%3===0?'#F5B301':'#7C3AED'});
      if(state.fxRaf)cancelAnimationFrame(state.fxRaf);
      function tick(){ctx.clearRect(0,0,cv.clientWidth,cv.clientHeight);
        pts.forEach(function(p){p.x+=p.vx;p.y+=p.vy;
          if(p.x<0||p.x>cv.clientWidth)p.vx=-p.vx;if(p.y<0||p.y>cv.clientHeight)p.vy=-p.vy;
          ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=p.c;ctx.globalAlpha=.7;ctx.fill();});
        ctx.globalAlpha=1;state.fxRaf=requestAnimationFrame(tick);}
      tick();
    });
  }

  // ---------- 限时排期 / 重排 ----------
  function roleBarClass(role){ return 'sch-role-' + (role==='策划'?'ce':role==='程序'?'prog':role==='音乐'?'music':role==='美术'?'art':'other'); }
  function loadSchedule(){
    return Promise.all([api('/schedule'), api('/schedule/decisions').catch(function(){return [];})]).then(function(res){
      state.schedule=res[0]; state.decisions=res[1]; state.replan=null;
      renderSchedule(); renderDecisions(); renderSchOptions();
    });
  }
  function renderSchedule(){
    var d=state.schedule; if(!d) return;
    var feas=d.feasible ? '<span class="badge bg-success">可按时交付</span>' : '<span class="badge bg-danger">会超时 '+d.overMin+' 分钟</span>';
    var dlTxt = d.deadlineInMin==null ? '未设置（点上方设置截止）' : (Math.round(d.deadlineInMin)+' 分钟后（'+String(d.deadlineAt||'').replace('T',' ').slice(11,16)+'）');
    var chain = (d.criticalChain||[]).map(function(id){var it=d.items.filter(function(x){return x.taskId===id;})[0]; return it?esc(it.title):('#'+id);}).join(' → ');
    document.getElementById('schStatus').innerHTML =
      '<h2 class="h6 page-title mb-2">当前排期</h2><div class="sch-kpis">'
      +'<div><b>'+d.makespanMin+'<small> 分</small></b><span>预计完成</span></div>'
      +'<div><b>'+(d.deadlineInMin==null?'—':d.deadlineInMin)+'<small> 分</small></b><span>截止剩余</span></div>'
      +'<div><b>'+d.items.length+'</b><span>排期任务</span></div></div>'
      +'<div class="d-flex align-items-center gap-2 mt-2 flex-wrap">'+feas+'<span class="small text-secondary">截止：'+esc(dlTxt)+'</span></div>'
      +(chain?'<div class="small text-secondary mt-2">关键链：'+chain+'</div>':'');

    document.getElementById('schMembers').innerHTML=(d.members||[]).map(function(m){
      var bl=m.blockedMin>0 ? '<span class="badge bg-danger">暂不可用 '+esc(m.blockedMin)+' 分</span>' : '<span class="badge bg-success">可用</span>';
      return '<div class="sch-member"><div><b>'+esc(m.nickname)+'</b> <span class="role-tag '+esc(m.role)+'">'+esc(m.role)+'</span>'
        +'<div class="small text-secondary">技能：'+esc(m.skills||'—')+' · 已排 '+esc(m.loadMin)+' 分</div></div>'
        +'<div class="text-end">'+bl+'<br><button class="btn btn-sm btn-outline-purple mt-1" data-block="'+m.id+'" data-nick="'+esc(m.nickname)+'">模拟延期 40 分</button></div></div>';
    }).join('');
    document.querySelectorAll('#schMembers [data-block]').forEach(function(b){
      b.onclick=function(){
        post('/schedule/block',{memberId:Number(b.dataset.block),minutes:40,reason:b.dataset.nick+' 暂不可用 40 分钟（模拟延期）'})
          .then(function(){ toast('已把 '+b.dataset.nick+' 设为暂不可用 40 分钟'); return loadSchedule(); }).catch(fail);
      };
    });

    var c=d.constraints||{};
    var itemsC=[['dependencySatisfied','依赖满足'],['noSameMemberOverlap','同人无重叠'],['availabilityRespected','不可用时段'],['deadlineMet','截止达标']];
    document.getElementById('schConstraints').innerHTML=itemsC.map(function(x){
      var ok=c[x[0]]===true; return '<span class="sch-ck '+(ok?'ok':'bad')+'">'+(ok?'✓':'✗')+' '+x[1]+'</span>';
    }).join('');
    document.getElementById('schReasons').innerHTML=(d.reasons||[]).map(function(r){return '<li>'+esc(r)+'</li>';}).join('');

    var scale=Math.max(d.deadlineInMin||0, d.makespanMin||0, 1);
    var dl=d.deadlineInMin==null?null:Math.min(100,(d.deadlineInMin/scale)*100);
    document.getElementById('schTimeline').innerHTML=d.items.length?d.items.map(function(it){
      var left=it.startMin/scale*100, w=Math.max(2,(it.endMin-it.startMin)/scale*100);
      var slackTxt = (it.slackMin!=null) ? (it.slackMin>0
          ? '<span class="sch-slack">浮动 '+it.slackMin+' 分</span>'
          : '<span class="sch-slack zero">关键任务 · 浮动 0</span>') : '';
      return '<div class="sch-row"><div class="sch-label"><b>'+esc(it.title)+'</b> <span class="role-tag '+esc(it.role)+'">'+esc(it.role)+'</span>'+slackTxt
        +'<span class="small text-secondary">'+esc(it.assigneeName)+(it.optional?' · 可选':'')+((it.dependsOn&&it.dependsOn.length)?' · 前置 '+it.dependsOn.length+' 项':'')+'</span></div>'
        +'<div class="sch-track">'+(dl!=null?'<i class="sch-dl" style="left:'+dl+'%"></i>':'')
        +'<div class="sch-bar '+roleBarClass(it.role)+(it.critical?' critical':'')+'" style="left:'+left+'%;width:'+w+'%"><span>'+it.startMin+'–'+it.endMin+' 分</span></div></div></div>';
    }).join(''):'<div class="text-secondary small">还没有排期任务：创建要求卡时指定负责人/预计工时（在「待办交付」或 API 里），即可进入排期。</div>';
  }
  function renderSchOptions(){
    var rp=state.replan, box=document.getElementById('schOptions');
    if(!rp){ box.innerHTML='<span class="small text-secondary">点上方「重新排期并计算方案」生成建议。</span>'; return; }
    if(rp.options&&rp.options.length){
      box.innerHTML='<div class="mb-2">'+esc(rp.advice||'')+'</div>'+rp.options.map(function(o){
        var badge=o.feasible?'<span class="badge bg-success">可按时 · '+o.makespanMin+' 分</span>':'<span class="badge bg-secondary">仍超时 · '+o.makespanMin+' 分</span>';
        return '<div class="sch-opt '+(o.feasible?'ok':'')+'">'
          +'<div class="d-flex justify-content-between align-items-start gap-2 flex-wrap"><b>'+esc(o.title)+'</b>'+badge+'</div>'
          +'<div class="small mt-1">'+esc(o.summary||'')+'</div>'
          +((o.changes&&o.changes.length)?'<ul class="small mb-1">'+o.changes.map(function(c){return '<li>'+esc(c.display)+'</li>';}).join('')+'</ul>':'')
          +(o.details&&o.details.length&&(!o.changes||!o.changes.length)?'<ul class="small text-secondary mb-1">'+o.details.map(function(x){return '<li>'+esc(x)+'</li>';}).join('')+'</ul>':'')
          +'<button class="btn btn-sm '+(o.feasible?'btn-gold':'btn-outline-secondary')+' mt-1" data-apply="'+esc(o.key)+'" '+(o.feasible?'':'disabled')+'>'+(o.feasible?'✅ 组长确认并应用此方案':'不可行，不能应用')+'</button></div>';
      }).join('');
      document.querySelectorAll('#schOptions [data-apply]').forEach(function(b){
        b.onclick=function(){
          var key=b.dataset.apply;
          var opt=rp.options.filter(function(x){return x.key===key;})[0];
          var note=window.prompt('应用「'+(opt?opt.title:key)+'」\n请填写确认说明（会记录为人工选择）：','组长确认：'+(opt?opt.title:key));
          if(note===null) return;
          post('/schedule/apply',{option:key,note:note,expectedVersion:rp.schedule?rp.schedule.version:undefined}).then(function(d){
            toast('已应用方案，排期更新（决策 #'+d.decisionId+'）'); return loadSchedule();
          }).catch(function(e){ fail(e); loadSchedule(); });
        };
      });
    } else {
      box.innerHTML='<div class="small text-secondary">'+esc(rp.advice||'当前无需重排')+'</div>';
    }
  }
  function renderDecisions(){
    var list=state.decisions||[];
    document.getElementById('schDecisions').innerHTML=list.length?list.map(function(x){
      return '<div class="sch-decision"><div class="d-flex justify-content-between flex-wrap gap-2"><b>'+esc(x.optionTitle||x.option)+'</b>'
        +'<span class="small text-secondary">'+esc(String(x.createdAt||'').replace('T',' ').slice(0,16))+' · '+esc(x.actor||'')+'</span></div>'
        +'<div class="small">人工选择：'+esc(x.note||'')+'</div>'
        +'<div class="small text-secondary">应用前：'+(x.before?('预计 '+x.before.makespanMin+' 分 / 截止 '+x.before.deadlineInMin+' 分 / '+(x.before.feasible?'可按时':'超时 '+x.before.overMin+' 分')):'—')
        +' → 应用后：'+(x.after?('预计 '+x.after.makespanMin+' 分 / '+(x.after.feasible?'可按时':'超时')):'—')+'</div></div>';
    }).join(''):'<span class="small text-secondary">暂无</span>';
  }
  document.getElementById('schReplanBtn').onclick=function(){
    post('/schedule/replan',{}).then(function(d){
      state.replan=d; state.schedule=d.schedule; renderSchedule(); renderSchOptions();
      toast(d.advice||'已计算方案');
    }).catch(fail);
  };
  document.getElementById('schDeadlineBtn').onclick=function(){
    var v=window.prompt('设置截止时间：距现在多少分钟？','120');
    if(v===null) return;
    var mins=Number(v); if(!(mins>0)){ toast('请输入大于 0 的分钟数',true); return; }
    post('/schedule/deadline',{minutesFromNow:mins}).then(function(){ toast('已设置截止：+'+mins+' 分钟'); return loadSchedule(); }).catch(fail);
  };
  document.getElementById('schUnblockBtn').onclick=function(){
    if(!state.schedule) return;
    var blocked=(state.schedule.members||[]).filter(function(m){return m.blockedMin>0;});
    if(!blocked.length){ toast('当前没有不可用的成员'); return; }
    Promise.all(blocked.map(function(m){ return post('/schedule/block',{memberId:m.id,minutes:0,reason:'恢复可用'}); }))
      .then(function(){ toast('已恢复成员可用'); return loadSchedule(); }).catch(fail);
  };

  // ---------- 项目档案导出 ----------
  var exportBtn=document.getElementById('exportBtn');
  if(exportBtn) exportBtn.onclick=function(){
    api('/export').then(function(d){
      var blob=new Blob([JSON.stringify(d,null,2)],{type:'application/json'});
      var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='GameJam-项目档案.json';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){URL.revokeObjectURL(a.href);},1500);
      toast('已导出项目档案（GameJam-项目档案.json）');
    }).catch(fail);
  };
  var posterBtn=document.getElementById('posterBtn');
  if(posterBtn) posterBtn.onclick=exportPoster;


  // ---------- 项目海报导出（Canvas 2D 绘制 → PNG） ----------
  function wrapText(ctx,text,x,y,maxW,lineH,maxLines){
    var line='',lines=0;
    for(var i=0;i<text.length;i++){
      var test=line+text[i];
      if(ctx.measureText(test).width>maxW && line){ ctx.fillText(line,x,y); line=text[i]; y+=lineH; lines++; if(lines>=maxLines) return y; }
      else line=test;
    }
    if(line){ ctx.fillText(line,x,y); y+=lineH; }
    return y;
  }
  function exportPoster(){
    var d=state.mainData;
    if(!d){ toast('请先进入「主页面」加载项目数据',true); return; }
    var W=1200,H=1600, cv=document.createElement('canvas'); cv.width=W; cv.height=H;
    var g=cv.getContext('2d');
    // 背景：紫→深紫渐变 + 金色光斑
    var bg=g.createLinearGradient(0,0,W,H); bg.addColorStop(0,'#2E1065'); bg.addColorStop(.55,'#4C1D95'); bg.addColorStop(1,'#1E0A45');
    g.fillStyle=bg; g.fillRect(0,0,W,H);
    var glow=g.createRadialGradient(W*0.85,H*0.08,10,W*0.85,H*0.08,420); glow.addColorStop(0,'rgba(245,179,1,.35)'); glow.addColorStop(1,'rgba(245,179,1,0)');
    g.fillStyle=glow; g.fillRect(0,0,W,H);
    g.strokeStyle='rgba(255,255,255,.08)'; g.lineWidth=2;
    for(var gi=0;gi<14;gi++){ g.beginPath(); g.arc(W-120,H*0.1, 60+gi*46, 0, Math.PI*2); g.stroke(); }
    // 顶部品牌
    g.fillStyle='#F5B301'; g.font='900 30px "Microsoft YaHei",sans-serif'; g.fillText('GAMEJAM 交付系统',70,96);
    g.fillStyle='rgba(255,255,255,.72)'; g.font='500 22px "Microsoft YaHei",sans-serif'; g.fillText('项目回顾海报 · Project Retrospective',70,136);
    g.textAlign='right'; g.fillStyle='#FCD34D'; g.font='800 26px "Microsoft YaHei",sans-serif';
    g.fillText((d.team&&d.team.name)||'GameJam 小组',W-70,96);
    g.textAlign='left';
    g.strokeStyle='rgba(245,179,1,.55)'; g.lineWidth=3; g.beginPath(); g.moveTo(70,166); g.lineTo(W-70,166); g.stroke();
    // 主创意卡
    g.fillStyle='rgba(255,255,255,.07)'; g.fillRect(70,206,W-140,430);
    g.strokeStyle='rgba(245,179,1,.45)'; g.lineWidth=2; g.strokeRect(70,206,W-140,430);
    g.fillStyle='#F5B301'; g.font='700 22px "Microsoft YaHei",sans-serif'; g.fillText('🏆 主创意',100,254);
    var main=d.mainIdea;
    g.fillStyle='#FFFFFF'; g.font='900 46px "Microsoft YaHei",sans-serif';
    var y=wrapText(g, main?main.summary:'尚未投票确定主创意',100,325,W-200,62,3);
    g.fillStyle='rgba(255,255,255,.82)'; g.font='400 24px "Microsoft YaHei",sans-serif';
    // 主创意详情截断
    var detail=(main&&main.detail)?main.detail:'';
    if(detail.length>150) detail=detail.slice(0,150)+'…';
    wrapText(g, detail, 100, y+18, W-200, 38, 6);
    // 数据指标 5 块
    var st=d.stats||{};
    var tiles=[['成员',st.members||0],['创意卡',st.ideas||0],['投票',st.votes||0],['要求卡',st.tasks||0],['美术背景',(d.artBackgrounds||[]).length]];
    var tw=(W-140-40)/5, ty=690;
    for(var ti=0;ti<tiles.length;ti++){
      var tx=70+ti*(tw+10);
      g.fillStyle='rgba(255,255,255,.1)'; g.fillRect(tx,ty,tw,130);
      g.fillStyle='#FCD34D'; g.font='900 46px "Microsoft YaHei",sans-serif'; g.fillText(String(tiles[ti][1]),tx+22,ty+72);
      g.fillStyle='rgba(255,255,255,.75)'; g.font='600 20px "Microsoft YaHei",sans-serif'; g.fillText(tiles[ti][0],tx+22,ty+108);
    }
    // 成员分工
    g.fillStyle='#FFFFFF'; g.font='800 28px "Microsoft YaHei",sans-serif'; g.fillText('小组成员与职责',70,900);
    var members=(state.members&&state.members.length?state.members:[]);
    var my=946;
    for(var mi=0;mi<Math.min(members.length,6);mi++){
      var m=members[mi];
      g.fillStyle='rgba(255,255,255,.10)'; g.fillRect(70,my,W-140,64);
      g.fillStyle='#FCD34D'; g.beginPath(); g.arc(108,my+32,22,0,Math.PI*2); g.fill();
      g.fillStyle='#3B2A00'; g.font='900 22px "Microsoft YaHei",sans-serif'; g.textAlign='center'; g.fillText(String(m.nickname||'?').slice(0,1),108,my+40); g.textAlign='left';
      g.fillStyle='#FFFFFF'; g.font='800 24px "Microsoft YaHei",sans-serif'; g.fillText(m.nickname||'',144,my+40);
      g.fillStyle='rgba(255,255,255,.72)'; g.font='500 20px "Microsoft YaHei",sans-serif';
      g.fillText((m.role||'')+(m.leader?' · 组长':'')+'   '+(m.note||'').slice(0,26), 290, my+40);
      my+=76;
    }
    if(!members.length){ my=946; }
    // 底部：交付物 + 页脚
    g.fillStyle='rgba(255,255,255,.08)'; g.fillRect(70,my+18,W-140,150);
    g.fillStyle='#FCD34D'; g.font='800 24px "Microsoft YaHei",sans-serif'; g.fillText('已交付物',96,my+62);
    g.fillStyle='rgba(255,255,255,.8)'; g.font='400 21px "Microsoft YaHei",sans-serif';
    var delivTxt='精选策划文档：'+(d.designDoc?d.designDoc.fileName:'未选择')+'   ·   美术背景图：'+((d.artBackgrounds||[]).length)+' 张';
    wrapText(g,delivTxt,96,my+100,W-200,32,2);
    g.fillStyle='rgba(255,255,255,.5)'; g.font='500 20px "Microsoft YaHei",sans-serif';
    g.fillText('由 GameJam 交付系统自动生成 · '+new Date().toLocaleDateString('zh-CN'),70,H-50);
    window.__posterCanvas = cv;   // 调试/验收：可把海报画布导出为 PNG
    cv.toBlob(function(blob){
      var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='GameJam-项目海报.png';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){URL.revokeObjectURL(a.href);},1500);
      toast('项目海报已生成：GameJam-项目海报.png');
    },'image/png');
  }

  // ---------- 通知 ----------
  function refreshNotifBadge(){
    if(!token)return;
    api('/notifications').then(function(list){
      var n=list.filter(function(x){return !x.read;}).length;
      document.getElementById('notifBtn').innerHTML='🔔 通知 <span class="badge badge-unread">'+n+'</span>';
    }).catch(function(){});
  }
  document.getElementById('notifBtn').onclick=function(){
    api('/notifications').then(function(list){
      document.getElementById('notifList').innerHTML=list.length?list.map(function(n){
        return '<div class="notif-item '+(n.read?'read':'')+'">'+esc(n.content)
          +'<div class="small text-secondary">'+esc((n.createdAt||'').slice(0,16).replace('T',' '))+'</div></div>';
      }).join(''):'<div class="text-secondary">暂无通知</div>';
      post('/notifications/read',{}).then(refreshNotifBadge);
    }).catch(fail);
    bootstrap.Modal.getOrCreateInstance(document.getElementById('notifModal')).show();
  };

  boot();
})();
