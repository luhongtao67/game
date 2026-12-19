'use strict';
const spacePalette = { floor:[.08,.15,.23], teal:[.23,.86,.78], lime:[.8,.94,.34], coral:[1,.39,.47], gold:[1,.75,.31], blue:[.36,.61,1] };
function spaceTemplate(title, subtitle, controls) {
  return '<div class="mode-board space-board"><canvas class="webgl-canvas" aria-label="'+title+'三维场景"></canvas><div class="space-heading"><span>REALTIME 3D</span><strong>'+title+'</strong><small>'+subtitle+'</small></div><div class="space-hud" role="status"></div><div class="space-labels"></div><div class="space-controls">'+controls+'</div></div>';
}
function spaceRenderer() { return Space3D.create(playfield.querySelector('.webgl-canvas')); }
function spaceLabel(label,position,renderer) {
  const point=renderer.project(position);label.style.left=point.x+'px';label.style.top=point.y+'px';
}
function spaceGrid(renderer,size=6) {
  renderer.draw('box',[0,-.2,0],[size*2,.12,size*2],spacePalette.floor);
  for(let i=-size;i<=size;i++){
    renderer.draw('box',[i,-.13,0],[.012,.015,size*2],[.13,.25,.34]);
    renderer.draw('box',[0,-.13,i],[size*2,.015,.012],[.13,.25,.34]);
  }
}

