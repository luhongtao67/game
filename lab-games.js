/* Six self-contained experiments, using the shared game lifecycle. */
'use strict';

const labCatalog = [
  { name: '光谱调色师', category: '益智', rating: '4.8', theme: 'violet', icon: '◉', label: '色彩实验', desc: 'RGB 混合 · 观察力', mode: 'spectrum' },
  { name: '量子抓捕', category: '动作', rating: '4.8', theme: 'cyan', icon: '⌁', label: '空间实验', desc: '轨道扫描 · 时间减速', mode: 'quantum' },
  { name: '机器人组装线', category: '益智', rating: '4.8', theme: 'orange', icon: '◫', label: '工厂实验', desc: '部件装配 · 连续订单', mode: 'assembly' },
  { name: '星图记忆', category: '益智', rating: '4.9', theme: 'orbit', icon: '✦', label: '记忆实验', desc: '观察星路 · 复现路径', mode: 'constellation' },
  { name: '月球采矿队', category: '休闲', rating: '4.8', theme: 'pixel', icon: '◈', label: '风险实验', desc: '开采水晶 · 及时撤离', mode: 'mining' },
  { name: '时空反应堆', category: '动作', rating: '4.8', theme: 'forest', icon: '⊙', label: '协同实验', desc: '双通道校准 · 热量管理', mode: 'reactor' }
];

function labMode(title, subtitle, content) {
  return '<div class="mode-board lab-board"><div class="lab-game-heading"><strong>' + title + '</strong><span>' + subtitle + '</span></div>' + content + '</div>';
}
function bindLabInput(handler, spaceAction) {
  playfield.onclick = event => { if (gameRunning) handler(event); };
  if (spaceAction) {
    modeKeydown = event => {
      if (event.code === 'Space' && !event.repeat && !['INPUT','SELECT'].includes(event.target.tagName)) {
        event.preventDefault(); if (gameRunning) spaceAction();
      }
    };
    document.addEventListener('keydown', modeKeydown);
  }
}
function labCanvas(id) {
  const canvas = playfield.querySelector('#' + id);
  const width = canvas.clientWidth, height = canvas.clientHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d'); ctx.scale(ratio, ratio);
  return { canvas, ctx, width, height };
}

modeLibrary.spectrum = {
  seconds: 70,
  hint: '拖动红、绿、蓝滑杆混合颜色，接近目标后提交。',
  template: () => labMode('光谱调色师', '真实 RGB 混色 / 完成 5 幅光谱',
    '<div class="spectrum-samples"><div><span id="mixTarget"></span><small>目标光谱</small></div><div><span id="mixActual"></span><small>你的混色</small></div></div>' +
    '<div class="mix-sliders">' + ['R','G','B'].map((channel,i) => '<label><b>' + channel + '</b><input type="range" min="0" max="255" value="128" data-mix-channel="' + i + '" aria-label="' + ['红色','绿色','蓝色'][i] + '强度"><output>128</output></label>').join('') + '</div>' +
    '<div class="lab-bottom"><span id="mixFeedback" role="status"></span><button data-mix-submit>提交光谱 →</button></div>'),
  start() {
    const sliders = [...playfield.querySelectorAll('[data-mix-channel]')];
    let target = [], round = 0;
    const actual = () => sliders.map(slider => Number(slider.value));
    const refresh = () => {
      const rgb = actual(); playfield.querySelector('#mixActual').style.background = 'rgb(' + rgb.join(',') + ')';
      sliders.forEach(slider => slider.nextElementSibling.textContent = slider.value);
    };
    const next = () => {
      target = Array.from({length:3}, () => 35 + random(186));
      playfield.querySelector('#mixTarget').style.background = 'rgb(' + target.join(',') + ')';
      playfield.querySelector('#mixFeedback').textContent = '第 ' + (round + 1) + ' / 5 幅 · 先观察再调色';
      sliders.forEach(slider => slider.value = 128); refresh();
    };
    sliders.forEach(slider => slider.oninput = refresh);
    bindLabInput(event => {
      if (!event.target.closest('[data-mix-submit]')) return;
      const error = actual().reduce((sum,value,i) => sum + Math.abs(value-target[i]),0) / 3;
      if (error <= 20) {
        gameScore += Math.round(50-error); round++; updateStats();
        if (round === 5) finishGame('5 幅光谱调制完成！'); else next();
      } else {
        const delta = actual().map((value,i) => ['红','绿','蓝'][i] + (value < target[i]-18 ? '偏少' : value > target[i]+18 ? '偏多' : '合适'));
        playfield.querySelector('#mixFeedback').textContent = delta.join(' · ');
      }
    });
    next(); startClock(this.seconds, '调色工坊打烊了！');
  }
};

