'use strict';

modeLibrary.hoverSkate3d = {
  seconds: 90,
  hint: '起跳后点击横转或空翻，每次旋转 90°；落地时横转需为 180° 的倍数、空翻需为 360° 的倍数。完成三种不同特技。',
  template: () => spaceTemplate('霓虹滑板','三维空中特技 / 180、360、空翻与组合 / 3 次护具',
    '<div class="space-button-row"><button data-skate="jump">蓄能起跳 ↑</button><button data-skate="spin">横转 90° ↻</button><button data-skate="flip">空翻 90° ⤾</button></div>'),
  start() {
    const renderer=spaceRenderer();if(!renderer)return;let airborne=false,time=0,spin=0,flip=0,lives=3,last='先起跳，再组合不同特技';const tricks=new Set(),hud=playfield.querySelector('.space-hud');
    const update=()=>{hud.textContent='特技 '+tricks.size+' / 3 · 护具 '+lives+' · '+(airborne?'横转 '+spin*90+'° / 空翻 '+flip*90+'°':last);};
    const draw=()=>{renderer.begin([10,10,14],[0,2,0]);renderer.draw('box',[0,-.2,0],[10,.25,5],[.1,.12,.25]);for(const z of [-2,2])renderer.draw('box',[0,.05,z],[10,.06,.04],spacePalette.teal,[0,0,0],.6);for(const x of [-4,4])renderer.draw('box',[x,.25,0],[1,.7,4],[.22,.23,.38],[0,0,x<0?-.23:.23]);const y=airborne?.6+8*time-4*time*time:.6,x=airborne?-2+2*time:0,a=spin*Math.PI/2,b=flip*Math.PI/2;const local=(lx,ly,lz)=>{const rx=lx*Math.cos(b)-ly*Math.sin(b),ry=lx*Math.sin(b)+ly*Math.cos(b);return[x+rx*Math.cos(a)+lz*Math.sin(a),y+ry,-rx*Math.sin(a)+lz*Math.cos(a)];};renderer.draw('box',[x,y,0],[1.3,.14,.48],[.68,.5,.94],[0,a,b],.1);renderer.draw('cylinder',local(0,.43,0),[.13,.7,.13],spacePalette.gold,[0,a,b]);renderer.draw('sphere',local(0,.95,0),[.2,.2,.2],spacePalette.teal);for(const lx of [-.42,.42])renderer.draw('sphere',local(lx,-.13,0),[.13,.08,.18],spacePalette.teal,[0,a,b],.6);};
    const action=kind=>{if(kind==='jump'){if(airborne)return;airborne=true;time=0;spin=0;flip=0;}else if(airborne){if(kind==='spin')spin++;if(kind==='flip')flip++;}update();draw();};
    const tick=()=>{if(airborne){time+=.033;if(time>=2){airborne=false;if(flip%4!==0||spin%2!==0){lives--;last='落地角度不稳，注意转回平面';if(!lives){draw();finishGame('护具需要维修，再试试完整旋转！');return;}}else if(spin||flip){const type=flip&&spin?'双向组合':flip?'完整空翻':spin%4===0?'横转360':'反向180';const fresh=!tricks.has(type);tricks.add(type);gameScore+=spin*10+flip*15+(fresh?30:0);updateStats();last=type+' 安全落地'+(fresh?' · 新特技！':'');}else last='安全落地，下一跳试试旋转';spin=0;flip=0;update();if(tricks.size>=3){draw();finishGame('三种空中特技完成，霓虹滑板大师！');return;}}}draw();};
    bindLabInput(event=>{const button=event.target.closest('[data-skate]');if(button)action(button.dataset.skate);});modeKeydown=event=>{if(event.repeat||!gameRunning)return;const kind={Space:'jump',KeyZ:'spin',KeyX:'flip'}[event.code];if(kind){event.preventDefault();action(kind);}};document.addEventListener('keydown',modeKeydown);update();draw();addLoop(tick,33);startClock(this.seconds,'特技展示时间结束！');
  }
};
gameModeMap['霓虹滑板']='hoverSkate3d';
games.find(game=>game.name==='霓虹滑板').desc='WebGL · 空中特技组合';

// The renderer and collision rules share the same world coordinates.
function spaceKeyControls(handler) {
  modeKeydown=event=>{if(!gameRunning||['INPUT','SELECT'].includes(event.target.tagName))return;const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Space:'action'};if(keys[event.code]){event.preventDefault();handler(keys[event.code]);}};
  document.addEventListener('keydown',modeKeydown);
}

