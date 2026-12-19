'use strict';

const true3DModes=new Set(['cube3d','stack3d','drone3d','slingshot','prism','planetGarden','hoverSkate3d','magnetPort','lightSail','maze3d','gravity3d','portal3d','rhythm3d']);
games.forEach(game=>game.webgl=true3DModes.has(gameModeMap[game.name]));
const webglFilter=document.createElement('button');webglFilter.id='webglFilter';webglFilter.className='sort-button';webglFilter.textContent='⬡ 真 3D · 13';webglFilter.setAttribute('aria-pressed','false');
document.querySelector('.filter-tools').insertBefore(webglFilter,document.querySelector('#sortButton'));
webglFilter.onclick=()=>{webglOnly=!webglOnly;webglFilter.classList.toggle('active',webglOnly);webglFilter.setAttribute('aria-pressed',String(webglOnly));showAll=true;renderGames();};

const pauseButton=document.createElement('button');pauseButton.id='gamePause';pauseButton.textContent='Ⅱ 暂停';pauseButton.setAttribute('aria-pressed','false');document.querySelector('.player-options').prepend(pauseButton);
function toggleGamePause() {
  if(!gameRunning)return;
  if(gamePaused){pausedDuration+=performance.now()-pauseStarted;gamePaused=false;pauseStarted=0;playfield.querySelector('.mode-pause')?.remove();pauseButton.textContent='Ⅱ 暂停';pauseButton.setAttribute('aria-pressed','false');}
  else{pauseStarted=performance.now();gamePaused=true;playfield.insertAdjacentHTML('beforeend','<div class="mode-pause" role="status"><span>Ⅱ</span><strong>休息一下</strong><small>时间、动画和游戏进度均已暂停</small><button data-resume-game>继续游戏 ▶</button></div>');pauseButton.textContent='▶ 继续';pauseButton.setAttribute('aria-pressed','true');}
}
pauseButton.onclick=toggleGamePause;
document.addEventListener('click',event=>{if(event.target.closest('[data-resume-game]')){event.preventDefault();event.stopImmediatePropagation();toggleGamePause();return;}if(gamePaused&&event.target.closest('#playfield')){event.preventDefault();event.stopImmediatePropagation();}},true);
document.addEventListener('keydown',event=>{
  if(document.querySelector('#gameModal').hidden)return;
  if(event.code==='KeyP'&&!['INPUT','SELECT','TEXTAREA'].includes(event.target.tagName)){event.preventDefault();event.stopImmediatePropagation();toggleGamePause();return;}
  if(gamePaused&&!['Escape','Tab'].includes(event.key)){
    event.stopImmediatePropagation();
    const activatesControl=event.target.closest('.player-options button,#startGame,#closeGame,[data-resume-game]')&&['Enter',' '].includes(event.key);
    if(!activatesControl)event.preventDefault();
  }
},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&gameRunning&&!gamePaused)toggleGamePause();});

// Every game can be bookmarked directly, with a user gesture still required to start.
const shareButton=document.createElement('button');shareButton.id='shareGame';shareButton.textContent='↗ 分享';document.querySelector('.player-options').append(shareButton);
function gameLink(name) { const url=new URL(location.href);url.searchParams.set('game',name);url.hash='';return url.href; }
shareButton.onclick=async()=>{
  const url=gameLink(activeGameName);
  try{if(!navigator.clipboard)throw Error('clipboard');await navigator.clipboard.writeText(url);showToast('游戏链接已复制');}
  catch{let field=document.querySelector('#shareLinkField');if(!field){field=document.createElement('input');field.id='shareLinkField';field.readOnly=true;field.setAttribute('aria-label','游戏分享链接');document.querySelector('.player-options').after(field);}field.value=url;field.focus();field.select();showToast('选中链接后按 Ctrl+C 复制');}
};
const linkedGame=new URLSearchParams(location.search).get('game');if(linkedGame&&gameModeMap[linkedGame])openGame(linkedGame);

// Use a real shortcut without intercepting the browser refresh shortcut.
document.querySelector('#randomGame span').textContent='Alt + R';
document.addEventListener('keydown',event=>{if(event.altKey&&event.code==='KeyR'&&!event.repeat){event.preventDefault();if(document.querySelector('#gameModal').hidden)document.querySelector('#randomGame').click();}});
document.querySelector('.new-column .text-link').href='#lab';