modeLibrary.quantum = {
  seconds: 55,
  hint: '绿色粒子经过扫描线时按空格抓捕。减速有 3 次机会。',
  template: () => labMode('量子抓捕', '三维轨道 / 相位对齐',
    '<canvas class="lab-canvas" id="quantumCanvas" aria-label="量子轨道扫描区域"></canvas><div class="lab-status" id="quantumStatus">护盾 3 · 连击 0</div><div class="lab-actions"><button data-quantum-catch>抓捕 · 空格</button><button data-quantum-slow>时间减速 ×3</button></div>'),
  start() {
    const {ctx,width,height} = labCanvas('quantumCanvas');
    let phase = 0, target = 1.7, combo = 0, lives = 3, slows = 3, slowUntil = 0, lastCatch = -1000;
    const point = angle => {
      const x = Math.cos(angle) * 130, z = Math.sin(angle) * 110;
      const perspective = 360 / (360+z);
      return { x:width/2+x*perspective*(width/560), y:height*.50+(Math.sin(angle)*22-12)*perspective, scale:perspective };
    };
    const status = () => playfield.querySelector('#quantumStatus').textContent = '护盾 ' + lives + ' · 连击 ' + combo;
    const catchParticle = () => {
      const now = gameNow(); if (now-lastCatch < 350) return; lastCatch = now;
      const difference = Math.abs(Math.atan2(Math.sin(phase-target),Math.cos(phase-target)));
      if (difference < .25) {
        combo++; gameScore += 12+combo*2; updateStats(); target = (phase + 1.2 + Math.random()*3.5) % (Math.PI*2);
      } else { lives--; combo = 0; if (!lives) { finishGame('护盾耗尽，粒子逃逸！'); return; } }
      status();
    };
    const render = () => {
      phase += gameNow() < slowUntil ? .014 : .042;
      ctx.clearRect(0,0,width,height);
      ctx.strokeStyle = '#425686'; ctx.lineWidth = 1; ctx.beginPath();
      for (let i=0;i<=100;i++) { const p=point(i/100*Math.PI*2); if (!i) ctx.moveTo(p.x,p.y); else ctx.lineTo(p.x,p.y); } ctx.stroke();
      const scan = point(phase); ctx.beginPath(); ctx.moveTo(width/2,height*.65); ctx.lineTo(scan.x,scan.y); ctx.strokeStyle='#73daf5'; ctx.stroke();
      const particles = [0,2.1,4.2].map((offset,i) => ({...point(target+offset), good:i===0})).sort((a,b)=>a.scale-b.scale);
      particles.forEach(p => { ctx.beginPath(); ctx.arc(p.x,p.y,9*p.scale,0,Math.PI*2); ctx.fillStyle=p.good?'#d8f45d':'#8259c5'; ctx.shadowColor=ctx.fillStyle; ctx.shadowBlur=16; ctx.fill(); ctx.shadowBlur=0; });
      ctx.beginPath(); ctx.arc(scan.x,scan.y,17*scan.scale,0,Math.PI*2); ctx.strokeStyle='#73daf5'; ctx.lineWidth=2; ctx.stroke();
      ctx.fillStyle='#9aaecf'; ctx.textAlign='center'; ctx.font='11px sans-serif'; ctx.fillText('扫描圈与绿色粒子重合时抓捕',width/2,height*.86);
    };
    bindLabInput(event => {
      if (event.target.closest('[data-quantum-catch]')) catchParticle();
      const slow = event.target.closest('[data-quantum-slow]');
      if (slow && slows > 0 && gameNow() >= slowUntil) { slows--; slowUntil = gameNow()+3000; slow.textContent = '时间减速 ×'+slows; }
    },catchParticle);
    render(); addLoop(render,33); startClock(this.seconds,'量子实验完成！');
  }
};