modeLibrary.slingshot = {
  seconds: 100,
  hint: '调节方向与推力，参考虚线轨迹绕过行星，将快递送进绿色接收站。',
  template: () => spaceTemplate('引力弹弓快递','轨道物理 / 4 个接收站 / 3 次备用飞船',
    '<div class="flight-sliders"><label>方向 <input data-flight-angle type="range" min="-75" max="75" value="35"><output>35°</output></label><label>推力 <input data-flight-power type="range" min="22" max="58" value="38"><output>3.8</output></label></div><div class="space-button-row"><button data-flight-launch>发射快递 ↑</button><button data-flight-recall>召回</button><button data-space-view aria-label="旋转视角">旋转视角 ↻</button></div>'),
  start() {
    const renderer=spaceRenderer();if(!renderer)return;
    const origin={x:-4.7,z:0},angleInput=playfield.querySelector('[data-flight-angle]'),powerInput=playfield.querySelector('[data-flight-power]');
    const hud=playfield.querySelector('.space-hud');let body=null,flightTime=0,level=0,lives=3,yaw=.25,trail=[],target={x:2,z:3};
    const seeds=[[35,3.8],[48,4.3],[-38,4.7],[-54,3.8]];
    const physics=(state,dt)=>{const r2=state.x*state.x+state.z*state.z,factor=6/Math.pow(Math.max(.65,r2),1.5);state.vx-=state.x*factor*dt;state.vz-=state.z*factor*dt;state.x+=state.vx*dt;state.z+=state.vz*dt;};
    const createBody=(angle,power)=>({x:origin.x,z:origin.z,vx:Math.cos(angle*Math.PI/180)*power,vz:Math.sin(angle*Math.PI/180)*power});
    const setTarget=()=>{const probe=createBody(...seeds[level]);for(let i=0;i<70;i++)physics(probe,.033);target={x:probe.x,z:probe.z};};
    const updateHud=message=>{hud.textContent=message||'接收站 '+(level+1)+' / 4 · 备用飞船 '+lives+(body?' · 正在飞行':' · 调整轨迹后发射');};
    const input=()=>{angleInput.nextElementSibling.textContent=angleInput.value+'°';powerInput.nextElementSibling.textContent=(Number(powerInput.value)/10).toFixed(1);};
    const launch=()=>{if(body||!gameRunning)return;body=createBody(Number(angleInput.value),Number(powerInput.value)/10);flightTime=0;trail=[];updateHud();};
    const fail=()=>{body=null;trail=[];lives--;if(!lives){finishGame('备用飞船用尽，快递站返航！');return;}updateHud('快递未送达 · 备用飞船 '+lives+' · 可重新调整方向');};
    const draw=()=>{
      const camera=[Math.sin(yaw)*13,11,Math.cos(yaw)*13];renderer.begin(camera,[0,0,0]);spaceGrid(renderer,7);
      renderer.draw('sphere',[0,.15,0],[1,1,1],[.24,.39,.68]);
      renderer.draw('torus',[0,.15,0],[1.45,1.45,1.45],[.36,.6,.79],[.2,0,.13]);
      renderer.draw('cylinder',[origin.x,.15,origin.z],[.6,.4,.6],[.18,.35,.43]);
      renderer.draw('torus',[target.x,.25,target.z],[.65,.65,.65],spacePalette.lime,[0,0,0],.5);
      renderer.draw('sphere',[target.x,.5,target.z],[.16,.16,.16],spacePalette.lime,[0,0,0],.6);
      if(!body){const preview=createBody(Number(angleInput.value),Number(powerInput.value)/10);for(let i=0;i<130;i++){physics(preview,.033);if(Math.hypot(preview.x,preview.z)<1.15||Math.hypot(preview.x,preview.z)>10)break;if(i%5===0)renderer.draw('sphere',[preview.x,.38,preview.z],[.045,.045,.045],[.35,.72,.7],[0,0,0],.3);}}
      trail.forEach((point,i)=>{if(i%3===0)renderer.draw('sphere',[point.x,.4,point.z],[.045,.045,.045],spacePalette.gold);});
      const ship=body||origin;renderer.draw('box',[ship.x,.45,ship.z],[.28,.28,.45],spacePalette.gold,[0,body?Math.atan2(body.vx,body.vz):Math.PI/2,0],.15);
    };
    const tick=()=>{
      if(body){physics(body,.033);flightTime+=.033;trail.push({x:body.x,z:body.z});if(trail.length>60)trail.shift();
        if(Math.hypot(body.x-target.x,body.z-target.z)<.7){gameScore+=100+Math.max(0,25-Math.floor(flightTime*5));level++;body=null;trail=[];updateStats();draw();if(level===4){finishGame('4 件星际快递全部准时送达！');return;}setTarget();updateHud('送达成功！下一个接收站已点亮');}
        else if(Math.hypot(body.x,body.z)<1.15||Math.hypot(body.x,body.z)>10||flightTime>9){fail();if(!gameRunning)return;}}
      draw();
    };
    angleInput.oninput=input;powerInput.oninput=input;
    bindLabInput(event=>{if(event.target.closest('[data-flight-launch]'))launch();if(event.target.closest('[data-flight-recall]')){body=null;trail=[];updateHud();}if(event.target.closest('[data-space-view]'))yaw+=Math.PI/5;});
    modeKeydown=event=>{if(event.code==='Space'&&!event.repeat&&event.target.tagName!=='INPUT'){event.preventDefault();launch();}};document.addEventListener('keydown',modeKeydown);
    setTarget();input();updateHud();draw();addLoop(tick,33);startClock(this.seconds,'快递窗口关闭，仅送达订单计分！');
  }
};

