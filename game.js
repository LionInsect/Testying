const screens = {
  menu: document.getElementById('menu'),
  character: document.getElementById('character-select'),
  cutscene: document.getElementById('cutscene'),
  hud: document.getElementById('hud'),
};

const menuButtons = document.querySelectorAll('#menu button');
const characters = document.querySelectorAll('.character');
const cutsceneText = document.getElementById('cutscene-text');
const skipCutscene = document.getElementById('skip-cutscene');
const heroName = document.getElementById('hero-name');
const scoreLabel = document.getElementById('score');
const waveLabel = document.getElementById('wave');
const healthLabel = document.getElementById('health');
const toast = document.getElementById('toast');

const settingsModal = document.getElementById('settings-modal');
const voiceToggle = document.getElementById('voice-toggle');
const musicVolume = document.getElementById('music-volume');

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const game = {
  hero: null,
  running: false,
  score: 0,
  wave: 1,
  health: 100,
  enemies: [],
  musicCtx: null,
  musicGain: null,
  fireTimer: 0,
};

function showScreen(name) {
  Object.values(screens).forEach((screen) => screen.classList.remove('active'));
  screens[name].classList.add('active');
}

function speak(line) {
  if (!voiceToggle.checked || !('speechSynthesis' in window)) return;
  const utter = new SpeechSynthesisUtterance(line);
  utter.rate = 1;
  utter.pitch = 0.9;
  speechSynthesis.cancel();
  speechSynthesis.speak(utter);
}

function notify(line) {
  toast.textContent = line;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 1200);
}

function startMusic() {
  if (game.musicCtx) return;
  game.musicCtx = new AudioContext();
  game.musicGain = game.musicCtx.createGain();
  game.musicGain.gain.value = Number(musicVolume.value);
  game.musicGain.connect(game.musicCtx.destination);

  const notes = [110, 147, 165, 220];
  let i = 0;
  setInterval(() => {
    if (!game.musicCtx) return;
    const osc = game.musicCtx.createOscillator();
    const gain = game.musicCtx.createGain();
    osc.type = i % 2 ? 'square' : 'sawtooth';
    osc.frequency.value = notes[i % notes.length];
    gain.gain.value = 0.0001;
    gain.gain.exponentialRampToValueAtTime(0.06, game.musicCtx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, game.musicCtx.currentTime + 0.38);
    osc.connect(gain);
    gain.connect(game.musicGain);
    osc.start();
    osc.stop(game.musicCtx.currentTime + 0.4);
    i += 1;
  }, 380);
}

musicVolume.addEventListener('input', () => {
  if (game.musicGain) game.musicGain.gain.value = Number(musicVolume.value);
});

document.getElementById('close-settings').addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});

menuButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const action = button.dataset.action;
    if (action === 'campaign') {
      startMusic();
      showScreen('character');
    }
    if (action === 'settings') settingsModal.classList.remove('hidden');
    if (action === 'exit') {
      notify('The heroes refuse to quit. Choose Campaign!');
    }
  });
});

characters.forEach((button) => {
  button.addEventListener('click', () => {
    game.hero = button.dataset.char;
    heroName.textContent = `Hero: ${game.hero}`;
    playCutscene();
  });
});

const cutsceneLines = [
  () => `${game.hero}: "The sky burns. The potato legion rises."`,
  () => `Command: "Michasus, Anus, Martus — only one can lead the strike."`,
  () => `${game.hero}: "Then I lead. No red potato survives this night."`,
  () => 'Narrator: "Campaign begins now!"',
];

let cutsceneTimer;
function playCutscene() {
  showScreen('cutscene');
  let index = 0;

  const next = () => {
    const line = cutsceneLines[index]();
    cutsceneText.textContent = line;
    speak(line);
    index += 1;
    if (index >= cutsceneLines.length) {
      clearInterval(cutsceneTimer);
      setTimeout(startGame, 900);
    }
  };

  next();
  cutsceneTimer = setInterval(next, 2600);
}

skipCutscene.addEventListener('click', () => {
  clearInterval(cutsceneTimer);
  startGame();
});