modeLibrary.assembly = {
  seconds: 60,
  hint: '按照蓝图从左到右安装部件，错装会损失一格电池。',
  template: () => labMode('机器人组装线', '蓝图装配 / 连续订单',
    '<div class="assembly-recipe" id="assemblyRecipe"></div><div class="assembly-body" id="assemblyBody"></div><div class="assembly-tools">' + ['⚙','◉','▣','⚡'].map((icon,i) => '<button data-part="'+i+'">'+icon+'<small>'+['齿轮','镜头','芯片','电池'][i]+'</small></button>').join('') + '</div><p class="lab-status" id="assemblyStatus"></p>'),
  start() {
    const icons = ['⚙','◉','▣','⚡']; let recipe=[],installed=0,orders=0,lives=3;
    const render = () => {
      playfield.querySelector('#assemblyRecipe').innerHTML = recipe.map((item,i)=>'<span class="'+(i<installed?'assembled':i===installed?'next-part':'')+'">'+icons[item]+'</span>').join('<i>→</i>');
      playfield.querySelector('#assemblyBody').innerHTML = recipe.map((item,i)=>'<span class="'+(i<installed?'assembled':'')+'">'+(i<installed?icons[item]:'?')+'</span>').join('');
      playfield.querySelector('#assemblyStatus').textContent = '电池 '+lives+' · 已交付 '+orders+' 台';
    };
    const next = () => { recipe=Array.from({length:Math.min(5,3+Math.floor(orders/2))},()=>random(4)); installed=0; render(); };
    bindLabInput(event => {
      const part=event.target.closest('[data-part]'); if (!part) return;
      if (Number(part.dataset.part)!==recipe[installed]) { lives--; installed=0; if (!lives) { finishGame('电量耗尽，组装暂停！'); return; } }
      else { installed++; if (installed===recipe.length) { orders++;gameScore+=25+recipe.length*5; updateStats(); next(); return; } } render();
    });
    next(); startClock(this.seconds,'生产线收工！');
  }
};

modeLibrary.constellation = {
  seconds: 75,
  hint: '先观察闪烁顺序，再按相同顺序点击星点。',
  template: () => labMode('星图记忆', '观察 → 记忆 → 复现',
    '<p class="lab-status" id="starStatus">准备观察</p><div class="star-map">'+Array.from({length:9},(_,i)=>'<button data-star="'+i+'" aria-label="星点 '+(i+1)+'"><span>✦</span><small>'+(i+1)+'</small></button>').join('')+'</div>'),
  start() {
    const buttons=[...playfield.querySelectorAll('[data-star]')]; let sequence=[],inputIndex=0,showing=true,lives=3,level=0;
    const flash = (index,length) => { buttons[index].classList.add('lit'); gameDelay(()=>buttons[index].classList.remove('lit'),length); };
    const showSequence = () => {
      showing=true; inputIndex=0;buttons.forEach(b=>b.disabled=true);
      playfield.querySelector('#starStatus').textContent='第 '+(level+1)+' 星路 · 观察 '+sequence.length+' 步 · 机会 '+lives;
      sequence.forEach((item,i)=>gameDelay(()=>flash(item,370),650+i*560));
      gameDelay(()=>{showing=false;buttons.forEach(b=>b.disabled=false);playfield.querySelector('#starStatus').textContent='轮到你了 · 按顺序点亮 '+sequence.length+' 颗星';},sequence.length*560+650);
    };
    const next=()=>{ sequence.push(random(9)); if(sequence.length===1) sequence.push(random(9)); showSequence(); };
    bindLabInput(event=>{
      const button=event.target.closest('[data-star]');if(!button||showing)return;const index=Number(button.dataset.star);flash(index,180);
      if(index!==sequence[inputIndex]){lives--;if(!lives){finishGame('星路迷失，再挑战一次吧！');return;}showSequence();return;}
      inputIndex++;if(inputIndex===sequence.length){level++;gameScore+=sequence.length*12;updateStats();showing=true;buttons.forEach(b=>b.disabled=true);
        if(level>=6){finishGame('六段星路全部复现！');return;}gameDelay(next,500);}
    });
    next();startClock(this.seconds,'星图观测结束！');
  }
};