const prismLevels = [
  {start:[-3,1],end:[2,-3],mirrors:[[-1,1],[-1,-1],[2,-1]],solution:[0,0,0]},
  {start:[-3,2],end:[3,2],mirrors:[[-1,2],[-1,0],[1,0],[1,2]],solution:[0,0,1,1]},
  {start:[-3,0],end:[3,-1],mirrors:[[-2,0],[-2,-2],[0,-2],[0,1],[2,1],[2,-1]],solution:[0,0,1,1,0,0]}
];
modeLibrary.prism = {
  seconds: 110,
  hint: '点击镜片编号旋转 90°，让光线经过镜片到达金色接收器，再验证光路。',
  template: () => spaceTemplate('折光信使','三维光路 / 3 组浮空镜阵',
    '<div class="mirror-switches"></div><div class="space-button-row"><button data-prism-test>验证光路 →</button><button data-space-view>旋转视角 ↻</button></div>'),
  start() {
    const renderer=spaceRenderer();if(!renderer)return;let level=0,states=[],yaw=.55,segments=[],reached=false;
    const hud=playfield.querySelector('.space-hud'),switches=playfield.querySelector('.mirror-switches'),labels=playfield.querySelector('.space-labels');
    const trace=()=>{
      const layout=prismLevels[level];let position=[...layout.start],direction=[1,0],path=[[...position]],visited=new Set();reached=false;
      for(let i=0;i<50;i++){
        position=[position[0]+direction[0],position[1]+direction[1]];path.push([...position]);
        if(position[0]===layout.end[0]&&position[1]===layout.end[1]){reached=true;break;}
        if(Math.abs(position[0])>3.7||Math.abs(position[1])>3.7)break;
        const index=layout.mirrors.findIndex(m=>m[0]===position[0]&&m[1]===position[1]);
        const key=position.join(',')+':'+direction.join(',');if(visited.has(key))break;visited.add(key);
        if(index>=0) direction=states[index]?[direction[1],direction[0]]:[-direction[1],-direction[0]];
      }
      segments=path;hud.textContent='镜阵 '+(level+1)+' / 3 · '+(reached?'光路已接通，点击验证':'点击镜片改变光路');
    };
    const setup=()=>{
      const layout=prismLevels[level];states=layout.solution.map((value,i)=>i%2===0?1-value:value);
      switches.innerHTML=states.map((s,i)=>'<button data-mirror="'+i+'" aria-label="旋转镜片 '+(i+1)+'">'+(i+1)+' '+(s?'\\':'/')+'</button>').join('');
      labels.innerHTML=states.map((s,i)=>'<button class="space-marker" data-mirror="'+i+'" aria-label="旋转镜片 '+(i+1)+'">'+(i+1)+'</button>').join('');trace();
    };
    const draw=()=>{
      const layout=prismLevels[level];renderer.begin([Math.sin(yaw)*11,11,Math.cos(yaw)*11],[0,0,0]);spaceGrid(renderer,4);
      layout.mirrors.forEach((position,i)=>{
        renderer.draw('cylinder',[position[0],.04,position[1]],[.38,.25,.38],[.12,.29,.37]);
        renderer.draw('box',[position[0],.55,position[1]],[1.08,.65,.075],[.53,.82,.9],[0,states[i]?-Math.PI/4:Math.PI/4,0],.1);
        spaceLabel(labels.children[i],[position[0],1.25,position[1]],renderer);
      });
      renderer.draw('box',[layout.start[0],.45,layout.start[1]],[.55,.7,.55],spacePalette.teal);
      renderer.draw('torus',[layout.end[0],.45,layout.end[1]],[.4,.4,.4],spacePalette.gold,[Math.PI/2,0,0],.5);
      for(let i=1;i<segments.length;i++)renderer.beam([segments[i-1][0],.55,segments[i-1][1]],[segments[i][0],.55,segments[i][1]],reached?spacePalette.lime:spacePalette.teal,.027);
    };
    const verify=()=>{if(!reached){hud.textContent='光束尚未到达接收器，继续旋转镜片';return;}gameScore+=100;level++;updateStats();if(level===prismLevels.length){finishGame('三组镜阵全部接通，信使穿越成功！');return;}setup();draw();};
    bindLabInput(event=>{const mirror=event.target.closest('[data-mirror]');if(mirror){const i=Number(mirror.dataset.mirror);states[i]=1-states[i];switches.children[i].textContent=(i+1)+' '+(states[i]?'\\':'/');trace();draw();}if(event.target.closest('[data-prism-test]'))verify();if(event.target.closest('[data-space-view]')){yaw+=Math.PI/5;draw();}},verify);
    setup();draw();addLoop(draw,80);startClock(this.seconds,'光路实验结束！');
  }
};

