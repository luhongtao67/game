'use strict';

// Complete the conversion of the original spatial collection to WebGL geometry.
modeLibrary.maze3d = {
  seconds: 90,
  hint: '方向键或屏幕按钮移动，绕过墙体抵达右下角出口；旋转视角只改变相机，方向仍以地图为准。',
  template: () => spaceTemplate('迷宫出口3D','真实三维墙体 / 同一网格坐标 / 重复路段不计分',
    '<div class="space-button-row"><button data-maze-direction="up">↑ 北</button><button data-maze-direction="left">← 西</button><button data-maze-direction="down">南 ↓</button><button data-maze-direction="right">东 →</button><button data-maze-view>视角 ↻</button></div>'),
  start() {
    const renderer=spaceRenderer();if(!renderer)return;const map=['0001000','1101010','0000010','0111110','0000000','1111011','0000000'];let position=0,yaw=.1;const visited=new Set([0]),hud=playfield.querySelector('.space-hud');
    const draw=()=>{renderer.begin([Math.sin(yaw)*10,12,Math.cos(yaw)*10],[0,0,0]);renderer.draw('box',[0,-.3,0],[8,.25,8],[.1,.19,.26]);for(let r=0;r<7;r++)for(let c=0;c<7;c++){const x=c-3,z=r-3;if(map[r][c]==='1')renderer.draw('box',[x,.2,z],[.88,.8,.88],[.32,.55,.62]);else renderer.draw('box',[x,-.14,z],[.89,.05,.89],visited.has(r*7+c)?[.23,.39,.39]:[.14,.27,.34]);}renderer.draw('torus',[3,.05,3],[.37,.37,.37],spacePalette.gold,[0,0,0],.45);renderer.draw('cone',[3,.4,3],[.15,.6,.15],spacePalette.gold);const x=position%7-3,z=Math.floor(position/7)-3;renderer.draw('box',[x,.15,z],[.48,.48,.48],spacePalette.lime);renderer.draw('sphere',[x,.5,z],[.13,.13,.13],spacePalette.teal);hud.textContent='地图第 '+(Math.floor(position/7)+1)+' 行 / 第 '+(position%7+1)+' 列 · 出口：第 7 行第 7 列';};
    const move=direction=>{let r=Math.floor(position/7),c=position%7;if(direction==='up')r--;if(direction==='down')r++;if(direction==='left')c--;if(direction==='right')c++;if(r<0||r>6||c<0||c>6||map[r][c]==='1')return;position=r*7+c;if(!visited.has(position)){visited.add(position);gameScore+=2;updateStats();}draw();if(position===48){gameScore+=50+secondsLeft;updateStats();finishGame('穿过全部转角，迷宫逃脱成功！');}};
    bindLabInput(event=>{const b=event.target.closest('[data-maze-direction]');if(b)move(b.dataset.mazeDirection);if(event.target.closest('[data-maze-view]')){yaw+=Math.PI/4;draw();}});spaceKeyControls(move);draw();startClock(this.seconds,'迷宫时间到，再挑战一条路线吧！');
  }
};

