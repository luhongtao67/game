const games = [
  { name: '糖果连连看', category: '益智', rating: '4.9', theme: 'berry', label: '超人气', desc: '消除 · 轻松益智' },
  { name: '星际防线', category: '动作', rating: '4.8', theme: 'orbit', label: '热度上升', desc: '策略 · 保卫星球' },
  { name: '像素勇者', category: '动作', rating: '4.7', theme: 'pixel', label: '新鲜出炉', desc: '冒险 · 闯关' },
  { name: '森林守护者', category: '休闲', rating: '4.8', theme: 'forest', label: '编辑推荐', desc: '模拟 · 放松' },
  { name: '甜心咖啡屋', category: '休闲', rating: '4.6', theme: 'pink', label: '好评如潮', desc: '经营 · 模拟' },
  { name: '泡泡星球', category: '多人', rating: '4.7', theme: 'cyan', label: '多人游戏', desc: '休闲 · 对战' },
  { name: '小小农场主', category: '休闲', rating: '4.8', theme: 'lime', label: '治愈系', desc: '模拟 · 养成' },
  { name: '极速飞车', category: '竞速', rating: '4.9', theme: 'sky', label: '竞速之王', desc: '赛车 · 竞速' },
  { name: '魔法拼图屋', category: '益智', rating: '4.7', theme: 'violet', label: '烧脑精选', desc: '益智 · 解谜' },
  { name: '街头投篮王', category: '动作', rating: '4.6', theme: 'orange', label: '今日热门', desc: '运动 · 挑战' }
];

const newGames = [
  { name: '喵喵大作战', desc: '多人 · 竞技', icon: '🐱', color: 'thumb-yellow' },
  { name: '深海潜行记', desc: '冒险 · 探索', icon: '🐠', color: 'thumb-blue' },
  { name: '弹跳小方块', desc: '休闲 · 闯关', icon: '🟪', color: 'thumb-pink' },
  { name: '料理大挑战', desc: '模拟 · 经营', icon: '🍳', color: 'thumb-orange' },
  { name: '花园物语', desc: '养成 · 放松', icon: '🌻', color: 'thumb-green' },
  { name: '神秘数字屋', desc: '益智 · 解谜', icon: '🔢', color: 'thumb-blue' }
];

const storageKeys = { favorites: 'planet-play-favorites', recent: 'planet-play-recent', scores: 'planet-play-scores', daily: 'planet-play-daily' };
function readStorage(key, fallback) {
  try { const value = localStorage.getItem(key); const parsed = value ? JSON.parse(value) : fallback; if(Array.isArray(fallback)) return Array.isArray(parsed) ? parsed : fallback; if(fallback && typeof fallback === 'object') return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : fallback; return typeof parsed === typeof fallback ? parsed : fallback; } catch { return fallback; }
}
function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 浏览器禁用存储时仍可正常游玩 */ }
}
let favorites = new Set(readStorage(storageKeys.favorites, []).filter(name => typeof name === 'string'));
let recentGames = readStorage(storageKeys.recent, []).filter(item => item && typeof item.name === 'string' && item.name.length < 80);
let bestScores = readStorage(storageKeys.scores, {});
for (const name of Object.keys(bestScores)) if (!Number.isFinite(bestScores[name]) || bestScores[name] < 0) delete bestScores[name];
let dailyState = readStorage(storageKeys.daily, { date: '', games: [] });
if (!Array.isArray(dailyState.games)) dailyState = { date: '', games: [] };
dailyState.games = dailyState.games.filter(name => typeof name === 'string');
let favoritesOnly = false;
let activeGameName = '';

const grid = document.querySelector('#gameGrid');
const emptyState = document.querySelector('#emptyState');
const searchInput = document.querySelector('#searchInput');
let currentFilter = '全部';
let showAll = false;
let gameTimer = null;
let modeLoops = [];
let modeTimeouts = [];
let modeCleanups = [];
let modeKeydown = null;
let activeMode = null;
let gameRunning = false;
let gamePaused = false;
let pauseStarted = 0;
let pausedDuration = 0;
let webglOnly = false;
let gameScore = 0;
let secondsLeft = 20;

function cardTemplate(game) {
  const saved = favorites.has(game.name);
  return `<article class="game-card" data-category="${game.category}" data-name="${game.name}" data-theme="${game.theme}">
    <div class="game-cover"><div class="cover-art"><span class="cover-label">${game.label}</span><div class="cover-shape"></div></div><button class="favorite ${saved ? 'saved' : ''}" aria-label="${saved ? '取消收藏' : '收藏'} ${game.name}" aria-pressed="${saved}">${saved ? '♥' : '♡'}</button></div>
    <div class="game-info"><div><h3>${game.name}</h3><p>${game.desc}</p>${bestScores[game.name] ? '<span class="best-inline">个人纪录 ' + bestScores[game.name] + '</span>' : ''}</div><span class="game-rating">${game.webgl ? '3D' : game.category === '多人' ? '双人' : '单机'}</span></div>
  </article>`;
}

function renderGames() {
  const keyword = searchInput.value.trim().toLowerCase();
  const matches = games.filter(game => {
    const categoryMatch = currentFilter === '全部' || game.category === currentFilter;
    const favoriteMatch = !favoritesOnly || favorites.has(game.name);
    return categoryMatch && favoriteMatch && (!webglOnly || game.webgl) && (!keyword || `${game.name}${game.desc}`.toLowerCase().includes(keyword));
  });
  const sortButton = document.querySelector('#sortButton');
  const sorted = sortButton.dataset.sort === 'newest' ? [...matches].reverse() : matches;
  const visible = showAll ? sorted : sorted.slice(0, 10);
  grid.innerHTML = visible.map(cardTemplate).join('');
  emptyState.hidden = matches.length !== 0;
  emptyState.querySelector('p').textContent = favoritesOnly ? '当前条件下没有收藏游戏，试试清空搜索或切换分类' : '没有找到这个游戏，试试别的关键词吧';
  document.querySelector('#loadMore').style.display = matches.length > 10 ? 'block' : 'none';
  bindFavoriteButtons();
}

function bindFavoriteButtons() {
  document.querySelectorAll('.favorite').forEach(button => {
    button.addEventListener('click', event => {
      event.stopPropagation();
      button.classList.toggle('saved');
      button.textContent = button.classList.contains('saved') ? '♥' : '♡';
      const wasSaved = button.classList.contains('saved');
      const name = button.getAttribute('aria-label').replace(/^(收藏|取消收藏) /, '');
      button.setAttribute('aria-label', `${wasSaved ? '取消收藏' : '收藏'} ${name}`);
      button.setAttribute('aria-pressed', String(wasSaved));
      if (wasSaved) favorites.add(name); else favorites.delete(name);
      writeStorage(storageKeys.favorites, [...favorites]);
      updateFavoriteUI();
      if (favoritesOnly && !wasSaved) renderGames();
      showToast(button.classList.contains('saved') ? `已收藏「${name}」` : `已取消收藏「${name}」`);
    });
  });
}