modeLibrary.planetGarden = {
  seconds: 100,
  hint: '选种子和工具，再点击星球上的地块编号。匹配地形的植物长得更快；长成后收获。',
  template: () => spaceTemplate('微型星球园丁','生态经营 / 6 块土壤 / 三种外星植物',
    '<div class="garden-seeds"><span>种子</span><button data-seed="0" aria-pressed="true">蕨光草</button><button data-seed="1" aria-pressed="false">星冠花</button><button data-seed="2" aria-pressed="false">晶体菌</button></div><div class="space-button-row garden-tools"><button data-garden-tool="plant" aria-pressed="true">播种</button><button data-garden-tool="water" aria-pressed="false">浇水</button><button data-garden-tool="harvest" aria-pressed="false">收获</button><button data-space-view>视角 ↻</button></div><div class="garden-caption" role="status">选中地块播种，生长到 100% 后收获</div>'),
  start() {
    const renderer=spaceRenderer();if(!renderer)return;
    const types=[{name:'蕨光草',color:[.35,.88,.65]},{name:'星冠花',color:[.98,.59,.7]},{name:'晶体菌',color:[.56,.62,1]}];
    const positions=[[-1.1,1.65,.35],[.15,1.9,.5],[1.2,1.52,.5],[-1.2,.95,1.38],[0,1.1,1.65],[1.15,.85,1.45]];
    const plots=positions.map((position,i)=>({position:position.map(v=>v*1.05),biome:i%3,plant:null,water:0,growth:0}));
    const labels=playfield.querySelector('.space-labels'),caption=playfield.querySelector('.garden-caption'),hud=playfield.querySelector('.space-hud');
    let tool='plant',seed=0,water=50,harvested=0,yaw=0,ticks=0;
    labels.innerHTML=plots.map((p,i)=>'<button class="space-marker garden-marker" data-plot="'+i+'" aria-label="地块 '+(i+1)+'，适合'+types[p.biome].name+'">'+(i+1)+'</button>').join('');
    const update=()=>{hud.textContent='储水 '+Math.floor(water)+' / 60 · 收获 '+harvested+' / 8';plots.forEach((plot,i)=>{labels.children[i].textContent=(i+1)+' '+(plot.plant===null?'＋':Math.floor(plot.growth*100)+'%');labels.children[i].style.setProperty('--plot-color','rgb('+types[plot.biome].color.map(v=>Math.round(v*255)).join(',')+')');});};
    const draw=()=>{
      renderer.begin([Math.sin(yaw)*8,6.7,Math.cos(yaw)*8],[0,.4,0]);
      renderer.draw('sphere',[0,0,0],[2.05,2.05,2.05],[.16,.35,.45]);
      renderer.draw('torus',[0,-.55,0],[2.7,2.7,2.7],[.16,.28,.37],[.17,0,0]);
      plots.forEach((plot,i)=>{
        const p=plot.position,c=types[plot.biome].color;
        renderer.draw('sphere',p,[.34,.14,.34],c);
        if(plot.plant!==null){const grown=.18+plot.growth*.75;const plantColor=types[plot.plant].color;renderer.draw('cylinder',[p[0],p[1]+grown/2,p[2]],[.05,grown,.05],[.25,.48,.35]);
          const crown=[p[0],p[1]+grown,p[2]];
          if(plot.plant===0)renderer.draw('cone',crown,[.23,.55,.23],plantColor);
          if(plot.plant===1){renderer.draw('sphere',crown,[.25,.12,.25],plantColor);renderer.draw('sphere',[crown[0],crown[1]+.08,crown[2]],[.09,.09,.09],spacePalette.gold);}
          if(plot.plant===2)renderer.draw('box',crown,[.27,.4,.27],plantColor,[0,.4,.3],.15);
        }
        spaceLabel(labels.children[i],[p[0],p[1]+.8,p[2]],renderer);
      });
    };
    bindLabInput(event=>{
      const seedButton=event.target.closest('[data-seed]'),toolButton=event.target.closest('[data-garden-tool]'),plotButton=event.target.closest('[data-plot]');
      if(seedButton){seed=Number(seedButton.dataset.seed);playfield.querySelectorAll('[data-seed]').forEach(b=>b.setAttribute('aria-pressed',String(b===seedButton)));}
      if(toolButton){tool=toolButton.dataset.gardenTool;playfield.querySelectorAll('[data-garden-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b===toolButton)));}
      if(event.target.closest('[data-space-view]'))yaw+=Math.PI/8;
      if(plotButton){const plot=plots[Number(plotButton.dataset.plot)];
        if(tool==='plant'){if(plot.plant!==null){caption.textContent='这块土壤已经种植，可切换浇水或收获';return;}plot.plant=seed;plot.water=1.1;plot.growth=0;caption.textContent='已播种'+types[seed].name+(seed===plot.biome?' · 土壤匹配，生长加速':' · 这块土壤更适合'+types[plot.biome].name);}
        if(tool==='water'){if(plot.plant===null){caption.textContent='先在地块播种';return;}if(water<10){caption.textContent='储水不足，等待自动补充';return;}if(plot.water>1.5){caption.textContent='土壤还很湿润，无需重复浇水';return;}water-=10;plot.water=Math.min(2.3,plot.water+1.4);caption.textContent='已浇水，植物继续生长';}
        if(tool==='harvest'){if(plot.plant===null||plot.growth<1){caption.textContent='植物尚未成熟，达到 100% 才可收获';return;}gameScore+=plot.plant===plot.biome?60:40;harvested++;plot.plant=null;plot.growth=0;updateStats();caption.textContent='收获成功！种下一棵新的植物吧';if(harvested>=8){draw();update();finishGame('星球完成 8 次丰收，生态舱稳定运行！');return;}}
      }update();draw();
    });
    const tick=()=>{ticks++;water=Math.min(60,water+.055);plots.forEach(plot=>{if(plot.plant===null||plot.growth>=1)return;if(plot.water>0){plot.growth=Math.min(1,plot.growth+.033/(plot.plant===plot.biome?7:11));plot.water=Math.max(0,plot.water-.033*.16);}});if(ticks%5===0)update();draw();};
    update();draw();addLoop(tick,33);startClock(this.seconds,'生态实验结束，收获计入星球档案！');
  }
};

const spaceCatalog=[
  {name:'引力弹弓快递',category:'益智',theme:'orbit',icon:'↗',desc:'WebGL · 轨道物理',rating:'4.9',label:'全新 3D',mode:'slingshot'},
  {name:'折光信使',category:'益智',theme:'cyan',icon:'⟡',desc:'WebGL · 光路解谜',rating:'4.9',label:'全新 3D',mode:'prism'},
  {name:'微型星球园丁',category:'休闲',theme:'forest',icon:'✿',desc:'WebGL · 生态经营',rating:'4.9',label:'全新 3D',mode:'planetGarden'}
];
games.push(...spaceCatalog);spaceCatalog.forEach(game=>gameModeMap[game.name]=game.mode);
const spaceSection=document.createElement('section');spaceSection.className='shell webgl-section';spaceSection.id='space';
spaceSection.innerHTML='<div class="section-heading"><div><span class="section-kicker">SPACE PLAY / VOL. 02</span><h2>全新 · 三维奇想</h2></div><span class="dimension-note">实时光照 / 三维模型</span></div><div class="webgl-cards">'+spaceCatalog.map((game,i)=>'<button class="webgl-card webgl-card-'+i+'" data-game="'+game.name+'"><span class="webgl-badge">WEBGL 3D</span><div class="webgl-card-art"><span>'+game.icon+'</span><i></i><i></i><i></i></div><div class="webgl-card-copy"><small>0'+(i+1)+' / '+['轨道物理','光路解谜','生态经营'][i]+'</small><strong>'+game.name+'</strong><p>'+['让行星引力，成为你的发射器。','旋转镜阵，替光找到一条路。','种下不同的生命，照顾一整颗星球。'][i]+'</p></div><span class="webgl-card-arrow">↗</span></button>').join('')+'</div>';
document.querySelector('#threeD').before(spaceSection);
spaceSection.addEventListener('click',event=>{const card=event.target.closest('[data-game]');if(card)openGame(card.dataset.game);});
document.querySelector('.hero-meta strong').textContent=games.length;
document.querySelector('.hero-meta span:last-child').innerHTML='<strong>9 款</strong> 本次全新上线';
document.querySelector('#loadMore').textContent='查看全部 '+games.length+' 款游戏 ＋';
document.querySelectorAll('.genre-card').forEach(button=>button.querySelector('small').textContent=games.filter(game=>button.dataset.filter==='全部'||game.category===button.dataset.filter).length+' 款');
renderGames();
