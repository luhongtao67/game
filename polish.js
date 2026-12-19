'use strict';

// Keep the maze player, walls and exit inside the same transformed coordinate system.
modeLibrary.maze3d = {
  seconds: 70,
  hint: '方向键或屏幕按钮移动，绕过墙体抵达右下角出口；重复走动不会刷分。',
  template: () => '<div class="mode-board maze-fixed-board">'+intro('◇','迷宫出口 3D','避开立体墙体，穿过所有转角到达出口')+'<div class="maze-fixed-grid">'+Array.from({length:49},(_,i)=>'<button data-maze-cell="'+i+'" aria-label="迷宫格 '+(i+1)+'"></button>').join('')+'<span class="maze-fixed-player"></span><span class="maze-fixed-exit">✦</span></div><div class="maze3d-controls"><button data-maze-direction="up">↑</button><div><button data-maze-direction="left">←</button><button data-maze-direction="down">↓</button><button data-maze-direction="right">→</button></div></div></div>',
  start() {
    const map=['0001000','1101010','0000010','0111110','0000000','1111011','0000000'];
    const gridElement=playfield.querySelector('.maze-fixed-grid'),player=playfield.querySelector('.maze-fixed-player'),goal=playfield.querySelector('.maze-fixed-exit');
    let position=0;const visited=new Set([0]);
    const render=()=>{const row=Math.floor(position/7),col=position%7;player.style.left=((col+.5)/7*100)+'%';player.style.top=((row+.5)/7*100)+'%';goal.style.left=(6.5/7*100)+'%';goal.style.top=(6.5/7*100)+'%';};
    [...gridElement.querySelectorAll('[data-maze-cell]')].forEach((cell,i)=>{const blocked=map[Math.floor(i/7)][i%7]==='1';cell.classList.toggle('maze-wall-cell',blocked);cell.disabled=blocked;});
    const move=direction=>{
      if(!gameRunning)return;let row=Math.floor(position/7),col=position%7;
      if(direction==='up')row--;if(direction==='down')row++;if(direction==='left')col--;if(direction==='right')col++;
      if(row<0||row>6||col<0||col>6||map[row][col]==='1')return;
      position=row*7+col;if(!visited.has(position)){visited.add(position);gameScore+=2;updateStats();}render();
      if(position===48){gameScore+=50+secondsLeft;updateStats();finishGame('穿过全部转角，迷宫逃脱成功！');}
    };
    bindLabInput(event=>{const control=event.target.closest('[data-maze-direction]'),cell=event.target.closest('[data-maze-cell]');if(control)move(control.dataset.mazeDirection);if(cell){const next=Number(cell.dataset.mazeCell),r=Math.floor(next/7),c=next%7,pr=Math.floor(position/7),pc=position%7;if(Math.abs(r-pr)+Math.abs(c-pc)===1)move(r>pr?'down':r<pr?'up':c>pc?'right':'left');}});
    modeKeydown=event=>{const keys={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',a:'left',s:'down',d:'right'};if(keys[event.key]){event.preventDefault();move(keys[event.key]);}};document.addEventListener('keydown',modeKeydown);
    render();startClock(this.seconds,'迷宫时间到，再试一次吧！');
  }
};

let soundEnabled=readStorage('planet-play-sound',false)===true;
let gameAudio=null;
function playTone(frequency=440,duration=.07) {
  if(!soundEnabled)return;
  try {
    if(!gameAudio)gameAudio=new (window.AudioContext||window.webkitAudioContext)();
    if(gameAudio.state==='suspended')gameAudio.resume();
    const oscillator=gameAudio.createOscillator(),gain=gameAudio.createGain();oscillator.type='sine';oscillator.frequency.value=frequency;
    gain.gain.setValueAtTime(.045,gameAudio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,gameAudio.currentTime+duration);
    oscillator.connect(gain);gain.connect(gameAudio.destination);oscillator.start();oscillator.stop(gameAudio.currentTime+duration);
  }catch { /* Audio is optional. */ }
}
const soundButton=document.createElement('button');soundButton.id='gameSound';soundButton.textContent=soundEnabled?'♫ 音效：开':'♫ 音效：关';soundButton.setAttribute('aria-pressed',String(soundEnabled));
document.querySelector('.player-options').append(soundButton);
soundButton.onclick=()=>{soundEnabled=!soundEnabled;writeStorage('planet-play-sound',soundEnabled);soundButton.textContent=soundEnabled?'♫ 音效：开':'♫ 音效：关';soundButton.setAttribute('aria-pressed',String(soundEnabled));if(soundEnabled)playTone(520);};

// A fixed timeline with one score per beat prevents rapid tapping from farming points.
modeLibrary.rhythm3d = {
  seconds: 40,
  hint: '每 720 毫秒一个节拍，在光圈收缩到中央时按空格；同一拍只计分一次。',
  template: () => '<div class="mode-board rhythm3d-board">'+intro('♫','霓虹节奏塔','在光圈收缩到中心时敲击，开启音效可以听到节拍')+'<canvas class="three-d-canvas" id="rhythmFixedCanvas"></canvas><button class="rhythm-hit" data-rhythm-fixed>敲击 · SPACE</button></div>',
  start() {
    const canvas=playfield.querySelector('#rhythmFixedCanvas'),ctx=canvas.getContext('2d');
    const ratio=Math.min(devicePixelRatio||1,2),width=canvas.clientWidth,height=canvas.clientHeight;canvas.width=width*ratio;canvas.height=height*ratio;ctx.scale(ratio,ratio);
    const started=gameNow()+720,interval=720;let lastJudged=-1,lastSound=-1,combo=0,feedback='准备好，第一拍来了',towers=[0,0,0];
    const timing=()=>{const elapsed=gameNow()-started;const nearest=Math.round(elapsed/interval);return{elapsed,nearest,error:Math.abs(elapsed-nearest*interval)};};
    const hit=()=>{const t=timing();if(t.nearest<0||t.nearest===lastJudged)return;if(t.error>135){combo=0;feedback='稍微等一下，跟着节拍';return;}lastJudged=t.nearest;combo++;const perfect=t.error<65;gameScore+=perfect?20:10;towers[combo%3]=Math.min(10,towers[combo%3]+1);updateStats();feedback=(perfect?'PERFECT':'GOOD')+' · COMBO '+combo;playTone(perfect?760:540);};
    const render=()=>{
      const t=timing(),beat=Math.floor(t.elapsed/interval);if(beat>=0&&beat!==lastSound){lastSound=beat;playTone(beat%4===0?440:330,.035);if(beat-1>lastJudged&&beat>0)combo=0;}
      ctx.fillStyle='#100f2c';ctx.fillRect(0,0,width,height);const floor=height*.67;
      towers.forEach((level,i)=>{const x=width*(.25+i*.25),h=24+level*10,colors=[['#b59aff','#5542ad','#7761db'],['#a3f7ed','#287987','#3eb5bb'],['#ffc3d9','#8d3c73','#d45c9a']][i];
        ctx.fillStyle=colors[1];ctx.fillRect(x-20,floor-h,40,h);ctx.beginPath();ctx.moveTo(x-20,floor-h);ctx.lineTo(x,floor-h-10);ctx.lineTo(x+32,floor-h-2);ctx.lineTo(x+12,floor-h+8);ctx.closePath();ctx.fillStyle=colors[0];ctx.fill();ctx.beginPath();ctx.moveTo(x+12,floor-h+8);ctx.lineTo(x+32,floor-h-2);ctx.lineTo(x+32,floor-10);ctx.lineTo(x+12,floor);ctx.closePath();ctx.fillStyle=colors[2];ctx.fill();});
      const phase=((t.elapsed%interval)+interval)%interval/interval,radius=16+(1-phase)*46;
      ctx.strokeStyle=phase>.8?'#d8f45d':'#7888ea';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(width/2,height*.81,radius,radius*.35,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#d8f45d55';ctx.beginPath();ctx.ellipse(width/2,height*.81,16,6,0,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#c3d3e9';ctx.textAlign='center';ctx.font='11px sans-serif';ctx.fillText(feedback,width/2,24);
    };
    bindLabInput(event=>{if(event.target.closest('[data-rhythm-fixed]'))hit();},hit);render();addLoop(render,33);startClock(this.seconds,'节奏演奏完成！');
  }
};

// Theme choice persists without requiring an account.
const savedTheme=readStorage('planet-play-theme','dark');
document.body.classList.toggle('light',savedTheme==='light');
document.querySelector('.theme-icon').textContent=document.body.classList.contains('light')?'☾':'☼';
document.querySelector('#themeToggle').addEventListener('click',()=>writeStorage('planet-play-theme',document.body.classList.contains('light')?'light':'dark'));

// Show the new collection first when sorting by release order.
document.querySelectorAll('.game-card').forEach(card=>card.tabIndex=0);
const gridAccessibility=new MutationObserver(()=>document.querySelectorAll('.game-card').forEach(card=>{card.tabIndex=0;card.setAttribute('aria-label','开始玩'+card.dataset.name);}));
gridAccessibility.observe(grid,{childList:true});
grid.addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target.matches('.game-card')){event.preventDefault();openGame(event.target.dataset.name);}});
document.querySelectorAll('.collection-card').forEach((card,index)=>card.querySelector('small').textContent=games.filter(game=>game.category===['休闲','益智','动作'][index]).length+' 款游戏');
