'use strict';

// Each title in the new-release shelf has its own rules and state.
modeLibrary.catTerritory = {
  seconds: 95,
  hint: '点击与你的蓝色领地相邻的空格扩张；橙猫电脑随后行动，领地更多的一方获胜。',
  template: () => labMode('喵喵大作战', '回合制占地 / 你对电脑 / 上下左右相邻',
    '<div class="territory-grid">'+Array.from({length:36},(_,i)=>'<button data-territory="'+i+'" aria-label="领地 '+(i+1)+'"></button>').join('')+'</div><div class="lab-status" id="territoryStatus"></div>'),
  start() {
    const cells=Array(36).fill(0);cells[0]=1;cells[35]=2;let busy=false;
    const adjacent=index=>[index%6>0?index-1:-1,index%6<5?index+1:-1,index-6,index+6].filter(i=>i>=0&&i<36);
    const frontier=owner=>cells.map((cell,i)=>cell===0&&adjacent(i).some(j=>cells[j]===owner)?i:-1).filter(i=>i>=0);
    const count=owner=>cells.filter(cell=>cell===owner).length;
    const render=()=>{const choices=frontier(1);playfield.querySelectorAll('[data-territory]').forEach((button,i)=>{button.className=cells[i]===1?'territory-you':cells[i]===2?'territory-bot':choices.includes(i)?'territory-open':'';button.textContent=i===0?'🐱':i===35?'🐈':cells[i]?'●':'';button.disabled=busy||!choices.includes(i);button.setAttribute('aria-label','第 '+(i+1)+' 格 · '+(cells[i]===1?'你的领地':cells[i]===2?'电脑领地':choices.includes(i)?'可扩张':'空地'));});playfield.querySelector('#territoryStatus').textContent='蓝猫 '+count(1)+' 格 / 橙猫 '+count(2)+' 格 · '+(busy?'电脑正在行动':'点击亮边空格扩张');};
    const done=()=>{if(cells.includes(0)&&frontier(1).length&&frontier(2).length)return false;const won=count(1)>count(2);gameScore+=won?80:count(1)===count(2)?30:0;updateStats();render();finishGame(won?'蓝猫获得更多领地，获胜！':count(1)===count(2)?'两只猫平分了小岛！':'橙猫占领更多，下次试着抢占中央！');return true;};
    bindLabInput(event=>{const button=event.target.closest('[data-territory]');if(!button||busy)return;const index=Number(button.dataset.territory);if(!frontier(1).includes(index))return;cells[index]=1;gameScore+=5;updateStats();if(done())return;busy=true;render();gameDelay(()=>{const options=frontier(2);options.sort((a,b)=>adjacent(b).filter(i=>!cells[i]).length-adjacent(a).filter(i=>!cells[i]).length);if(options.length)cells[options[0]]=2;busy=false;if(!done())render();},360);});
    render();startClock(this.seconds,'小岛日落了，本局按已占领地计分！');
  }
};