// Replace decorative footer links with useful local panels.
const infoPanel=document.createElement('dialog');infoPanel.id='siteInfo';infoPanel.innerHTML='<div class="info-dialog-head"><h2></h2><button aria-label="关闭说明">×</button></div><div class="info-dialog-copy"></div>';document.body.append(infoPanel);infoPanel.querySelector('button').onclick=()=>infoPanel.close();infoPanel.addEventListener('click',event=>{if(event.target===infoPanel){const r=infoPanel.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)infoPanel.close();}});
const info=[['关于星球游乐场','<p>35 款游戏，35 套独立玩法。新增色彩实验、深海采样、花朵育种等内容；13 款游戏使用真正的 WebGL 三维场景。</p><p>游戏无需账号，收藏和个人纪录保存在当前浏览器。电脑可用方向键与各游戏提示中的按键，手机可点屏幕按钮。</p>'],['游戏使用帮助','<p>点击任意游戏卡片，再点击“开始游戏”。窗口内可以暂停、全屏、收藏和分享。按 P 暂停，按 Esc 关闭。</p><p>3D 游戏需要浏览器支持 WebGL；如果出现无法创建场景的提示，请开启浏览器硬件加速并重启浏览器。遇到旧页面请按 Ctrl+F5 刷新。</p><p>“泡泡星球”为同一设备上的双人游戏，双方分别按 A、L，或点击自己的按钮。</p>'],['隐私与本地记录','<p>本站无需登录。收藏、最近游玩、每日挑战、音效设置和最高分仅保存在你当前浏览器的本地存储中。</p><p>本站游戏代码不向服务器上传这些记录。清除浏览器网站数据会删除记录；更换浏览器或设备不会自动同步。</p>']];
document.querySelectorAll('.footer-links a:not([data-external-link])').forEach((link,i)=>{if(i===1)link.textContent='使用帮助';link.addEventListener('click',event=>{event.preventDefault();infoPanel.querySelector('h2').textContent=info[i][0];infoPanel.querySelector('.info-dialog-copy').innerHTML=info[i][1];infoPanel.showModal();});});
renderGames();

// Personal records replace the illustrative popularity ranking.
document.querySelector('.ranking-top h2').textContent='我的纪录';
document.querySelector('.ranking-top .section-kicker').textContent='PERSONAL BEST';
document.querySelector('.ranking-date').textContent='本机保存';
const recordList=document.querySelector('.ranking-list');
function renderPersonalRecords() {
  const scored=games.filter(game=>bestScores[game.name]>0).sort((a,b)=>bestScores[b.name]-bestScores[a.name]);
  const entries=scored.length?scored.slice(0,4):games.filter(game=>['磁力云港','折光信使','光谱调色师','神秘数字屋'].includes(game.name));
  recordList.innerHTML=entries.map((game,index)=>'<div class="rank-row" data-record-game="'+game.name+'" tabindex="0" role="button" aria-label="开始玩'+game.name+'"><span class="rank-num '+(index===0?'first':'')+'">0'+(index+1)+'</span><span class="rank-avatar avatar-'+['pink','blue','yellow','purple'][index]+'">'+(game.icon||'✦')+'</span><span class="rank-info"><strong>'+game.name+'</strong><small>'+game.category+' · '+(bestScores[game.name]>0?'个人最高 '+bestScores[game.name]+' 分':'挑战你的首个纪录')+'</small></span><span class="trend up">↗</span></div>').join('');
}
recordList.addEventListener('click',event=>{const row=event.target.closest('[data-record-game]');if(row)openGame(row.dataset.recordGame);});
recordList.addEventListener('keydown',event=>{const row=event.target.closest('[data-record-game]');if(row&&(event.key==='Enter'||event.key===' ')){event.preventDefault();openGame(row.dataset.recordGame);}});
new MutationObserver(renderPersonalRecords).observe(grid,{childList:true});
renderPersonalRecords();
document.querySelector('.ranking-link').textContent='浏览全部游戏 →';
document.querySelector('.ranking-link').addEventListener('click',()=>{currentFilter='全部';favoritesOnly=false;webglOnly=false;showAll=true;searchInput.value='';webglFilter.classList.remove('active');webglFilter.setAttribute('aria-pressed','false');document.querySelectorAll('.genre-card').forEach(button=>button.classList.toggle('active',button.dataset.filter==='全部'));updateFavoriteUI();renderGames();});