modeLibrary.mining = {
  seconds: 65,
  hint: '点击矿层开采；点击撤离把本趟水晶存入得分，裂隙会损失本趟收益。',
  template: () => labMode('月球采矿队', '继续深入，还是带着水晶撤离？',
    '<div class="mining-readout"><span>背包 <b id="miningBag">0</b></span><span>船体 <b id="miningHull">3</b></span><span>裂隙风险 <b id="miningRisk">0%</b></span></div><div class="mining-grid" id="miningGrid"></div><div class="lab-bottom"><span id="miningStatus">前两次开采安全</span><button data-mining-bank>撤离并存入 →</button></div>'),
  start() {
    let bag=0,hull=3,digs=0;
    const risk=()=>digs<2?0:Math.min(.68,.12+(digs-2)*.085);
    const update=()=>{playfield.querySelector('#miningBag').textContent=bag;playfield.querySelector('#miningHull').textContent=hull;playfield.querySelector('#miningRisk').textContent=Math.round(risk()*100)+'%';};
    const newSite=()=>{digs=0;playfield.querySelector('#miningGrid').innerHTML=Array.from({length:12},(_,i)=>'<button data-mine="'+i+'" aria-label="开采第 '+(i+1)+' 块矿层">⬡</button>').join('');update();};
    bindLabInput(event=>{
      if(event.target.closest('[data-mining-bank]')){if(!bag)return;gameScore+=bag;bag=0;updateStats();newSite();playfield.querySelector('#miningStatus').textContent='收益已存入，前往新的矿层';return;}
      const ore=event.target.closest('[data-mine]');if(!ore||ore.disabled)return;ore.disabled=true;
      if(Math.random()<risk()){hull--;bag=0;ore.textContent='✕';ore.classList.add('cracked');update();if(!hull){finishGame('船体受损，采矿队返航！');return;}newSite();playfield.querySelector('#miningStatus').textContent='遭遇裂隙，背包丢失；已转移矿区';}
      else{digs++;const value=6+digs*3;bag+=value;ore.textContent='+'+value;ore.classList.add('mined');update();playfield.querySelector('#miningStatus').textContent=digs===12?'矿层已采空，请撤离存入':'越往深处价值越高，风险也越高';}
    });
    newSite();startClock(this.seconds,'氧气耗尽，仅已撤离的水晶计分！');
  }
};