modeLibrary.cube3d = {
  seconds: 70,
  hint: '左右切换轨道收集绿色晶体，避开红色方块。收集 15 枚晶体通关，有 3 层护盾。',
  template: () => spaceTemplate('立体方块冲刺','实时三维轨道 / 绿色晶体 / 红色障碍',
    '<div class="space-button-row"><button data-track="left">← 左轨</button><button data-track="right">右轨 →</button></div>'),
  start() {
    const renderer=spaceRenderer();if(!renderer)return;let lane=1,shields=3,crystals=0,ticks=0,items=[];const hud=playfield.querySelector('.space-hud');
    const x=index=>(index-1)*2;
    const update=()=>hud.textContent='晶体 '+crystals+' / 15 · 护盾 '+shields+' · 当前第 '+(lane+1)+' 轨';
    const spawn=()=>{const safe=random(3);items.push({lane:safe,z:-13,kind:'crystal',passed:false});if(ticks>80)items.push({lane:(safe+1+random(2))%3,z:-13,kind:'danger',passed:false});};
    const draw=()=>{renderer.begin([7.5,7,12],[0,0,-1]);renderer.draw('box',[0,-.35,-4],[7,.25,21],[.09,.16,.28]);for(let i=0;i<4;i++)renderer.draw('box',[-3+i*2,-.2,-4],[.03,.04,21],[.27,.42,.55]);for(let i=0;i<11;i++){const z=-14+(i*2+ticks*.1)%22;renderer.draw('box',[0,-.19,z],[6,.02,.02],[.16,.3,.42]);}const px=x(lane);renderer.draw('box',[px,.45,4],[.85,.85,.85],spacePalette.blue,[0,ticks*.012,0]);renderer.draw('torus',[px,.04,4],[.68,.68,.68],spacePalette.lime,[0,0,0],.3);for(const item of items){if(item.kind==='crystal')renderer.draw('sphere',[x(item.lane),.45,item.z],[.3,.5,.3],spacePalette.lime,[0,ticks*.035,0],.45);else renderer.draw('box',[x(item.lane),.45,item.z],[.9,.9,.9],spacePalette.coral);}};
    const move=direction=>{lane=Math.max(0,Math.min(2,lane+(direction==='left'?-1:1)));update();draw();};
    const tick=()=>{ticks++;items.forEach(item=>{item.z+=.16+Math.min(.05,crystals*.003);if(!item.passed&&item.z>=3.5){item.passed=true;if(item.lane===lane){if(item.kind==='crystal'){crystals++;gameScore+=20;updateStats();}else shields--;}}});items=items.filter(item=>item.z<7);if(ticks%62===0)spawn();update();draw();if(shields<=0)finishGame('护盾耗尽，方块停靠维修！');else if(crystals>=15)finishGame('15 枚晶体集齐，穿越立体轨道！');};
    bindLabInput(event=>{const button=event.target.closest('[data-track]');if(button)move(button.dataset.track);});spaceKeyControls(direction=>{if(direction==='left'||direction==='right')move(direction);});items.push({lane:1,z:-5,kind:'crystal',passed:false});update();draw();addLoop(tick,33);startClock(this.seconds,'轨道巡航结束！');
  }
};

modeLibrary.stack3d = {
  seconds: 90,
  hint: '在移动方块与塔顶对齐时落下，超出的部分会被切去；完美对齐保留宽度，堆到 10 层通关。',
  template: () => spaceTemplate('堆叠高塔3D','真实切割宽度 / 完美对齐奖励 / 10 层目标',
    '<div class="space-button-row"><button data-stack-real>落下方块 · SPACE</button><button data-stack-view>旋转视角 ↻</button></div>'),
  start() {
    const renderer=spaceRenderer();if(!renderer)return;let layers=[{x:0,width:3}],movingX=-2.8,direction=1,yaw=.5,ticks=0;const hud=playfield.querySelector('.space-hud');
    const update=message=>hud.textContent=(message?message+' · ':'')+'楼层 '+(layers.length-1)+' / 10 · 可用宽度 '+layers.at(-1).width.toFixed(2);
    const draw=()=>{const h=layers.length*.4;renderer.begin([Math.sin(yaw)*11,7+h*.5,Math.cos(yaw)*11],[0,h*.45,0]);spaceGrid(renderer,5);layers.forEach((layer,i)=>renderer.draw('box',[layer.x,.15+i*.4,0],[layer.width,.38,2.5],[.23+i*.035,.55+i*.025,.66-i*.025]));const top=layers.at(-1);renderer.draw('box',[movingX,.15+layers.length*.4,0],[top.width,.38,2.5],spacePalette.lime);};
    const drop=()=>{const top=layers.at(-1),delta=Math.abs(movingX-top.x),perfect=delta<.13;let left=Math.max(top.x-top.width/2,movingX-top.width/2),right=Math.min(top.x+top.width/2,movingX+top.width/2);if(right-left<.24){draw();finishGame('支撑面积不足，高塔未能继续！');return;}if(perfect){left=top.x-top.width/2;right=top.x+top.width/2;}layers.push({x:(left+right)/2,width:right-left});gameScore+=perfect?30:15;updateStats();update(perfect?'PERFECT！完整保留':'边缘切割完成');draw();if(layers.length===11){finishGame('10 层空中高塔完工！');return;}movingX=direction>0?-2.8:2.8;};
    bindLabInput(event=>{if(event.target.closest('[data-stack-real]'))drop();if(event.target.closest('[data-stack-view]')){yaw+=Math.PI/5;draw();}});spaceKeyControls(action=>{if(action==='action')drop();});const tick=()=>{ticks++;movingX+=direction*(.06+layers.length*.002);if(movingX>3.2){movingX=3.2;direction=-1;}if(movingX<-3.2){movingX=-3.2;direction=1;}draw();};update();draw();addLoop(tick,33);startClock(this.seconds,'建筑时间结束！');
  }
};