modeLibrary.deepDive = {
  seconds: 90,
  hint: '下潜到样本附近采集，再上浮至 0 米返航计分。90 米以下会累积压力，氧气耗尽则丢失背包。',
  template: () => labMode('深海潜行记', '样本只在安全返航后计分 / 深潜注意压力',
    '<canvas class="lab-canvas" id="diveCanvas" aria-label="潜艇深度与海洋样本"></canvas><div class="lab-status" id="diveStatus"></div><div class="lab-actions dive-controls"><button data-dive="down">下潜 12m ↓</button><button data-dive="collect">采集样本</button><button data-dive="up">上浮 12m ↑</button></div>'),
  start() {
    const {ctx,width,height}=labCanvas('diveCanvas');let depth=0,oxygen=100,pressure=0,bag=[],returned=new Set(),time=0,lastMove=-1000;
    const samples=[{depth:24,name:'月光水母',icon:'♧',color:'#98e4ff'},{depth:48,name:'珊瑚孢子',icon:'✿',color:'#ffa8c9'},{depth:84,name:'深海晶砂',icon:'◇',color:'#c4aeff'},{depth:108,name:'热泉微生物',icon:'✦',color:'#ffe0a3'}];
    const status=message=>{playfield.querySelector('#diveStatus').textContent=message||depth+'m · 氧气 '+Math.ceil(oxygen)+'% · 压力 '+Math.ceil(pressure)+'% · 背包 '+bag.length+' / 已返航 '+returned.size;};
    const action=kind=>{if(kind==='collect'){const index=samples.findIndex((s,i)=>Math.abs(s.depth-depth)<=6&&!bag.includes(i)&&!returned.has(i));if(index<0){status('附近没有未采集样本，查看深度标尺');return;}bag.push(index);status('采集 '+samples[index].name+' · 记得上浮返航');draw();return;}if(gameNow()-lastMove<150)return;lastMove=gameNow();depth=Math.max(0,Math.min(120,depth+(kind==='down'?12:-12)));if(depth===0){bag.forEach(i=>{returned.add(i);gameScore+=30+i*10;});bag=[];oxygen=100;pressure=0;updateStats();if(returned.size===4){draw();finishGame('四种深海样本全部安全送达！');return;}}status();draw();};
    const draw=()=>{const gradient=ctx.createLinearGradient(0,0,0,height);gradient.addColorStop(0,'#204b68');gradient.addColorStop(1,'#07142e');ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);const top=18,bottom=height-16,scale=(bottom-top)/125;ctx.textAlign='left';ctx.font='10px sans-serif';for(let d=0;d<=120;d+=24){const y=top+d*scale;ctx.fillStyle='#547893';ctx.fillText(d+'m',8,y+4);ctx.strokeStyle='#a4daef18';ctx.beginPath();ctx.moveTo(45,y);ctx.lineTo(width,y);ctx.stroke();}samples.forEach((s,i)=>{if(returned.has(i)||bag.includes(i))return;const x=width*.73+Math.sin(time*.6+i)*8,y=top+s.depth*scale;ctx.fillStyle=s.color;ctx.font='23px sans-serif';ctx.fillText(s.icon,x,y+7);ctx.font='9px sans-serif';ctx.fillText(s.name,Math.min(x+28,width-65),y+3);});const y=top+depth*scale,x=width*.43;ctx.fillStyle='#edc476';ctx.beginPath();ctx.ellipse(x,y,21,11,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#7cdeef';ctx.beginPath();ctx.arc(x+7,y,5,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#d9f2f440';for(let i=0;i<8;i++){ctx.beginPath();ctx.arc(width*(.2+i*.08),height-((time*16+i*29)%height),2+i%2,0,Math.PI*2);ctx.stroke();}};
    const tick=()=>{time+=.1;if(depth>0){oxygen-=.1*(1+depth*.012);pressure=Math.max(0,pressure+.1*(depth>90?(depth-90)*.2:-7));if(oxygen<=0||pressure>=100){bag=[];depth=0;oxygen=100;pressure=0;status('紧急上浮，背包丢失；已返航样本保留');draw();return;}}status();draw();};
    bindLabInput(event=>{const button=event.target.closest('[data-dive]');if(button)action(button.dataset.dive);});modeKeydown=event=>{if(event.repeat)return;const kind={ArrowDown:'down',ArrowUp:'up',Space:'collect'}[event.code];if(kind){event.preventDefault();action(kind);}};document.addEventListener('keydown',modeKeydown);status();draw();addLoop(tick,100);startClock(this.seconds,'海洋考察结束，只统计安全返航的样本！');
  }
};

modeLibrary.polarityBounce = {
  seconds: 85,
  hint: '小方块自动弹跳，用左右键调整位置；落到平台前切换为相同颜色。攀上 10 层获胜。',
  template: () => labMode('弹跳小方块', '自动弹跳 / 双色平台 / 3 次救援',
    '<canvas class="lab-canvas" id="bounceCanvas" aria-label="双色弹跳平台"></canvas><div class="lab-status" id="bounceStatus"></div><div class="lab-actions bounce-controls"><button data-bounce="left" aria-label="向左移动">←</button><button data-bounce-color="0">紫色 · 1</button><button data-bounce-color="1">青色 · 2</button><button data-bounce="right" aria-label="向右移动">→</button></div>'),
  start() {
    const {ctx,width,height}=labCanvas('bounceCanvas'),colors=['#c2a0ff','#7ee5dc'];let x=.5,y=.02,velocity=1.02,color=0,camera=0,highest=0,lives=3;
    const positions=[.5,.5,.29,.62,.38,.7,.48,.24,.55,.74,.46];const platforms=positions.map((px,i)=>({x:px,y:i*.18,color:i%2===1?0:1,index:i}));
    const status=()=>{playfield.querySelector('#bounceStatus').textContent='高度 '+highest+' / 10 · 救援 '+lives+' · 当前'+(color?'青色':'紫色');playfield.querySelectorAll('[data-bounce-color]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.bounceColor)===color)));};
    const move=direction=>x=Math.max(.05,Math.min(.95,x+(direction==='left'?-.065:.065)));
    const draw=()=>{ctx.fillStyle='#141a36';ctx.fillRect(0,0,width,height);const py=alt=>height-(alt-camera)*height*.93-12;ctx.strokeStyle='#ffffff09';for(let i=0;i<10;i++){ctx.beginPath();ctx.moveTo(i*width/9,0);ctx.lineTo(i*width/9,height);ctx.stroke();}platforms.forEach(p=>{const sy=py(p.y);if(sy<-10||sy>height+15)return;ctx.fillStyle=p.index===0?'#566482':colors[p.color];ctx.fillRect((p.x-.14)*width,sy,width*.28,7);ctx.font='9px sans-serif';ctx.textAlign='center';ctx.fillStyle='#9eacca';ctx.fillText(p.index===0?'起点':p.index+'F',p.x*width,sy+19);});ctx.fillStyle=colors[color];ctx.shadowColor=colors[color];ctx.shadowBlur=14;ctx.fillRect(x*width-8,py(y)-16,16,16);ctx.shadowBlur=0;};
    const tick=()=>{const previous=y;velocity-=1.8*.033;y+=velocity*.033;if(velocity<0){for(const p of platforms){if(previous>=p.y&&y<=p.y&&Math.abs(x-p.x)<.155&&(p.index===0||color===p.color)){y=p.y;velocity=1.02;if(p.index>highest){highest=p.index;gameScore+=15;updateStats();status();if(highest===10){draw();finishGame('双色空岛全部登顶！');return;}}break;}}}camera=Math.max(camera,y-.64);if(y<camera-.16){lives--;if(!lives){finishGame('救援次数用尽，再来一次！');return;}const home=platforms[highest];x=home.x;y=home.y+.01;velocity=1.02;camera=Math.max(0,home.y-.25);status();}draw();};
    bindLabInput(event=>{const b=event.target.closest('[data-bounce]'),c=event.target.closest('[data-bounce-color]');if(b)move(b.dataset.bounce);if(c){color=Number(c.dataset.bounceColor);status();}});modeKeydown=event=>{if(event.code==='ArrowLeft')move('left');if(event.code==='ArrowRight')move('right');if(event.code==='Digit1'||event.code==='Digit2'){color=event.code==='Digit1'?0:1;status();}};document.addEventListener('keydown',modeKeydown);status();draw();addLoop(tick,33);startClock(this.seconds,'弹跳考察结束！');
  }
};

modeLibrary.heatKitchen = {
  seconds: 100,
  hint: '调节炉温到订单温度，每面煎 4–6 秒再翻面或出餐；温度过高或煎太久会烧焦。',
  template: () => labMode('料理大挑战', '控制火候 / 两面煎制 / 完成 3 份订单',
    '<div class="kitchen-order" id="kitchenOrder"></div><div class="frying-pan"><span id="kitchenFood">🥞</span><i></i><b id="kitchenTemp">20°C</b></div><div class="kitchen-meters"><label>正面 <progress id="frontCook" max="6" value="0"></progress><output id="frontSeconds">0.0s</output></label><label>背面 <progress id="backCook" max="6" value="0"></progress><output id="backSeconds">0.0s</output></label></div><label class="kitchen-heat">炉温 <input data-kitchen-heat type="range" min="20" max="100" value="65"><output>65°C</output></label><div class="lab-status" id="kitchenStatus"></div><div class="lab-actions"><button data-kitchen-flip>翻面 ↻</button><button data-kitchen-serve>出餐 →</button></div>'),
  start() {
    const heat=playfield.querySelector('[data-kitchen-heat]');let order=0,lives=3,temp=20,side=0,cooked=[0,0],burn=0,error=0,ticks=0;const recipes=[{icon:'🥞',name:'云朵松饼',temp:65},{icon:'🐟',name:'香煎鱼排',temp:75},{icon:'🍳',name:'太阳煎蛋',temp:55}];
    const status=message=>{playfield.querySelector('#kitchenStatus').textContent=message||'第 '+(order+1)+' 份 · 锅具 '+lives+' · 焦化 '+Math.round(burn)+'% · 正在煎'+(side?'背面':'正面');};
    const render=()=>{playfield.querySelector('#kitchenTemp').textContent=Math.round(temp)+'°C';playfield.querySelector('#frontCook').value=cooked[0];playfield.querySelector('#backCook').value=cooked[1];playfield.querySelector('#frontSeconds').textContent=cooked[0].toFixed(1)+'s';playfield.querySelector('#backSeconds').textContent=cooked[1].toFixed(1)+'s';playfield.querySelector('#kitchenFood').style.transform='rotate('+(side?180:0)+'deg) scale('+ (1+Math.sin(ticks*.2)*.025)+')';};
    const next=()=>{side=0;cooked=[0,0];burn=0;error=0;ticks=0;const r=recipes[order];playfield.querySelector('#kitchenOrder').textContent=r.name+' · 目标 '+r.temp+'°C · 每面 4–6s';playfield.querySelector('#kitchenFood').textContent=r.icon;status();render();};
    const ruin=()=>{lives--;if(!lives){finishGame('锅具都烧坏了，厨师休息一下！');return;}next();status('这一份烧焦了 · 调低炉温再试 · 锅具 '+lives);};
    const tick=()=>{temp+=(Number(heat.value)-temp)*.11;ticks++;if(temp>=35){cooked[side]+=.1*Math.min(1.2,temp/recipes[order].temp);error+=Math.abs(temp-recipes[order].temp);if(temp>recipes[order].temp+15)burn+=(temp-recipes[order].temp-15)*.12;if(cooked[side]>6)burn+=4;}if(burn>=100){ruin();return;}status();render();};
    heat.oninput=()=>heat.nextElementSibling.textContent=heat.value+'°C';bindLabInput(event=>{if(event.target.closest('[data-kitchen-flip]')){if(side){status('已经翻面，背面完成后就可以出餐');return;}if(cooked[0]<4){status('正面还没熟，至少煎 4 秒再翻面');return;}side=1;status();render();}if(event.target.closest('[data-kitchen-serve]')){if(!side||cooked.some(v=>v<4)){status('两面都至少煎 4 秒再出餐');return;}gameScore+=Math.max(20,Math.round(100-error/Math.max(1,ticks)-burn*.5));order++;updateStats();if(order===3){finishGame('三份双面料理全部完成！');return;}next();}});next();addLoop(tick,100);startClock(this.seconds,'餐厅打烊，已完成的订单计入成绩！');
  }
};

const flowerPigments=[null,{name:'珊瑚红',color:'#ff9aab'},{name:'海洋蓝',color:'#8ec6ff'},{name:'暮光紫',color:'#c6a0ed'},{name:'晨光黄',color:'#f4df8b'},{name:'夕阳橙',color:'#ffc391'},{name:'薄荷绿',color:'#a8e5be'},{name:'月光白',color:'#eef4f2'}];
modeLibrary.flowerBreeding = {
  seconds: 100,
  hint: '选两株亲本再授粉，花朵保留双方的色素。红＋蓝＝紫，蓝＋黄＝绿；培育并交付四种目标花。',
  template: () => labMode('花园物语', '奇想色素育种 / 亲本可以重复使用',
    '<div class="flower-request" id="flowerRequest"></div><div class="flower-parents" id="flowerParents"></div><div class="flower-nursery" id="flowerNursery"></div><div class="lab-status" id="flowerStatus"></div><div class="lab-actions"><button data-flower-breed>授粉育种 ✿</button><button data-flower-deliver>交付目标花 →</button></div>'),
  start() {
    const stock=new Set([1,2,4]),requests=[3,6,5,7];let selected=[],round=0;
    const render=()=>{const target=flowerPigments[requests[round]];playfield.querySelector('#flowerRequest').innerHTML='花展 '+(round+1)+' / 4 · 请培育 <strong style="color:'+target.color+'">'+target.name+'</strong>';playfield.querySelector('#flowerNursery').innerHTML=[...stock].sort((a,b)=>a-b).map(mask=>'<button data-flower="'+mask+'" aria-pressed="'+selected.includes(mask)+'" style="--flower:'+flowerPigments[mask].color+'"><span>✿</span><small>'+flowerPigments[mask].name+'</small><i>'+[1,2,4].map((bit,i)=>'<b style="opacity:'+(mask&bit?1:.15)+';background:'+['#ff9aab','#8ec6ff','#f4df8b'][i]+'"></b>').join('')+'</i></button>').join('');playfield.querySelector('#flowerParents').innerHTML=[0,1].map(i=>'<span style="color:'+(selected[i]?flowerPigments[selected[i]].color:'#62718c')+'">'+(selected[i]?'✿':'？')+'</span>').join('<b>＋</b>');};
    const status=message=>playfield.querySelector('#flowerStatus').textContent=message;
    bindLabInput(event=>{const flower=event.target.closest('[data-flower]');if(flower){const mask=Number(flower.dataset.flower);if(selected.includes(mask))selected=selected.filter(v=>v!==mask);else{if(selected.length===2)selected.shift();selected.push(mask);}render();return;}if(event.target.closest('[data-flower-breed]')){if(selected.length!==2){status('先在苗圃中选择两株不同亲本');return;}const child=selected[0]|selected[1],fresh=!stock.has(child);stock.add(child);if(fresh){gameScore+=15;updateStats();}status((fresh?'发现新品种：':'苗圃已有：')+flowerPigments[child].name);selected=[];render();}if(event.target.closest('[data-flower-deliver]')){if(!stock.has(requests[round])){status('目标花还没培育出来，试试组合对应色素');return;}gameScore+=40;round++;updateStats();if(round===4){finishGame('四色花展准备完毕，育种成功！');return;}selected=[];render();status('花朵交付成功，下一个花展订单来了');}});render();status('花瓣下的色点表示拥有的色素，组合不同色素试试');startClock(this.seconds,'花展开幕，已交付的花朵获得评分！');
  }
};

modeLibrary.numberVault = {
  seconds: 110,
  hint: '三个转盘上的数字都在 0–9 之间。根据三条两数之和，推理 A、B、C，验证打开房间。',
  template: () => labMode('神秘数字屋', '三条线索 / 五扇机关门 / 2 次提示',
    '<div class="vault-clues" id="vaultClues"></div><div class="vault-dials">'+['A','B','C'].map((name,i)=>'<div><small>'+name+'</small><button data-vault-dial="'+i+'" data-step="1" aria-label="增加 '+name+'">＋</button><output data-vault-value="'+i+'">0</output><button data-vault-dial="'+i+'" data-step="-1" aria-label="减少 '+name+'">−</button></div>').join('')+'</div><div class="lab-status" id="vaultStatus"></div><div class="lab-actions"><button data-vault-hint>查看提示</button><button data-vault-test>验证机关 →</button></div>'),
  start() {
    let answer=[],values=[0,0,0],round=0,hints=2,tries=4;const pairs=[[0,1],[1,2],[0,2]],names=['A','B','C'];
    const render=()=>{playfield.querySelectorAll('[data-vault-value]').forEach((output,i)=>output.textContent=values[i]);};
    const status=message=>playfield.querySelector('#vaultStatus').textContent=message||'房间 '+(round+1)+' / 5 · 剩余验证 '+tries+' · 提示 '+hints;
    const next=()=>{answer=Array.from({length:3},()=>1+random(8));values=[0,0,0];playfield.querySelector('#vaultClues').innerHTML=pairs.map(([a,b])=>'<span>'+names[a]+' + '+names[b]+' = <b>'+(answer[a]+answer[b])+'</b></span>').join('');render();status();};
    bindLabInput(event=>{const dial=event.target.closest('[data-vault-dial]');if(dial){const i=Number(dial.dataset.vaultDial);values[i]=(values[i]+Number(dial.dataset.step)+10)%10;render();return;}if(event.target.closest('[data-vault-hint]')){if(!hints){status('提示用完了，把三条线索相加可以得到两倍的总和');return;}hints--;status('提示：'+names[round%3]+' = '+answer[round%3]+' · 剩余提示 '+hints);}if(event.target.closest('[data-vault-test]')){if(values.every((value,i)=>value===answer[i])){gameScore+=60;round++;updateStats();if(round===5){finishGame('五扇数字机关门全部打开！');return;}next();}else{tries--;if(!tries){finishGame('机关验证次数用尽，再推理一次吧！');return;}const matched=pairs.filter(([a,b])=>values[a]+values[b]===answer[a]+answer[b]).length;status('符合 '+matched+' / 3 条线索 · 剩余验证 '+tries);}}});next();startClock(this.seconds,'数字屋观测结束！');
  }
};

// Two real players share one device; no network or account is needed.
modeLibrary.bubbles = {
  seconds: 30,
  hint: '同屏双人：蓝方按 A，粉方按 L，也可以各点自己的按钮。等泡泡变绿再抢拍，提前按会扣分。',
  template: () => labMode('泡泡星球', '本地双人反应对决 / 8 回合 / 每方每回合只能抢拍一次',
    '<div class="duel-arenas"><div><strong id="duelScore0">0</strong><span class="duel-bubble" id="duelBubble0">○</span><button data-duel="0">蓝方 · A</button></div><div><strong id="duelScore1">0</strong><span class="duel-bubble" id="duelBubble1">○</span><button data-duel="1">粉方 · L</button></div></div><div class="lab-status" id="duelStatus"></div>'),
  start() {
    let scores=[0,0],pressed=[false,false],round=0,ready=false,goTime=0;
    const render=()=>scores.forEach((score,i)=>{playfield.querySelector('#duelScore'+i).textContent=score;playfield.querySelector('[data-duel="'+i+'"]').disabled=pressed[i];});
    const next=()=>{round++;if(round>8){gameScore=Math.max(...scores);updateStats();finishGame(scores[0]===scores[1]?'两位玩家平局！':(scores[0]>scores[1]?'蓝方':'粉方')+'赢得泡泡对决！');return;}ready=false;pressed=[false,false];render();playfield.querySelector('#duelStatus').textContent='第 '+round+' / 8 回合 · 等待绿色信号…';playfield.querySelectorAll('.duel-bubble').forEach(b=>{b.classList.remove('duel-ready');b.textContent='○';});gameDelay(()=>{ready=true;goTime=gameNow();playfield.querySelector('#duelStatus').textContent='绿色信号！抢拍！';playfield.querySelectorAll('.duel-bubble').forEach(b=>{b.classList.add('duel-ready');b.textContent='✦';});},650+random(450));gameDelay(next,2200);};
    const hit=index=>{if(pressed[index])return;pressed[index]=true;if(ready){const reaction=Math.round(gameNow()-goTime);scores[index]+=Math.max(3,30-Math.floor(reaction/40));playfield.querySelector('#duelBubble'+index).textContent=reaction+'ms';}else{scores[index]=Math.max(0,scores[index]-5);playfield.querySelector('#duelBubble'+index).textContent='抢早了';}render();gameScore=Math.max(...scores);updateStats();};
    bindLabInput(event=>{const button=event.target.closest('[data-duel]');if(button)hit(Number(button.dataset.duel));});modeKeydown=event=>{if(event.repeat)return;if(event.code==='KeyA')hit(0);if(event.code==='KeyL')hit(1);};document.addEventListener('keydown',modeKeydown);next();startClock(this.seconds,'双人反应对决结束！');
  }
};
const bubbleEntry=games.find(game=>game.name==='泡泡星球');bubbleEntry.label='本地双人';bubbleEntry.desc='同屏双人 · 反应对决';
const releaseModes={'喵喵大作战':'catTerritory','深海潜行记':'deepDive','弹跳小方块':'polarityBounce','料理大挑战':'heatKitchen','花园物语':'flowerBreeding','神秘数字屋':'numberVault'};
Object.assign(gameModeMap,releaseModes);
const releaseDescriptions=['策略 · 回合占地','探索 · 深潜返航','动作 · 双色弹跳','模拟 · 火候控制','益智 · 色素育种','益智 · 线索推理'];
newGames.forEach((game,i)=>{game.desc=releaseDescriptions[i];const entry=games.find(item=>item.name===game.name);if(entry){entry.desc=game.desc;entry.category=['益智','动作','动作','休闲','益智','益智'][i];}const row=[...document.querySelectorAll('.new-item')].find(el=>el.querySelector('h3').textContent===game.name);if(row)row.querySelector('p').textContent=game.desc;});
document.querySelector('.hero-meta span:last-child').innerHTML='<strong>15 款</strong> 新增与独立重制';
renderGames();
document.querySelectorAll('.genre-card').forEach(button=>button.querySelector('small').textContent=games.filter(game=>button.dataset.filter==='全部'||game.category===button.dataset.filter).length+' 款');