function updateFavoriteUI() {
  const count = favorites.size;
  document.querySelector('#favoriteCount').textContent = count;
  document.querySelector('#avatarBadge').textContent = count;
  const filterButton = document.querySelector('#favoritesFilter');
  filterButton.classList.toggle('active', favoritesOnly);
  filterButton.setAttribute('aria-pressed', String(favoritesOnly));
  const modalFavorite = document.querySelector('#modalFavorite');
  if (modalFavorite) { const saved = favorites.has(activeGameName); modalFavorite.textContent = saved ? '♥ 已收藏' : '♡ 收藏游戏'; modalFavorite.setAttribute('aria-pressed', String(saved)); }
}

function renderRecentGames() {
  const container = document.querySelector('#recentGames');
  if (!recentGames.length) {
    container.innerHTML = '<span class="recent-empty">还没有记录，先去玩一局吧</span>';
    return;
  }
  container.innerHTML = recentGames.slice(0, 5).map(item => `<button class="recent-pill" data-recent-game="${escapeMarkup(item.name)}"><span>${escapeMarkup(typeof item.icon === 'string' ? item.icon : '✦')}</span><strong>${escapeMarkup(item.name)}</strong><small>再玩一次</small></button>`).join('');
}
function escapeMarkup(value) { return String(value).replace(/[&<>"']/g, symbol => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[symbol])); }

function recordRecent(name) {
  const source = games.find(game => game.name === name) || newGames.find(game => game.name === name);
  const icon = source?.icon || ({ '霓虹滑板': '🛹' }[name] || '✦');
  recentGames = [{ name, icon }, ...recentGames.filter(item => item.name !== name)].slice(0, 5);
  writeStorage(storageKeys.recent, recentGames);
  renderRecentGames();
}

function updateDailyChallenge(name) {
  const now = new Date();
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  if (dailyState.date !== today) dailyState = { date: today, games: [] };
  if (name && !dailyState.games.includes(name)) dailyState.games.push(name);
  writeStorage(storageKeys.daily, dailyState);
  const count = Math.min(dailyState.games.length, 3);
  document.querySelector('#challengeProgress').textContent = `${count} / 3`;
  document.querySelector('#challengeText').textContent = count >= 3 ? '挑战完成！今天的游玩徽章已点亮。' : `再玩 ${3 - count} 款游戏，完成今天的挑战。`;
}

const playfield = document.querySelector('#playfield');
const miniHint = document.querySelector('#miniGameHint');
const scoreElement = document.querySelector('#gameScore');
const timeElement = document.querySelector('#gameTime');

const intro = (emoji, title, description) => `<div class="mode-intro"><span class="mode-intro-icon">${emoji}</span><strong>${title}</strong><small>${description}</small></div>`;
const random = (max) => Math.floor(Math.random() * max);
const shuffle = (items) => { const result = [...items]; for (let i = result.length - 1; i > 0; i--) { const j = random(i + 1); [result[i], result[j]] = [result[j], result[i]]; } return result; };

const modeLibrary = {
  memory: {
    hint: '记住位置，翻开两张相同的糖果',
    seconds: 30,
    template: () => `<div class="mode-board candy-board">${intro('🍬', '糖果连连看', '翻开相同的糖果，完成 4 组配对')}<div class="candy-grid">${shuffle(['🍓','🍓','🍋','🍋','🍩','🍩','🍭','🍭']).map((item, index) => `<button class="candy-tile" data-candy="${item}" data-index="${index}">?</button>`).join('')}</div></div>`,
    start() {
      const tiles = [...playfield.querySelectorAll('.candy-tile')];
      let open = [];
      let lock = false;
      playfield.onclick = (event) => {
        const tile = event.target.closest('.candy-tile');
        if (!gameRunning || !tile || lock || tile.classList.contains('revealed')) return;
        tile.classList.add('revealed'); tile.textContent = tile.dataset.candy; open.push(tile);
        if (open.length < 2) return;
        lock = true;
        if (open[0].dataset.candy === open[1].dataset.candy) {
          gameScore += 10; updateStats(); open = []; lock = false;
          if (tiles.every(item => item.classList.contains('revealed'))) finishGame('全部配对成功！');
        } else {
          gameDelay(() => { open.forEach(item => { item.classList.remove('revealed'); item.textContent = '?'; }); open = []; lock = false; }, 550);
        }
      };
      startClock(this.seconds, '时间到，看看能配对几组！');
    }
  },
  defense: {
    hint: '点击陨石，保护中间的星球',
    seconds: 25,
    template: () => `<div class="mode-board defense-board">${intro('🪐', '星际防线', '陨石会从四面八方袭来，快点击它们')}<div class="defense-planet">◉</div></div>`,
    start() {
      const board = playfield.querySelector('.defense-board');
      playfield.onclick = (event) => {
        const meteor = event.target.closest('.meteor');
        if (!gameRunning || !meteor) return;
        gameScore += 5; updateStats(); meteor.remove();
      };
      const spawn = () => {
        if (!gameRunning) return;
        const meteor = document.createElement('button'); meteor.className = 'meteor'; meteor.textContent = '✦';
        meteor.style.left = `${8 + random(84)}%`; meteor.style.top = `${8 + random(76)}%`; board.appendChild(meteor);
        gameDelay(() => meteor.remove(), 1300);
      };
      spawn(); addLoop(spawn, 580); startClock(this.seconds, '星球守住了！');
    }
  },
  runner: {
    hint: '点击跳跃或按空格，越过路障',
    seconds: 25,
    template: () => `<div class="mode-board runner-board">${intro('⚔', '像素勇者', '躲开路障，连续跑得越远分数越高')}<div class="runner-track"><span class="runner-player">●</span><span class="runner-obstacle">▰</span></div><button class="jump-control">跳跃 · SPACE</button></div>`,
    start() {
      const player = playfield.querySelector('.runner-player');
      const obstacle = playfield.querySelector('.runner-obstacle');
      const jump = () => {
        if (!gameRunning || player.classList.contains('jumping')) return;
        player.classList.add('jumping');
        gameDelay(() => player.classList.remove('jumping'), 600);
      };
      playfield.onclick = (event) => { if (event.target.closest('.jump-control')) jump(); };
      modeKeydown = (event) => { if (event.code === 'Space') { event.preventDefault(); jump(); } };
      document.addEventListener('keydown', modeKeydown);
      const run = () => {
        if (!gameRunning) return;
        obstacle.classList.remove('coming'); void obstacle.offsetWidth; obstacle.classList.add('coming');
        gameDelay(() => {
          if (!gameRunning) return;
          if (player.classList.contains('jumping')) { gameScore += 5; updateStats(); } else finishGame('撞到路障了！');
        }, 560);
      };
      run(); addLoop(run, 1200); startClock(this.seconds, '跑完全程！');
    }
  },
  forest: {
    hint: '点击飘落的树叶，守护森林',
    seconds: 25,
    template: () => `<div class="mode-board forest-board">${intro('🌿', '森林守护者', '接住尽可能多的树叶，让森林保持生机')}<div class="forest-ground">✿</div></div>`,
    start() {
      const board = playfield.querySelector('.forest-board');
      playfield.onclick = (event) => { const leaf = event.target.closest('.falling-leaf'); if (!gameRunning || !leaf) return; gameScore += 3; updateStats(); leaf.remove(); };
      const spawn = () => { if (!gameRunning) return; const leaf = document.createElement('button'); leaf.className = 'falling-leaf'; leaf.textContent = ['🍃','🍂','🌿'][random(3)]; leaf.style.left = `${8 + random(84)}%`; leaf.style.top = `${5 + random(72)}%`; board.appendChild(leaf); gameDelay(() => leaf.remove(), 1200); };
      spawn(); addLoop(spawn, 650); startClock(this.seconds, '森林今天很茂盛！');
    }
  },
  cafe: {
    hint: '按客人的订单，点击正确食材',
    seconds: 30,
    template: () => `<div class="mode-board cafe-board">${intro('☕', '甜心咖啡屋', '看清订单，快速为客人准备饮品')}<div class="order-ticket">客人要一杯 <strong id="orderNeed">☕</strong></div><div class="ingredient-grid">${[['☕','咖啡'],['🍵','茶'],['🍰','蛋糕'],['🧋','奶茶']].map(([icon, item]) => `<button data-ingredient="${item}">${icon}<small>${item}</small></button>`).join('')}</div></div>`,
    start() {
      const orders = [['☕','咖啡'],['🍵','茶'],['🍰','蛋糕'],['🧋','奶茶']]; const need = document.querySelector('#orderNeed'); let wanted = orders[random(orders.length)]; need.textContent = wanted[0];
      playfield.onclick = (event) => { const button = event.target.closest('[data-ingredient]'); if (!gameRunning || !button) return; if (button.dataset.ingredient === wanted[1]) { gameScore += 10; wanted = orders[random(orders.length)]; need.textContent = wanted[0]; } else { button.classList.add('wrong'); gameDelay(() => button.classList.remove('wrong'), 300); } updateStats(); };
      startClock(this.seconds, '打烊啦，看看服务了几位客人！');
    }
  },
  bubbles: {
    hint: '点击泡泡，让它们在星球上爆开',
    seconds: 25,
    template: () => `<div class="mode-board bubbles-board">${intro('🫧', '泡泡星球', '泡泡越大分数越高，快把它们全部戳破')}<div class="bubble-sky"></div></div>`,
    start() {
      const sky = playfield.querySelector('.bubble-sky');
      playfield.onclick = (event) => { const bubble = event.target.closest('.game-bubble'); if (!gameRunning || !bubble) return; gameScore += Number(bubble.dataset.points); updateStats(); bubble.remove(); };
      const spawn = () => { if (!gameRunning) return; const bubble = document.createElement('button'); bubble.className = 'game-bubble'; bubble.dataset.points = String(5 + random(11)); bubble.textContent = bubble.dataset.points; const size = 34 + random(36); bubble.style.width = `${size}px`; bubble.style.height = `${size}px`; bubble.style.left = `${5 + random(88)}%`; bubble.style.top = `${8 + random(78)}%`; sky.appendChild(bubble); gameDelay(() => bubble.remove(), 1600); };
      spawn(); addLoop(spawn, 530); startClock(this.seconds, '泡泡派对结束！');
    }
  },
  farm: {
    hint: '点击干涸的作物浇水，收获整片农田',
    seconds: 30,
    template: () => `<div class="mode-board farm-board">${intro('🌱', '小小农场主', '把 6 株作物浇水，完成一轮丰收')}<div class="crop-grid">${['🌱','🌿','🌻','🍅','🥕','🌾'].map((item, index) => `<button class="crop" data-crop="${index}">${item}<small>浇水</small></button>`).join('')}</div></div>`,
    start() {
      const crops = [...playfield.querySelectorAll('.crop')]; let watered = 0;
      playfield.onclick = (event) => { const crop = event.target.closest('.crop'); if (!gameRunning || !crop || crop.classList.contains('watered')) return; crop.classList.add('watered'); crop.querySelector('small').textContent = '已浇水'; watered += 1; gameScore += 4; updateStats(); if (watered === crops.length) { gameScore += 10; updateStats(); gameDelay(() => { crops.forEach(item => { item.classList.remove('watered'); item.querySelector('small').textContent = '浇水'; }); watered = 0; }, 500); } };
      startClock(this.seconds, '收成不错，农场主！');
    }
  },
  racing: {
    hint: '切换车道，躲开迎面而来的车辆',
    seconds: 25,
    template: () => `<div class="mode-board racing-board">${intro('🏁', '极速飞车', '按左右键或按钮切换车道，安全冲线')}<div class="road"><span class="player-car">🚗</span></div><div class="racing-controls"><button data-lane="0">←</button><button data-lane="1">●</button><button data-lane="2">→</button></div></div>`,
    start() {
      const road = playfield.querySelector('.road'); const car = playfield.querySelector('.player-car'); let lane = 1; const setLane = (value) => { lane = Math.max(0, Math.min(2, value)); car.style.left = `${16 + lane * 34}%`; };
      playfield.onclick = (event) => { const button = event.target.closest('[data-lane]'); if (button) setLane(Number(button.dataset.lane)); };
      modeKeydown = (event) => { if (event.key === 'ArrowLeft') setLane(lane - 1); if (event.key === 'ArrowRight') setLane(lane + 1); }; document.addEventListener('keydown', modeKeydown); setLane(lane);
      const spawn = () => { if (!gameRunning) return; const traffic = document.createElement('span'); traffic.className = 'traffic-car'; const trafficLane = random(3); traffic.dataset.lane = trafficLane; traffic.style.left = `${16 + trafficLane * 34}%`; road.appendChild(traffic); gameDelay(() => { if (!gameRunning) return; if (trafficLane === lane) finishGame('撞车了！'); else { gameScore += 6; updateStats(); } traffic.remove(); }, 760); gameDelay(() => traffic.remove(), 1100); };
      spawn(); addLoop(spawn, 1050); startClock(this.seconds, '冲过终点线！');
    }
  },
  puzzle: {
    hint: '找出颜色不同的方块',
    seconds: 30,
    template: () => `<div class="mode-board puzzle-board">${intro('◈', '魔法拼图屋', '每一轮只有一个方块颜色不同')}<div class="odd-grid"></div></div>`,
    start() {
      const gridEl = playfield.querySelector('.odd-grid'); const paint = () => { const odd = random(9); gridEl.innerHTML = Array.from({ length: 9 }, (_, index) => `<button class="odd-tile ${index === odd ? 'odd' : ''}" data-odd="${index === odd}"></button>`).join(''); };
      playfield.onclick = (event) => { const tile = event.target.closest('.odd-tile'); if (!gameRunning || !tile) return; if (tile.dataset.odd === 'true') { gameScore += 8; updateStats(); paint(); } else { tile.classList.add('wrong'); gameDelay(() => tile.classList.remove('wrong'), 300); } };
      paint(); startClock(this.seconds, '魔法时间结束！');
    }
  },
  basketball: {
    hint: '点击移动中的篮筐，投进更多球',
    seconds: 25,
    template: () => `<div class="mode-board basketball-board">${intro('🏀', '街头投篮王', '篮筐会移动，瞄准它并投出你的篮球')}<button class="moving-hoop">◎</button><span class="basket-ball">🏀</span></div>`,
    start() {
      const hoop = playfield.querySelector('.moving-hoop'); const move = () => { if (!gameRunning) return; hoop.style.left = `${10 + random(74)}%`; hoop.style.top = `${15 + random(60)}%`; }; playfield.onclick = (event) => { if (!gameRunning || !event.target.closest('.moving-hoop')) return; gameScore += 10; updateStats(); move(); }; move(); addLoop(move, 700); startClock(this.seconds, '比赛结束！');
    }
  },
  cube3d: {
    hint: '左右移动轨道，收集立体能量块',
    seconds: 25,
    template: () => `<div class="mode-board cube3d-board">${intro('⬡', '立体方块冲刺', '切换轨道，接住迎面飞来的 3D 能量块')}<canvas class="three-d-canvas" id="cube3dCanvas"></canvas><div class="cube3d-controls"><button data-cube-lane="0">←</button><button data-cube-lane="1">●</button><button data-cube-lane="2">→</button></div></div>`,
    start() {
      const canvas = playfield.querySelector('#cube3dCanvas'); const ctx = canvas.getContext('2d'); const dpr = window.devicePixelRatio || 1; const width = canvas.clientWidth; const height = canvas.clientHeight; canvas.width = width * dpr; canvas.height = height * dpr; ctx.scale(dpr, dpr);
      let lane = 1; let objects = []; let frame = 0;
      const setLane = (value) => { lane = Math.max(0, Math.min(2, value)); };
      const drawCube = (x, y, size, hue) => { const half = size / 2; const depth = size * .28; ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.moveTo(0, -half); ctx.lineTo(half, -half + depth); ctx.lineTo(0, -half + depth * 2); ctx.lineTo(-half, -half + depth); ctx.closePath(); ctx.fillStyle = `hsl(${hue} 88% 72%)`; ctx.fill(); ctx.beginPath(); ctx.moveTo(-half, -half + depth); ctx.lineTo(0, -half + depth * 2); ctx.lineTo(0, half); ctx.lineTo(-half, half - depth); ctx.closePath(); ctx.fillStyle = `hsl(${hue} 58% 44%)`; ctx.fill(); ctx.beginPath(); ctx.moveTo(half, -half + depth); ctx.lineTo(0, -half + depth * 2); ctx.lineTo(0, half); ctx.lineTo(half, half - depth); ctx.closePath(); ctx.fillStyle = `hsl(${hue} 68% 55%)`; ctx.fill(); ctx.restore(); };
      const draw = () => { const horizon = height * .31; const gradient = ctx.createLinearGradient(0, 0, 0, height); gradient.addColorStop(0, '#1a2558'); gradient.addColorStop(.45, '#111b40'); gradient.addColorStop(1, '#090f27'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height); ctx.fillStyle = 'rgba(156,184,255,.18)'; ctx.fillRect(0, horizon, width, 1); ctx.beginPath(); ctx.moveTo(width * .5, horizon); ctx.lineTo(0, height); ctx.moveTo(width * .5, horizon); ctx.lineTo(width, height); ctx.strokeStyle = 'rgba(135,164,255,.26)'; ctx.lineWidth = 1; ctx.stroke(); for (let i = 1; i < 9; i += 1) { const p = i / 9; const y = horizon + (p * p) * (height - horizon); ctx.beginPath(); ctx.moveTo(width * (.5 - p * .58), y); ctx.lineTo(width * (.5 + p * .58), y); ctx.strokeStyle = 'rgba(135,164,255,.2)'; ctx.stroke(); } for (let laneLine = -1; laneLine <= 1; laneLine += 1) { ctx.beginPath(); ctx.moveTo(width * .5, horizon); ctx.lineTo(width * (.5 + laneLine * .58), height); ctx.strokeStyle = 'rgba(216,244,93,.24)'; ctx.stroke(); }
        objects.forEach((item) => { const depth = item.z; const scale = .25 + depth * 1.12; const x = width * (.5 + (item.lane - 1) * (.02 + depth * .20)); const y = horizon + depth * depth * (height - horizon - 35); drawCube(x, y, 18 + scale * 28, item.lane === 1 ? 48 : 190); }); const playerX = width * (.5 + (lane - 1) * .22); drawCube(playerX, height - 31, 47, 74); ctx.fillStyle = '#d8f45d'; ctx.font = '10px DM Sans'; ctx.textAlign = 'center'; ctx.fillText('3D RUN', width / 2, 18); };
      const spawn = () => { objects.push({ lane: random(3), z: 0 }); if (objects.length > 12) objects.shift(); };
      playfield.onclick = (event) => { const laneButton = event.target.closest('[data-cube-lane]'); if (laneButton) setLane(Number(laneButton.dataset.cubeLane)); };
      modeKeydown = (event) => { if (event.key === 'ArrowLeft') setLane(lane - 1); if (event.key === 'ArrowRight') setLane(lane + 1); }; document.addEventListener('keydown', modeKeydown);
      const tick = () => { if (!gameRunning) return; frame += 1; if (frame % 22 === 0) spawn(); objects.forEach(item => { item.z += .026; }); objects = objects.filter(item => { if (item.z >= 1) { if (item.lane === lane) { gameScore += 6; updateStats(); } return false; } return true; }); draw(); };
      spawn(); draw(); addLoop(tick, 33); startClock(this.seconds, '冲刺结束，看看收集了多少能量块！');
    }
  },
  stack3d: {
    hint: '点击落下方块，把高塔堆到云端',
    seconds: 30,
    template: () => `<div class="mode-board stack3d-board">${intro('▣', '堆叠高塔 3D', '看准位置点击落下，堆得越高分数越高')}<canvas class="three-d-canvas" id="stack3dCanvas"></canvas><button class="stack3d-drop" data-stack-drop>点击落下</button></div>`,
    start() {
      const canvas = playfield.querySelector('#stack3dCanvas'); const ctx = canvas.getContext('2d'); const dpr = window.devicePixelRatio || 1; const width = canvas.clientWidth; const height = canvas.clientHeight; canvas.width = width * dpr; canvas.height = height * dpr; ctx.scale(dpr, dpr);
      const layers = []; let x = 0; let direction = 1;
      const drawCube = (cx, cy, size, colors) => { const half = size / 2; const depth = size * .25; ctx.save(); ctx.translate(cx, cy); ctx.beginPath(); ctx.moveTo(0, -half); ctx.lineTo(half, -half + depth); ctx.lineTo(0, -half + depth * 2); ctx.lineTo(-half, -half + depth); ctx.closePath(); ctx.fillStyle = colors[0]; ctx.fill(); ctx.beginPath(); ctx.moveTo(-half, -half + depth); ctx.lineTo(0, -half + depth * 2); ctx.lineTo(0, half); ctx.lineTo(-half, half - depth); ctx.closePath(); ctx.fillStyle = colors[1]; ctx.fill(); ctx.beginPath(); ctx.moveTo(half, -half + depth); ctx.lineTo(0, -half + depth * 2); ctx.lineTo(0, half); ctx.lineTo(half, half - depth); ctx.closePath(); ctx.fillStyle = colors[2]; ctx.fill(); ctx.restore(); };
      const draw = () => { const gradient = ctx.createLinearGradient(0, 0, 0, height); gradient.addColorStop(0, '#442a5f'); gradient.addColorStop(1, '#15182f'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height); const floorY = height * .82; ctx.beginPath(); ctx.ellipse(width / 2, floorY + 8, width * .35, 24, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,186,111,.12)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,204,131,.3)'; ctx.stroke(); for (let i = 0; i < 7; i += 1) { ctx.beginPath(); ctx.moveTo(width / 2 - width * .35 + i * 30, floorY + 5); ctx.lineTo(width / 2 + (i - 3) * 27, floorY - 58); ctx.strokeStyle = 'rgba(255,205,132,.13)'; ctx.stroke(); } layers.forEach((layer, index) => drawCube(width / 2 + layer.x, floorY - index * 30, 78, ['#ffe294', '#b45b5d', '#dc7c61'])); drawCube(width / 2 + x, floorY - layers.length * 30, 78, ['#fff0a7', '#d56e67', '#f39862']); ctx.fillStyle = '#ffe29a'; ctx.font = '10px DM Sans'; ctx.textAlign = 'center'; ctx.fillText(`3D TOWER · ${layers.length} 层`, width / 2, 19); };
      const move = () => { if (!gameRunning) return; x += direction * 3; if (x > 110 || x < -110) direction *= -1; draw(); };
      const drop = () => { if (!gameRunning) return; const previousX = layers.length ? layers[layers.length - 1].x : 0; if (Math.abs(x - previousX) > 62) { finishGame('方块没有对齐！'); return; } layers.push({ x }); gameScore += 8; updateStats(); x = -90 + random(181); if (layers.length >= 8) finishGame('高塔登顶成功！'); };
      playfield.onclick = (event) => { if (event.target.closest('[data-stack-drop]') || event.target === canvas) drop(); }; addLoop(move, 45); draw(); startClock(this.seconds, '时间到，看看你的高塔有多高！');
    }
  },
  maze3d: {
    hint: '用方向键穿过立体迷宫，找到出口',
    seconds: 30,
    template: () => `<div class="mode-board maze3d-board">${intro('◇', '迷宫出口 3D', '移动发光方块，抵达右下角的出口')}<div class="maze3d-stage"><div class="maze3d-grid">${Array.from({ length: 25 }, (_, index) => `<button class="maze3d-cell" data-cell="${index}"></button>`).join('')}<span class="maze3d-player"></span><span class="maze3d-goal">✦</span></div></div><div class="maze3d-controls"><button data-maze-move="up">↑</button><div><button data-maze-move="left">←</button><button data-maze-move="down">↓</button><button data-maze-move="right">→</button></div></div></div>`,
    start() {
      const player = playfield.querySelector('.maze3d-player'); let row = 0; let col = 0;
      const renderPlayer = () => { player.style.left = `${10 + col * 20}%`; player.style.top = `${10 + row * 20}%`; };
      const move = (direction) => { if (!gameRunning) return; const next = { row, col }; if (direction === 'up') next.row -= 1; if (direction === 'down') next.row += 1; if (direction === 'left') next.col -= 1; if (direction === 'right') next.col += 1; if (next.row < 0 || next.row > 4 || next.col < 0 || next.col > 4) return; row = next.row; col = next.col; gameScore += 1; updateStats(); renderPlayer(); if (row === 4 && col === 4) { gameScore += 25; finishGame('找到出口，迷宫逃脱成功！'); } };
      playfield.onclick = (event) => { const control = event.target.closest('[data-maze-move]'); const cell = event.target.closest('[data-cell]'); if (control) move(control.dataset.mazeMove); if (cell) { const index = Number(cell.dataset.cell); const targetRow = Math.floor(index / 5); const targetCol = index % 5; if (Math.abs(targetRow - row) + Math.abs(targetCol - col) === 1) move(targetRow > row ? 'down' : targetRow < row ? 'up' : targetCol > col ? 'right' : 'left'); } };
      modeKeydown = (event) => { const keys = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }; if (keys[event.key]) { event.preventDefault(); move(keys[event.key]); } }; document.addEventListener('keydown', modeKeydown); renderPlayer(); startClock(this.seconds, '迷宫时间到，再试一次吧！');
    }
  },
  gravity3d: {
    hint: '旋转重力方向，让能量球滚到星屑旁',
    seconds: 30,
    template: () => `<div class="mode-board gravity3d-board">${intro('✦', '重力翻转实验室', '旋转整个房间的重力，让能量球撞上星屑')}<canvas class="three-d-canvas" id="gravity3dCanvas"></canvas><div class="gravity-controls"><button data-gravity="up">↑</button><div><button data-gravity="left">←</button><button data-gravity="down">↓</button><button data-gravity="right">→</button></div></div></div>`,
    start() {
      const canvas = playfield.querySelector('#gravity3dCanvas'); const ctx = canvas.getContext('2d'); const dpr = window.devicePixelRatio || 1; const width = canvas.clientWidth; const height = canvas.clientHeight; canvas.width = width * dpr; canvas.height = height * dpr; ctx.scale(dpr, dpr);
      const dirs = ['down','left','up','right']; let gravity = 0; let ball = { x: .25, y: .25 }; let velocity = { x: 0, y: 0 }; let stars = [{ x: .78, y: .32 }, { x: .26, y: .74 }, { x: .72, y: .76 }];
      const render = () => { ctx.fillStyle = '#111938'; ctx.fillRect(0, 0, width, height); const cx = width / 2; const cy = height / 2; ctx.save(); ctx.translate(cx, cy); ctx.strokeStyle = 'rgba(146,202,255,.32)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-width*.34,-height*.24); ctx.lineTo(width*.34,-height*.24); ctx.lineTo(width*.34,height*.24); ctx.lineTo(-width*.34,height*.24); ctx.closePath(); ctx.stroke(); ctx.strokeStyle = 'rgba(146,202,255,.16)'; for (let i=1;i<7;i+=1) { const x=-width*.34+i*width*.68/7; ctx.beginPath(); ctx.moveTo(x,-height*.24); ctx.lineTo(x,height*.24); ctx.stroke(); const y=-height*.24+i*height*.48/7; ctx.beginPath(); ctx.moveTo(-width*.34,y); ctx.lineTo(width*.34,y); ctx.stroke(); } ctx.restore(); stars.forEach(star => { ctx.beginPath(); ctx.arc(star.x*width,star.y*height,7,0,Math.PI*2); ctx.fillStyle='#d8f45d'; ctx.shadowColor='#d8f45d'; ctx.shadowBlur=18; ctx.fill(); ctx.shadowBlur=0; }); ctx.beginPath(); ctx.arc(ball.x*width,ball.y*height,14,0,Math.PI*2); ctx.fillStyle='#93e6ff'; ctx.shadowColor='#93e6ff'; ctx.shadowBlur=20; ctx.fill(); ctx.shadowBlur=0; ctx.fillStyle='#fff'; ctx.font='11px sans-serif'; ctx.textAlign='center'; ctx.fillText(`重力 → ${['↓','←','↑','→'][gravity]}`,width/2,20); };
      const rotateGravity = (direction) => { gravity = dirs.indexOf(direction); };
      playfield.onclick = (event) => { const button = event.target.closest('[data-gravity]'); if (button) rotateGravity(button.dataset.gravity); };
      modeKeydown = (event) => { const keys = { ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right' }; if (keys[event.key]) rotateGravity(keys[event.key]); }; document.addEventListener('keydown', modeKeydown);
      const tick = () => { if (!gameRunning) return; const vectors = [{x:0,y:1},{x:-1,y:0},{x:0,y:-1},{x:1,y:0}]; const g = vectors[gravity]; velocity.x = velocity.x*.94 + g.x*.0018; velocity.y = velocity.y*.94 + g.y*.0018; ball.x += velocity.x; ball.y += velocity.y; if (ball.x<.12 || ball.x>.88) { ball.x=Math.max(.12,Math.min(.88,ball.x)); velocity.x*=-.65; } if (ball.y<.16 || ball.y>.84) { ball.y=Math.max(.16,Math.min(.84,ball.y)); velocity.y*=-.65; } stars = stars.filter(star => { if (Math.hypot((star.x-ball.x)*width,(star.y-ball.y)*height)<24) { gameScore+=10; updateStats(); return false; } return true; }); if (!stars.length) { stars=[{x:.22+Math.random()*.58,y:.2+Math.random()*.62},{x:.22+Math.random()*.58,y:.2+Math.random()*.62},{x:.22+Math.random()*.58,y:.2+Math.random()*.62}]; } render(); };
      render(); addLoop(tick,30); startClock(this.seconds,'实验结束，能量球成功收集！');
    }
  },
  drone3d: {
    hint: '左右调整航线，上下调整高度，穿过光环',
    seconds: 30,
    template: () => `<div class="mode-board drone3d-board">${intro('◇', '无人机穿环', '左右移动并调整高度，连续穿过立体光环')}<canvas class="three-d-canvas" id="drone3dCanvas"></canvas><div class="drone-controls"><button data-drone="up">↑</button><div><button data-drone="left">←</button><button data-drone="down">↓</button><button data-drone="right">→</button></div></div></div>`,
    start() {
      const canvas=playfield.querySelector('#drone3dCanvas'); const ctx=canvas.getContext('2d'); const dpr=window.devicePixelRatio||1; const width=canvas.clientWidth; const height=canvas.clientHeight; canvas.width=width*dpr; canvas.height=height*dpr; ctx.scale(dpr,dpr); let lane=1; let altitude=1; let rings=[]; let misses=0; let frame=0;
      const render=()=>{ const horizon=height*.25; const gradient=ctx.createLinearGradient(0,0,0,height);gradient.addColorStop(0,'#152a50');gradient.addColorStop(1,'#10172d');ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);ctx.strokeStyle='rgba(133,224,237,.2)';for(let i=-3;i<=3;i++){ctx.beginPath();ctx.moveTo(width*.5,horizon);ctx.lineTo(width*(.5+i*.2),height);ctx.stroke();}rings.forEach(r=>{const scale=.18+r.z*.95;const x=width*(.5+(r.lane-1)*(.02+r.z*.20));const y=height*(.36+(1-r.altitude)*.09+r.z*.42);ctx.beginPath();ctx.ellipse(x,y,22+scale*40,14+scale*30,.1,0,Math.PI*2);ctx.strokeStyle=r.color;ctx.lineWidth=4+scale*3;ctx.shadowColor=r.color;ctx.shadowBlur=15;ctx.stroke();ctx.shadowBlur=0;});const px=width*(.5+(lane-1)*.22);const py=height*(.78+(1-altitude)*.09);ctx.fillStyle='#d8f45d';ctx.shadowColor='#d8f45d';ctx.shadowBlur=15;ctx.beginPath();ctx.moveTo(px,py-15);ctx.lineTo(px+18,py);ctx.lineTo(px,py+8);ctx.lineTo(px-18,py);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#fff';ctx.font='10px sans-serif';ctx.textAlign='center';ctx.fillText(`高度 ${altitude+1}`,width/2,18);};
      const move=(direction)=>{if(direction==='left')lane=Math.max(0,lane-1);if(direction==='right')lane=Math.min(2,lane+1);if(direction==='up')altitude=Math.min(2,altitude+1);if(direction==='down')altitude=Math.max(0,altitude-1);};
      playfield.onclick=(event)=>{const button=event.target.closest('[data-drone]');if(button)move(button.dataset.drone);}; modeKeydown=(event)=>{const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};if(keys[event.key])move(keys[event.key]);};document.addEventListener('keydown',modeKeydown);
      const spawn=()=>rings.push({lane:random(3),altitude:random(3),z:0,color:['#ff8ea1','#73e4e0','#d8f45d'][random(3)]}); const tick=()=>{if(!gameRunning)return;frame++;if(frame%36===0)spawn();rings.forEach(r=>r.z+=.018);rings=rings.filter(r=>{if(r.z>=1){if(r.lane===lane&&r.altitude===altitude){gameScore+=12;updateStats();}else{misses++;if(misses>=3)finishGame('三次错过光环，飞行结束！');}return false;}return true;});render();};spawn();render();addLoop(tick,33);startClock(this.seconds,'飞行结束，落地成功！');
    }
  },
  rhythm3d: {
    hint: '按下节拍键，让霓虹光柱随节奏升高',
    seconds: 30,
    template: () => `<div class="mode-board rhythm3d-board">${intro('♫', '霓虹节奏塔', '听节拍，在光圈收缩到中心时敲击')}<canvas class="three-d-canvas" id="rhythm3dCanvas"></canvas><button class="rhythm-hit" data-rhythm-hit>敲击 · SPACE</button></div>`,
    start() {
      const canvas=playfield.querySelector('#rhythm3dCanvas');const ctx=canvas.getContext('2d');const dpr=window.devicePixelRatio||1;const width=canvas.clientWidth;const height=canvas.clientHeight;canvas.width=width*dpr;canvas.height=height*dpr;ctx.scale(dpr,dpr);let lastBeat=gameNow();let combo=0;let towers=[0,0,0];let hitTimes=[];
      const draw=()=>{ctx.fillStyle='#100f2c';ctx.fillRect(0,0,width,height);const horizon=height*.35;for(let i=0;i<3;i++){const x=width*(.25+i*.25);const level=towers[i];const h=28+level*9;ctx.fillStyle=['#7a5cff','#45d9df','#ff5da8'][i];ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=14;ctx.fillRect(x-18,horizon+75-h,36,h);ctx.shadowBlur=0;ctx.strokeStyle='rgba(255,255,255,.45)';ctx.strokeRect(x-18,horizon+75-h,36,h);for(let j=0;j<4;j++){ctx.beginPath();ctx.moveTo(x-18,horizon+75-h+j*10);ctx.lineTo(x+18,horizon+75-h+j*10);ctx.strokeStyle='rgba(255,255,255,.17)';ctx.stroke();}}const phase=((gameNow()-lastBeat)%720)/720;const pulse=22+phase*42;ctx.beginPath();ctx.ellipse(width/2,height*.79,pulse,pulse*.38,0,0,Math.PI*2);ctx.strokeStyle=phase>.8?'#d8f45d':'#6d7dff';ctx.lineWidth=3;ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=15;ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle='#fff';ctx.font='11px sans-serif';ctx.textAlign='center';ctx.fillText(`COMBO ×${combo}`,width/2,20);};
      const hit=()=>{if(!gameRunning)return;const delta=(gameNow()-lastBeat)%720;const accurate=Math.min(delta,720-delta)<145;if(accurate){combo++;const lane=combo%3;towers[lane]=Math.min(9,towers[lane]+1);gameScore+=10+Math.min(combo,10);updateStats();lastBeat=gameNow();}else{combo=0;lastBeat=gameNow();}draw();};
      playfield.onclick=(event)=>{if(event.target.closest('[data-rhythm-hit]'))hit();};modeKeydown=(event)=>{if(event.code==='Space'){event.preventDefault();hit();}};document.addEventListener('keydown',modeKeydown);addLoop(draw,33);startClock(this.seconds,'演奏结束，看看你的连击成绩！');
    }
  },
  portal3d: {
    hint: '读取目标颜色，选择正确的立体传送门',
    seconds: 30,
    template: () => `<div class="mode-board portal3d-board">${intro('◉', '彩色传送门', '观察目标光色，选择正确的空间传送门')}<canvas class="three-d-canvas" id="portal3dCanvas"></canvas><div class="portal-target" id="portalTarget">目标：<b></b></div><div class="portal-choices" id="portalChoices"></div></div>`,
    start() {
      const canvas=playfield.querySelector('#portal3dCanvas');const ctx=canvas.getContext('2d');const dpr=window.devicePixelRatio||1;const width=canvas.clientWidth;const height=canvas.clientHeight;canvas.width=width*dpr;canvas.height=height*dpr;ctx.scale(dpr,dpr);const colors=[{name:'珊瑚红',hex:'#ff718a'},{name:'电光蓝',hex:'#61d9f2'},{name:'柠檬黄',hex:'#e4f45d'},{name:'紫罗兰',hex:'#b784ff'}];let target=colors[random(colors.length)];let round=0;let depth=0;let options=[];
      const draw=()=>{const gradient=ctx.createLinearGradient(0,0,0,height);gradient.addColorStop(0,'#192149');gradient.addColorStop(1,'#101225');ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);for(let i=0;i<5;i++){const p=(i+1)/6;const y=height*.2+p*p*height*.65;ctx.beginPath();ctx.moveTo(width*.5-p*width*.55,y);ctx.lineTo(width*.5+p*width*.55,y);ctx.strokeStyle='rgba(157,174,255,.19)';ctx.stroke();}options.forEach((color,index)=>{const p=.22+((index+depth)%3)*.25;const size=25+p*54;const x=width*(.23+index*.27);const y=height*(.34+p*.25);ctx.beginPath();ctx.ellipse(x,y,size*.55,size,0,0,Math.PI*2);ctx.strokeStyle=color.hex;ctx.lineWidth=5;ctx.shadowColor=color.hex;ctx.shadowBlur=18;ctx.stroke();ctx.shadowBlur=0;});ctx.fillStyle=target.hex;ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(`目标光谱 · 第 ${round+1} 关`,width/2,22);};
      const next=()=>{target=colors[random(colors.length)];options=[target,...shuffle(colors.filter(item=>item!==target)).slice(0,2)];options=shuffle(options);document.querySelector('#portalTarget b').textContent=target.name;document.querySelector('#portalTarget b').style.color=target.hex;document.querySelector('#portalChoices').innerHTML=options.map((color,index)=>`<button data-portal-choice="${index}" style="--portal-color:${color.hex}">${color.name}</button>`).join('');draw();};
      playfield.onclick=(event)=>{const button=event.target.closest('[data-portal-choice]');if(!gameRunning||!button)return;const chosen=options[Number(button.dataset.portalChoice)];if(chosen.name!==target.name){finishGame('颜色对不上，传送中断！');return;}round++;gameScore+=10+Math.min(round,10);updateStats();depth++;if(round>=12){finishGame('成功穿越 12 个空间！');return;}next();};next();addLoop(()=>{if(gameRunning){depth=(depth+.012)%3;draw();}},40);startClock(this.seconds,'空间稳定器已关闭！');
    }
  }
};

const gameModeMap = {
  '糖果连连看': 'memory', '星际防线': 'defense', '像素勇者': 'runner', '森林守护者': 'forest', '甜心咖啡屋': 'cafe',
  '泡泡星球': 'bubbles', '小小农场主': 'farm', '极速飞车': 'racing', '魔法拼图屋': 'puzzle', '街头投篮王': 'basketball',
  '霓虹滑板': 'runner', '喵喵大作战': 'bubbles', '深海潜行记': 'forest', '弹跳小方块': 'runner', '料理大挑战': 'cafe', '花园物语': 'farm', '神秘数字屋': 'puzzle',
  '立体方块冲刺': 'cube3d', '堆叠高塔3D': 'stack3d', '迷宫出口3D': 'maze3d',
  '重力翻转实验室': 'gravity3d', '无人机穿环': 'drone3d', '霓虹节奏塔': 'rhythm3d', '彩色传送门': 'portal3d'
};

function updateStats() { scoreElement.textContent = gameScore; timeElement.textContent = secondsLeft; }
function gameNow() { return (gamePaused ? pauseStarted : performance.now()) - pausedDuration; }
function addLoop(callback, delay) { const id = setInterval(() => { if (gameRunning && !gamePaused) callback(); }, delay); modeLoops.push(id); return id; }
function gameDelay(callback, delay) {
  const deadline = gameNow() + delay; let id;
  const run = () => {
    modeTimeouts = modeTimeouts.filter(item => item !== id);
    if (!gameRunning) return;
    const remaining = deadline - gameNow();
    if (gamePaused || remaining > 2) { id = window.setTimeout(run, gamePaused ? 100 : remaining); modeTimeouts.push(id); return; }
    callback();
  };
  id = window.setTimeout(run, delay); modeTimeouts.push(id); return id;
}
function clearGameRuntime() {
  clearInterval(gameTimer); modeLoops.forEach(clearInterval); modeLoops = [];
  modeTimeouts.forEach(clearTimeout); modeTimeouts = [];
  modeCleanups.forEach(cleanup => cleanup()); modeCleanups = [];
  if (modeKeydown) { document.removeEventListener('keydown', modeKeydown); modeKeydown = null; }
  gamePaused = false; pauseStarted = 0; pausedDuration = 0;
  playfield.querySelector('.mode-pause')?.remove();
  const pauseButton = document.querySelector('#gamePause');
  if (pauseButton) { pauseButton.textContent = 'Ⅱ 暂停'; pauseButton.setAttribute('aria-pressed', 'false'); }
}
function startClock(seconds, endMessage) {
  secondsLeft = seconds; updateStats(); const deadline = gameNow() + seconds * 1000;
  gameTimer = setInterval(() => { if (!gameRunning || gamePaused) return; secondsLeft = Math.max(0, Math.ceil((deadline - gameNow()) / 1000)); updateStats(); if (secondsLeft <= 0) finishGame(endMessage); }, 250);
}
function finishGame(message) {
  if (!gameRunning) return;
  gameRunning = false;
  clearGameRuntime();
  updateDailyChallenge(activeGameName);
  const oldBest = Number(bestScores[activeGameName] || 0);
  const newRecord = gameScore > oldBest;
  if (newRecord) { bestScores[activeGameName] = gameScore; writeStorage(storageKeys.scores, bestScores); }
  document.querySelector('#modalBestScore').textContent = `最高分 ${Math.max(oldBest, gameScore)}`;
  miniHint.textContent = newRecord && gameScore > 0 ? '新纪录！继续保持！' : message;
  playfield.insertAdjacentHTML('beforeend', `<div class="mode-result"><span>${message}</span><strong>${gameScore} 分</strong><small>${newRecord && gameScore > 0 ? '新纪录！已保存你的最高分' : '点击下方按钮再玩一局'}</small></div>`);
  renderGames();
  document.querySelector('#startGame').textContent = '再玩一次 ↻';
}
function openGame(name) {
  const modal = document.querySelector('#gameModal');
  const modeName = gameModeMap[name];
  if (!modeName || !modeLibrary[modeName]) { showToast('这款游戏正在准备中，请选择其他游戏'); return; }
  clearGameRuntime();
  activeMode = modeLibrary[modeName];
  activeGameName = name;
  document.querySelector('#shareLinkField')?.remove();
  updateFavoriteUI();
  document.querySelector('#modalGameTitle').textContent = name;
  document.querySelector('#modalBestScore').textContent = `最高分 ${bestScores[name] || 0}`;
  miniHint.textContent = activeMode.hint;
  playfield.innerHTML = activeMode.template();
  modal.hidden = false;
  document.body.classList.add('modal-open');
  recordRecent(name);
  resetGame();
}
function closeGame() { document.querySelector('#gameModal').hidden = true; document.body.classList.remove('modal-open'); gameRunning = false; clearGameRuntime(); playfield.onclick = null; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
function resetGame() { clearGameRuntime(); gameRunning = false; playfield.onclick = null; gameScore = 0; secondsLeft = activeMode.seconds; updateStats(); miniHint.textContent = activeMode.hint; document.querySelector('#startGame').textContent = '开始游戏 →'; }
function startGame() { resetGame(); playfield.innerHTML = activeMode.template(); playfield.querySelector('.mode-intro')?.remove(); gameRunning = true; document.querySelector('#startGame').textContent = '重新开始 ↻'; activeMode.start(); }

function showToast(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => toast.classList.remove('show'), 2100);
}

document.querySelectorAll('.genre-card').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.genre-card').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    currentFilter = button.dataset.filter;
    showAll = false;
    renderGames();
    document.querySelector('#games').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

searchInput.addEventListener('input', () => { showAll = false; renderGames(); });
document.querySelector('#loadMore').addEventListener('click', () => { showAll = true; renderGames(); showToast('更多精彩游戏已加载'); });
document.querySelector('#sortButton').addEventListener('click', event => {
  const button = event.currentTarget;
  const newest = button.dataset.sort !== 'newest';
  button.dataset.sort = newest ? 'newest' : 'popular';
  button.innerHTML = newest ? '最新 <span>⌄</span>' : '热门 <span>⌄</span>';
  renderGames();
  showToast(newest ? '已切换到最新上架' : '已切换到热门推荐');
});
document.querySelector('#favoritesFilter').addEventListener('click', () => {
  favoritesOnly = !favoritesOnly;
  updateFavoriteUI();
  renderGames();
  document.querySelector('#games').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
document.querySelector('#favoritesButton').addEventListener('click', () => {
  favoritesOnly = true;
  updateFavoriteUI();
  renderGames();
  document.querySelector('#games').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
document.querySelector('#randomGame').addEventListener('click', () => {
  const game = games[Math.floor(Math.random() * games.length)];
  openGame(game.name);
});
document.querySelector('#gameGrid').addEventListener('click', event => {
  if (event.target.closest('.favorite')) return;
  const card = event.target.closest('.game-card');
  if (card) openGame(card.dataset.name);
});
document.querySelectorAll('[data-game]').forEach(button => button.addEventListener('click', () => openGame(button.dataset.game)));
document.querySelector('#newList').addEventListener('click', event => {
  const item = event.target.closest('.new-item');
  if (item) { event.preventDefault(); openGame(item.querySelector('h3').textContent); }
});
document.querySelector('#startGame').addEventListener('click', startGame);
document.querySelector('#closeGame').addEventListener('click', closeGame);
document.querySelectorAll('[data-close-game]').forEach(element => element.addEventListener('click', closeGame));
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !document.querySelector('#gameModal').hidden) closeGame(); });
document.querySelector('#themeToggle').addEventListener('click', () => {
  document.body.classList.toggle('light');
  document.querySelector('.theme-icon').textContent = document.body.classList.contains('light') ? '☾' : '☼';
});
document.querySelector('#dailyPlay').addEventListener('click', () => {
  const played = new Set(dailyState.games || []);
  const choices = games.filter(game => !played.has(game.name));
  openGame((choices.length ? choices : games)[Math.floor(Math.random() * (choices.length ? choices : games).length)].name);
});
document.querySelector('#recentGames').addEventListener('click', event => {
  const item = event.target.closest('[data-recent-game]');
  if (item) openGame(item.dataset.recentGame);
});
document.querySelector('#clearRecent').addEventListener('click', () => {
  recentGames = [];
  writeStorage(storageKeys.recent, recentGames);
  renderRecentGames();
  showToast('最近记录已清空');
});

document.querySelector('#newList').innerHTML = newGames.map((game, index) => `<a class="new-item" href="#games"><span class="new-thumb ${game.color}">${game.icon}</span><span class="new-copy"><h3>${game.name}</h3><p>${game.desc}</p></span>${index < 3 ? '<span class="new-badge">NEW</span>' : ''}</a>`).join('');
renderRecentGames();
updateFavoriteUI();
updateDailyChallenge();
renderGames();