modeLibrary.reactor = {
  seconds: 60,
  hint: '分别锁定 A、B 两条通道，让两个游标都停在绿色区内。',
  template: () => labMode('时空反应堆', '双通道同步 / 过热会终止实验',
    '<canvas class="lab-canvas" id="reactorCanvas"></canvas><div class="lab-status" id="reactorStatus"></div><div class="lab-actions"><button data-reactor-lock="0">锁定 A · 1</button><button data-reactor-lock="1">锁定 B · 2</button></div>'),
  start() {
    const {ctx,width,height}=labCanvas('reactorCanvas');let round=0,heat=0,phase=[0,1],locked=[false,false],positions=[0,0],zones=[.5,.5],busy=false;
    const status=()=>{playfield.querySelector('#reactorStatus').textContent='稳定 '+round+' 轮 · 热量 '+heat+' / 3';};
    const reset=()=>{zones=[.25+Math.random()*.5,.25+Math.random()*.5];locked=[false,false];busy=false;playfield.querySelectorAll('[data-reactor-lock]').forEach((b,i)=>{b.disabled=false;b.textContent='锁定 '+['A · 1','B · 2'][i];});status();};
    const zoneWidth=()=>Math.max(.12,.27-round*.014);
    const draw=()=>{
      ctx.clearRect(0,0,width,height);const left=width*.15,barWidth=width*.7;
      for(let i=0;i<2;i++){const y=height*(.3+i*.32);if(!locked[i]){phase[i]+=.045+round*.002;positions[i]=.5+Math.sin(phase[i])*.5;}
        ctx.fillStyle='#273654';ctx.fillRect(left,y,barWidth,22);ctx.fillStyle='#3d7857';ctx.fillRect(left+(zones[i]-zoneWidth()/2)*barWidth,y,zoneWidth()*barWidth,22);
        ctx.strokeStyle='#d8f45d';ctx.strokeRect(left+(zones[i]-zoneWidth()/2)*barWidth,y,zoneWidth()*barWidth,22);
        ctx.fillStyle=locked[i]?'#ffe38e':'#82e0fb';ctx.fillRect(left+positions[i]*barWidth-3,y-7,6,36);
        ctx.fillStyle='#aabbd1';ctx.font='12px sans-serif';ctx.fillText(['A','B'][i],left-23,y+16);}
    };
    const lock=index=>{if(busy||locked[index])return;locked[index]=true;const button=playfield.querySelector('[data-reactor-lock="'+index+'"]');button.disabled=true;button.textContent='已锁定 '+['A','B'][index];
      if(locked.every(Boolean)){busy=true;const success=positions.every((value,i)=>Math.abs(value-zones[i])<=zoneWidth()/2);
        if(success){round++;gameScore+=20+round*3;updateStats();}else{heat++;if(heat>=3){finishGame('反应堆过热，安全停机！');return;}}
        status();gameDelay(reset,650);}
    };
    bindLabInput(event=>{const button=event.target.closest('[data-reactor-lock]');if(button)lock(Number(button.dataset.reactorLock));});
    modeKeydown=event=>{if(!gameRunning||event.repeat)return;if(event.code==='Digit1')lock(0);if(event.code==='Digit2')lock(1);};document.addEventListener('keydown',modeKeydown);
    reset();draw();addLoop(draw,33);startClock(this.seconds,'反应堆实验完成！');
  }
};

for (const game of labCatalog) { games.push(game); gameModeMap[game.name]=game.mode; }

// A single catalog makes every playable title searchable and collectible.
const extraCatalog = [
  ['霓虹滑板','竞速','violet','🛹','滑板 · 跳跃'],
  ['立体方块冲刺','竞速','orbit','⬡','透视轨道 · 收集'],
  ['堆叠高塔3D','休闲','orange','▣','立体堆叠 · 对齐'],
  ['迷宫出口3D','益智','forest','◇','空间移动 · 逃脱'],
  ['重力翻转实验室','益智','lime','✦','方向重力 · 物理'],
  ['无人机穿环','竞速','sky','◆','飞行 · 高度控制'],
  ['霓虹节奏塔','动作','violet','♫','节拍 · 连击'],
  ['彩色传送门','益智','pink','◉','光谱 · 选择']
].map(([name,category,theme,icon,desc]) => ({name,category,theme,icon,desc,rating:'4.8',label:'空间精选'}));
for (const game of newGames) extraCatalog.push({ ...game, category:game.desc.includes('益智')?'益智':game.desc.includes('冒险')?'动作':'休闲', theme:'cyan',rating:'4.7',label:'新游上架' });
games.push(...extraCatalog);
recentGames = recentGames.filter(item => item && typeof item.name === 'string' && Object.hasOwn(gameModeMap,item.name));
favorites = new Set([...favorites].filter(name=>Object.hasOwn(gameModeMap,name)));
for (const name of Object.keys(bestScores)) if (!Object.hasOwn(gameModeMap,name) || !Number.isFinite(bestScores[name]) || bestScores[name]<0) delete bestScores[name];