modeLibrary.drone3d = {
  seconds: 85,
  hint: '左右调轨、上下调高度，使无人机中心穿过前方光环。绿色投影显示光环目标，错过 3 个将返航。',
  template: () => spaceTemplate('无人机穿环','三维高度控制 / 光环与机身同一坐标 / 12 环目标',
    '<div class="space-button-row"><button data-fly="left">← 左</button><button data-fly="up">↑ 升</button><button data-fly="down">↓ 降</button><button data-fly="right">右 →</button></div>'),
  start() {
    const renderer=spaceRenderer();if(!renderer)return;let lane=1,altitude=1,ticks=0,misses=0,passed=0,rings=[{lane:1,altitude:1,z:-5,done:false}];const hud=playfield.querySelector('.space-hud'),cx=i=>(i-1)*2,cy=i=>1+i*1.4;
    const update=()=>{const next=rings.find(r=>!r.done);hud.textContent='通过 '+passed+' / 12 · 错过 '+misses+' / 3 · 当前 '+(lane+1)+' 轨 '+(altitude+1)+' 层'+(next?' · 目标 '+(next.lane+1)+' 轨 '+(next.altitude+1)+' 层':'');};
    const draw=()=>{renderer.begin([9,8,14],[0,2,-1]);renderer.draw('box',[0,-.25,-4],[8,.15,23],[.07,.16,.25]);for(let i=0;i<3;i++){renderer.draw('box',[cx(i),-.15,-4],[.025,.02,23],[.18,.4,.43]);for(let h=0;h<3;h++)renderer.draw('sphere',[cx(i),cy(h),4],[.045,.045,.045],[.2,.39,.49]);}rings.forEach(r=>renderer.draw('torus',[cx(r.lane),cy(r.altitude),r.z],[.7,.7,.7],spacePalette.lime,[Math.PI/2,0,0],.4));const px=cx(lane),py=cy(altitude),z=4;renderer.draw('box',[px,py,z],[.55,.2,.45],spacePalette.blue);for(const a of [-1,1])for(const b of [-1,1]){renderer.beam([px,py,z],[px+a*.48,py,z+b*.4],[.35,.6,.74],.025);renderer.draw('torus',[px+a*.48,py+.04,z+b*.4],[.22,.22,.22],spacePalette.teal,[0,0,0],.15);}const next=rings.find(r=>!r.done);if(next)renderer.draw('torus',[cx(next.lane),cy(next.altitude),4],[.73,.73,.73],[.24,.44,.3],[Math.PI/2,0,0],.1);};
    const move=direction=>{if(direction==='left')lane=Math.max(0,lane-1);if(direction==='right')lane=Math.min(2,lane+1);if(direction==='up')altitude=Math.min(2,altitude+1);if(direction==='down')altitude=Math.max(0,altitude-1);update();draw();};
    const tick=()=>{ticks++;if(ticks%100===0)rings.push({lane:random(3),altitude:random(3),z:-13,done:false});for(const ring of rings){ring.z+=.13;if(!ring.done&&ring.z>=4){ring.done=true;if(lane===ring.lane&&altitude===ring.altitude){passed++;gameScore+=25;updateStats();}else misses++;}}rings=rings.filter(r=>r.z<8);update();draw();if(misses>=3)finishGame('错过三个光环，无人机安全返航！');else if(passed>=12)finishGame('12 个光环全部穿越成功！');};
    bindLabInput(event=>{const button=event.target.closest('[data-fly]');if(button)move(button.dataset.fly);});spaceKeyControls(move);update();draw();addLoop(tick,33);startClock(this.seconds,'飞行窗口结束，安全降落！');
  }
};