function spawnWave() {
  const count = 6 + game.wave * 2;
  game.enemies = Array.from({ length: count }, () => ({
    x: (Math.random() * 2 - 1) * 1.1,
    z: Math.random() * 0.8 + 0.8,
    speed: 0.0018 + Math.random() * 0.0012 + game.wave * 0.0002,
    bob: Math.random() * Math.PI * 2,
  }));
}

function startGame() {
  showScreen('hud');
  game.running = true;
  game.score = 0;
  game.wave = 1;
  game.health = 100;
  spawnWave();
  requestAnimationFrame(loop);
}

function drawEnemy(enemy) {
  const centerX = canvas.width * 0.5 + enemy.x * (canvas.width * 0.36) / enemy.z;
  const centerY = canvas.height * 0.52 + Math.sin(enemy.bob + game.fireTimer * 0.03) * 8;
  const size = 160 / enemy.z;

  ctx.fillStyle = '#9a0404';
  ctx.beginPath();
  ctx.ellipse(centerX, centerY, size * 0.52, size * 0.63, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#310000';
  ctx.beginPath();
  ctx.ellipse(centerX - size * 0.18, centerY - size * 0.12, size * 0.07, size * 0.08, 0, 0, Math.PI * 2);
  ctx.ellipse(centerX + size * 0.18, centerY - size * 0.12, size * 0.07, size * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#220000';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(centerX, centerY + size * 0.08, size * 0.15, 0.1, Math.PI - 0.1);
  ctx.stroke();
}

function drawWorld() {
  ctx.fillStyle = '#2e4b61';
  ctx.fillRect(0, 0, canvas.width, canvas.height * 0.56);
  ctx.fillStyle = '#2d1f1a';
  ctx.fillRect(0, canvas.height * 0.56, canvas.width, canvas.height * 0.44);

  game.fireTimer += 1;
  for (let i = 0; i < 7; i += 1) {
    const x = ((i * 150 + game.fireTimer * 3) % (canvas.width + 120)) - 60;
    const h = 35 + Math.sin(i + game.fireTimer * 0.08) * 16;
    const y = canvas.height * 0.56 - h;
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, '#ffd24b');
    grad.addColorStop(1, '#ff4e1f');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.quadraticCurveTo(x + 20, y - 8, x + 40, y + h);
    ctx.quadraticCurveTo(x + 18, y + h - 12, x, y + h);
    ctx.fill();
  }

  [...game.enemies]
    .sort((a, b) => b.z - a.z)
    .forEach((enemy) => drawEnemy(enemy));
}

function update() {
  game.enemies.forEach((enemy) => {
    enemy.z -= enemy.speed;
    enemy.x += (Math.random() - 0.5) * 0.01;
  });

  const reached = game.enemies.filter((enemy) => enemy.z <= 0.28).length;
  if (reached > 0) {
    game.health -= reached * 6;
    game.enemies = game.enemies.filter((enemy) => enemy.z > 0.28);
  }

  if (game.enemies.length === 0) {
    game.wave += 1;
    notify(`Wave ${game.wave} incoming!`);
    spawnWave();
  }

  if (game.health <= 0) {
    game.running = false;
    showScreen('menu');
    notify('Campaign failed. Try again!');
  }
}

function loop() {
  if (!game.running) return;
  update();
  drawWorld();
  scoreLabel.textContent = `Score: ${game.score}`;
  waveLabel.textContent = `Wave: ${game.wave}`;
  healthLabel.textContent = `Health: ${Math.max(0, game.health)}`;
  requestAnimationFrame(loop);
}

function shoot() {
  if (!game.running) return;
  const hit = game.enemies.find((enemy) => Math.abs(enemy.x) < 0.16 && enemy.z < 1.15);
  if (!hit) {
    notify('Miss!');
    return;
  }

  game.enemies = game.enemies.filter((enemy) => enemy !== hit);
  game.score += 10;
  notify('Red potato eliminated!');
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') shoot();
});
canvas.addEventListener('click', shoot);