document.querySelector('.hero-meta strong').textContent = games.length;
document.querySelector('.hero-meta span:last-child').innerHTML = '<strong>6 款</strong> 全新实验玩法';
document.querySelectorAll('.genre-card').forEach(button=>{
  const count=games.filter(game=>button.dataset.filter==='全部'||game.category===button.dataset.filter).length;
  button.querySelector('small').textContent=count+' 款';
});
document.querySelector('#loadMore').textContent='查看全部 '+games.length+' 款游戏 ＋';

document.querySelector('#modalFavorite').addEventListener('click',()=>{
  const saved=favorites.has(activeGameName);
  if(saved)favorites.delete(activeGameName);else favorites.add(activeGameName);
  writeStorage(storageKeys.favorites,[...favorites]);updateFavoriteUI();renderGames();
  showToast(saved?'已取消收藏':'游戏已收藏');
});
document.querySelector('#playerFullscreen').addEventListener('click',async()=>{
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.querySelector('.game-modal-panel').requestFullscreen();
  } catch { showToast('当前浏览器暂不支持全屏，可按 F11 放大窗口'); }
});
document.addEventListener('fullscreenchange',()=>document.querySelector('#playerFullscreen').textContent=document.fullscreenElement?'⛶ 退出全屏':'⛶ 全屏游玩');
document.querySelector('#closeGame').addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});});

// Modal keyboard navigation and scrolling protection.
let previousFocus=null;
document.addEventListener('click',event=>{
  if(event.target.closest('[data-game],.game-card,.new-item,.recent-pill,#randomGame,#dailyPlay')) previousFocus=event.target.closest('button,a,[tabindex]');
},true);
document.addEventListener('keydown',event=>{
  if(document.querySelector('#gameModal').hidden)return;
  if(event.key.startsWith('Arrow') && !['INPUT','SELECT'].includes(event.target.tagName)) event.preventDefault();
  if(event.key==='Tab'){
    const focusables=[...document.querySelector('.game-modal-panel').querySelectorAll('button:not([disabled]),input,a[href]')].filter(el=>el.getClientRects().length);
    if(!focusables.length)return;
    if(event.shiftKey && (document.activeElement===focusables[0]||!document.querySelector('.game-modal-panel').contains(document.activeElement))) {event.preventDefault();focusables.at(-1).focus();}
    else if(!event.shiftKey&&(document.activeElement===focusables.at(-1)||!document.querySelector('.game-modal-panel').contains(document.activeElement))) {event.preventDefault();focusables[0].focus();}
  }
});
const modalObserver = new MutationObserver(()=>{if(document.querySelector('#gameModal').hidden) previousFocus?.focus();else document.querySelector('#startGame').focus();});
modalObserver.observe(document.querySelector('#gameModal'),{attributes:true,attributeFilter:['hidden']});

document.querySelectorAll('.rank-row').forEach((row,index)=>{
  const name=['糖果连连看','星际防线','像素勇者','魔法拼图屋'][index];
  row.querySelector('strong').textContent=name;row.tabIndex=0;row.setAttribute('role','button');row.setAttribute('aria-label','开始玩'+name);
  row.addEventListener('click',()=>openGame(name));row.addEventListener('keydown',event=>{if(event.key==='Enter')openGame(name);});
});
document.querySelectorAll('.collection-card').forEach((card,index)=>{
  const category=['休闲','益智','动作'][index];
  card.querySelector('small').textContent=games.filter(game=>game.category===category).length+' 款游戏';
  if(index===2){card.querySelector('.collection-copy span').textContent='反应力挑战';card.querySelector('strong').textContent='试试你的手速极限';}
  card.addEventListener('click',()=>{currentFilter=category;favoritesOnly=false;searchInput.value='';document.querySelectorAll('.genre-card').forEach(button=>button.classList.toggle('active',button.dataset.filter===category));updateFavoriteUI();renderGames();});
});
renderRecentGames();updateFavoriteUI();
renderGames();