modeLibrary.gravity3d = {
  seconds: 95,
  hint: '方向键改变整个房间的重力方向，用惯性和墙面反弹收集晶体；按“阻尼刹车”可以减速。',
  template: () => spaceTemplate('重力翻转实验室','惯性滚动 / 墙面反弹 / 9 枚能量晶体',
    '<div class="space-button-row"><button data-gravity="up">↑ 北</button><button data-gravity="left">← 西</button><button data-gravity="down">南 ↓</button><button data-gravity="right">东 →</button><button data-gravity-brake>阻尼刹车</button></div>'),
  start() {
    const renderer=spaceRenderer();if(!renderer)return;let ball={x:-2,z:-2},velocity={x:0,z:0},direction='down',collected=0,ticks=0,brakes=5;let stars=[{x:-2,z:2},{x:2,z:2},{x:2,z:-2}];const hud=playfield.querySelector('.space-hud'),vectors={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
    const update=()=>hud.textContent='收集 '+collected+' / 9 · 重力 '+{up:'北 ↑',down:'南 ↓',left:'西 ←',right:'东 →'}[direction]+' · 刹车 '+brakes+' 次';
    const draw=()=>{const g=vectors[direction];renderer.begin([8,10,11],[0,0,0]);renderer.draw('box',[0,-.35,0],[7,.2,7],[.09,.18,.28],[g[1]*.03,0,-g[0]*.03]);for(let i=-3;i<=3;i++){renderer.draw('box',[i,-.22,0],[.02,.02,6.5],[.2,.36,.43]);renderer.draw('box',[0,-.22,i],[6.5,.02,.02],[.2,.36,.43]);}for(const side of [-1,1]){renderer.draw('box',[side*3.2,.12,0],[.18,.8,6.6],[.29,.48,.57]);renderer.draw('box',[0,.12,side*3.2],[6.6,.8,.18],[.29,.48,.57]);}stars.forEach(s=>{renderer.draw('sphere',[s.x,.2,s.z],[.22,.38,.22],spacePalette.lime,[0,ticks*.04,0],.5);renderer.draw('torus',[s.x,-.15,s.z],[.3,.3,.3],spacePalette.lime,[0,0,0],.2);});renderer.draw('sphere',[ball.x,.14,ball.z],[.32,.32,.32],spacePalette.teal);renderer.beam([0,.15,0],[g[0]*1.1,.15,g[1]*1.1],spacePalette.gold,.055);};
    const change=next=>{if(!vectors[next])return;direction=next;update();draw();};
    const tick=()=>{ticks++;const g=vectors[direction];velocity.x=velocity.x*.985+g[0]*.006;velocity.z=velocity.z*.985+g[1]*.006;ball.x+=velocity.x;ball.z+=velocity.z;for(const axis of ['x','z'])if(Math.abs(ball[axis])>2.85){ball[axis]=Math.sign(ball[axis])*2.85;velocity[axis]*=-.56;}stars=stars.filter(s=>{if(Math.hypot(s.x-ball.x,s.z-ball.z)<.55){collected++;gameScore+=25;updateStats();return false;}return true;});if(!stars.length&&collected<9){const offset=collected===3?0:1;stars=[{x:-2+offset,z:-2},{x:2,z:0+offset},{x:-1,z:2}];}update();draw();if(collected>=9)finishGame('九枚能量晶体收集完毕，重力实验成功！');};
    bindLabInput(event=>{const b=event.target.closest('[data-gravity]');if(b)change(b.dataset.gravity);if(event.target.closest('[data-gravity-brake]')&&brakes>0){brakes--;velocity={x:0,z:0};update();}});spaceKeyControls(change);update();draw();addLoop(tick,33);startClock(this.seconds,'重力实验结束，晶体已存入档案！');
  }
};

const portalColors=[{name:'珊瑚红',hex:'#ff718a',rgb:[1,.35,.47]},{name:'电光蓝',hex:'#61d9f2',rgb:[.28,.76,.95]},{name:'柠檬黄',hex:'#e4f45d',rgb:[.84,.93,.3]},{name:'紫罗兰',hex:'#b784ff',rgb:[.64,.39,.95]}];
modeLibrary.portal3d = {
  seconds: 80,
  hint: '读取目标光色和转换规则。正常门选原色；反相门按红↔蓝、黄↔紫转换后选门，共 12 轮。',
  template: () => spaceTemplate('彩色传送门','记住转换规则 / 3 次稳定机会 / 12 段空间',
    '<div class="portal-rule" id="portalTarget">目标：<b></b><span id="portalRule"></span></div><div class="space-button-row" id="portalChoices"></div>'),
  start() {
    const renderer=spaceRenderer();if(!renderer)return;let target=0,answer=0,options=[],round=0,lives=3,ticks=0,inverse=false;const hud=playfield.querySelector('.space-hud');
    const draw=()=>{renderer.begin([0,5,11],[0,1.4,0]);renderer.draw('box',[0,-.2,0],[12,.2,8],[.12,.14,.28]);options.forEach((index,i)=>{const x=(i-1)*3.4,c=portalColors[index].rgb;renderer.draw('box',[x,.02,0],[2,.18,1.7],[.2,.24,.37]);renderer.draw('torus',[x,1.6,0],[.95,1.45,.95],c,[Math.PI/2,0,0],.7);renderer.draw('sphere',[x,1.6,0],[.55,.9,.05],c,[0,0,0],.3);for(let j=0;j<4;j++){const angle=ticks*.025+j*Math.PI/2;renderer.draw('sphere',[x+Math.cos(angle)*1.05,1.6+Math.sin(angle)*1.5,.1],[.06,.06,.06],c,[0,0,0],.6);}});renderer.draw('sphere',[0,.35,3],[.23,.23,.23],portalColors[target].rgb,[0,0,0],.5);};
    const next=()=>{target=random(4);inverse=round>=3&&round%3!==0;answer=inverse?(target^1):target;options=shuffle([answer,...shuffle([0,1,2,3].filter(i=>i!==answer)).slice(0,2)]);const b=playfield.querySelector('#portalTarget b');b.textContent=portalColors[target].name;b.style.color=portalColors[target].hex;playfield.querySelector('#portalRule').textContent=inverse?'反相：红↔蓝 / 黄↔紫':'正常：选择相同光色';playfield.querySelector('#portalChoices').innerHTML=options.map((index,i)=>'<button data-portal-choice="'+i+'" style="color:'+portalColors[index].hex+'">'+(i+1)+' · '+portalColors[index].name+'</button>').join('');hud.textContent='空间 '+(round+1)+' / 12 · 稳定机会 '+lives;draw();};
    const choose=index=>{if(index<0||index>=options.length)return;if(options[index]!==answer){lives--;if(!lives){finishGame('空间稳定器耗尽，传送结束！');return;}hud.textContent='光色转换有误 · 剩余 '+lives+' 次 · 再看一遍转换规则';return;}round++;gameScore+=20;updateStats();if(round===12){draw();finishGame('12 段变色空间全部穿越！');return;}next();};
    bindLabInput(event=>{const b=event.target.closest('[data-portal-choice]');if(b)choose(Number(b.dataset.portalChoice));});modeKeydown=event=>{if(!event.repeat&&['Digit1','Digit2','Digit3'].includes(event.code))choose(Number(event.code.slice(-1))-1);};document.addEventListener('keydown',modeKeydown);next();addLoop(()=>{ticks++;draw();},33);startClock(this.seconds,'传送窗口关闭！');
  }
};

modeLibrary.rhythm3d = {
  seconds: 40,
  hint: '每 720 毫秒一个节拍，当移动光环收缩到中央圆环时敲击；同一拍最多计分一次。',
  template: () => spaceTemplate('霓虹节奏塔','真实三维音阶塔 / 固定节拍 / PERFECT 与连击',
    '<div class="space-button-row"><button data-rhythm-fixed>敲击节拍 · SPACE</button></div>'),
  start() {
    const renderer=spaceRenderer();if(!renderer)return;const started=gameNow()+720,interval=720,towers=[0,0,0],hud=playfield.querySelector('.space-hud');let lastJudged=-1,lastSound=-1,combo=0,feedback='准备好，第一拍来了';
    const timing=()=>{const elapsed=gameNow()-started,nearest=Math.round(elapsed/interval);return{elapsed,nearest,error:Math.abs(elapsed-nearest*interval)};};
    const hit=()=>{const t=timing();if(t.nearest<0||t.nearest===lastJudged)return;if(t.error>135){combo=0;feedback='等光环收缩，再跟着节拍';return;}lastJudged=t.nearest;combo++;const perfect=t.error<65;gameScore+=perfect?20:10;towers[combo%3]=Math.min(10,towers[combo%3]+1);updateStats();feedback=(perfect?'PERFECT':'GOOD')+' · COMBO '+combo;playTone(perfect?760:540);};
    const draw=()=>{const t=timing(),beat=Math.floor(t.elapsed/interval),phase=((t.elapsed%interval)+interval)%interval/interval;if(beat>=0&&beat!==lastSound){lastSound=beat;playTone(beat%4===0?440:330,.035);if(beat-1>lastJudged&&beat>0)combo=0;}renderer.begin([7,7,12],[0,1,0]);renderer.draw('cylinder',[0,-.3,0],[5,.35,4],[.12,.13,.27]);const colors=[[.63,.43,.95],spacePalette.teal,[.95,.38,.62]];towers.forEach((level,i)=>{const x=(i-1)*2.5;for(let h=0;h<=level;h++)renderer.draw('box',[x,.1+h*.33,-1],[1.2,.27,1.2],colors[i],[0,h*.07,0],.05);renderer.draw('sphere',[x,.7+level*.33,-1],[.13,.13,.13],colors[i],[0,0,0],.6);});renderer.draw('torus',[0,.05,2],[.5,.5,.5],spacePalette.lime,[0,0,0],.6);const radius=.5+(1-phase)*2.3;renderer.draw('torus',[0,.07,2],[radius,radius,radius],phase>.8?spacePalette.lime:[.4,.47,.9],[0,0,0],.35);hud.textContent=feedback;};
    bindLabInput(event=>{if(event.target.closest('[data-rhythm-fixed]'))hit();},hit);draw();addLoop(draw,33);startClock(this.seconds,'节奏演奏完成！');
  }
};
games.forEach(game=>{if(['maze3d','gravity3d','portal3d','rhythm3d'].includes(gameModeMap[game.name]))game.desc='WebGL · '+{maze3d:'空间迷宫',gravity3d:'惯性重力',portal3d:'反相光谱',rhythm3d:'节拍建塔'}[gameModeMap[game.name]];});
