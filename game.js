(() => {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const canvasWrap = document.getElementById('canvasWrap');
  const ui = {
    score: document.getElementById('score'),
    highScore: document.getElementById('highScore'),
    level: document.getElementById('level'),
    lives: document.getElementById('lives'),
    powerStatus: document.getElementById('powerStatus'),
    overlay: document.getElementById('overlay'),
    overlayEyebrow: document.getElementById('overlayEyebrow'),
    overlayTitle: document.getElementById('overlayTitle'),
    overlayText: document.getElementById('overlayText'),
    actionButton: document.getElementById('actionButton'),
    soundButton: document.getElementById('soundButton'),
    soundLabel: document.getElementById('soundLabel'),
    statusToast: document.getElementById('statusToast'),
  };

  const audio = new window.NeonAudio();
  const W = 960;
  const H = 640;
  const COLS = 12;
  const BRICK_W = 68;
  const BRICK_H = 26;
  const BRICK_GAP_X = 6;
  const BRICK_GAP_Y = 8;
  const BRICK_X = 39;
  const BRICK_Y = 100;
  const BASE_PADDLE_WIDTH = 120;
  const MODE = Object.freeze({
    READY: 'ready',
    PLAYING: 'playing',
    PAUSED: 'paused',
    LEVEL_CLEAR: 'levelClear',
    GAME_OVER: 'gameOver',
    VICTORY: 'victory',
  });

  const LEVELS = [
    {
      name: 'FIRST LIGHT',
      rows: [
        '...111111...',
        '..22222222..',
        '.3333333333.',
        '..44444444..',
        '...111111...',
      ],
    },
    {
      name: 'CROSS CURRENT',
      rows: [
        '11........11',
        '.22......22.',
        '..33333333..',
        '...444444...',
        '..33333333..',
        '.22......22.',
        '11........11',
      ],
    },
    {
      name: 'PRISM ARRAY',
      rows: [
        '..44444444..',
        '.4333333334.',
        '..22222222..',
        '.1111111111.',
        '..22222222..',
        '.4333333334.',
        '..44444444..',
      ],
    },
    {
      name: 'THE VAULT',
      rows: [
        '111111111111',
        '1..........1',
        '1.22222222.1',
        '1.2......2.1',
        '1.22222222.1',
        '1..........1',
        '111111111111',
      ],
    },
    {
      name: 'FINAL FREQUENCY',
      rows: [
        '..44444444..',
        '.4333333334.',
        '111111111111',
        '..22222222..',
        '..33333333..',
        '.4333333334.',
        '..44444444..',
      ],
    },
  ];

  const BRICK_STYLES = {
    '1': { main: '#35d9ff', edge: '#b5f6ff', dark: '#087ca5' },
    '2': { main: '#ff55c8', edge: '#ffc0eb', dark: '#a32880' },
    '3': { main: '#ffb84d', edge: '#ffe2a6', dark: '#b56a19' },
    '4': { main: '#a78bfa', edge: '#ded2ff', dark: '#6546bd' },
  };

  const POWERUP_STYLES = {
    wide: { label: 'W', name: 'WIDE PADDLE', color: '#59e6ff' },
    slow: { label: 'S', name: 'SLOW MOTION', color: '#b59cff' },
    multi: { label: '×', name: 'MULTIBALL', color: '#ff77c8' },
    life: { label: '+', name: 'EXTRA LIFE', color: '#65f2bd' },
  };

  let mode = MODE.READY;
  let score = 0;
  let lives = 3;
  let levelIndex = 0;
  let bricks = [];
  let balls = [];
  let particles = [];
  let popups = [];
  let powerups = [];
  let stars = [];
  let destroyedThisLevel = 0;
  let serving = true;
  let slowTime = 0;
  let transitionTimer = 0;
  let shake = 0;
  let elapsed = 0;
  let toastTimer = 0;
  let lastTimestamp = 0;
  let dpr = 1;
  let highScore = readHighScore();
  let muted = readMuted();

  const paddle = {
    x: (W - BASE_PADDLE_WIDTH) / 2,
    y: 574,
    w: BASE_PADDLE_WIDTH,
    h: 16,
    wideTime: 0,
  };
  const keys = { left: false, right: false };
  let announcement = { text: '', sub: '', time: 0 };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function random(min, max) {
    return min + Math.random() * (max - min);
  }

  function setText(element, text) {
    if (element.textContent !== text) element.textContent = text;
  }

  function formatScore(value) {
    return String(value).padStart(6, '0');
  }

  function roundedRect(context, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + width - r, y);
    context.quadraticCurveTo(x + width, y, x + width, y + r);
    context.lineTo(x + width, y + height - r);
    context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    context.lineTo(x + r, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }

  function readHighScore() {
    try {
      return Number.parseInt(localStorage.getItem('neon-breakout-high-score') || '0', 10) || 0;
    } catch (error) {
      return 0;
    }
  }

  function readMuted() {
    try {
      return localStorage.getItem('neon-breakout-muted') === 'true';
    } catch (error) {
      return false;
    }
  }

  function saveHighScore() {
    try {
      localStorage.setItem('neon-breakout-high-score', String(highScore));
    } catch (error) {
      // The game still works when storage is unavailable (for example, file:// privacy modes).
    }
  }

  function updateSoundButton() {
    ui.soundButton.setAttribute('aria-pressed', String(!muted));
    setText(ui.soundLabel, muted ? 'SOUND OFF' : 'SOUND ON');
  }

  function toggleSound() {
    muted = audio.toggle();
    try {
      localStorage.setItem('neon-breakout-muted', String(muted));
    } catch (error) {
      // Ignore storage restrictions.
    }
    updateSoundButton();
  }

  function updatePowerStatus() {
    const active = [];
    if (paddle.wideTime > 0) active.push(`WIDE ${Math.ceil(paddle.wideTime)}s`);
    if (slowTime > 0) active.push(`SLOW ${Math.ceil(slowTime)}s`);
    if (active.length) {
      setText(ui.powerStatus, active.join(' · '));
    } else if (mode === MODE.READY) {
      setText(ui.powerStatus, 'SYSTEM READY');
    } else if (mode === MODE.PAUSED) {
      setText(ui.powerStatus, 'SYSTEM PAUSED');
    } else if (mode === MODE.GAME_OVER) {
      setText(ui.powerStatus, 'RUN TERMINATED');
    } else if (mode === MODE.VICTORY) {
      setText(ui.powerStatus, 'ALL SECTORS CLEAR');
    } else {
      setText(ui.powerStatus, 'SYSTEM ONLINE');
    }
  }

  function updateHUD() {
    setText(ui.score, formatScore(score));
    setText(ui.highScore, formatScore(highScore));
    setText(ui.level, `${levelIndex + 1} / ${LEVELS.length}`);
    setText(ui.lives, lives > 0 ? Array(lives).fill('●').join(' ') : '—');
    updatePowerStatus();
  }

  function showToast(text, duration = 1.4) {
    setText(ui.statusToast, text);
    ui.statusToast.classList.add('visible');
    toastTimer = duration;
  }

  function showOverlay(eyebrow, title, text, button) {
    setText(ui.overlayEyebrow, eyebrow);
    // Titles are fixed strings owned by this file, never player-provided content.
    ui.overlayTitle.innerHTML = title;
    setText(ui.overlayText, text);
    setText(ui.actionButton, button);
    ui.overlay.classList.remove('hidden');
  }

  function hideOverlay() {
    ui.overlay.classList.add('hidden');
    ui.actionButton.blur();
  }

  function showReadyOverlay() {
    showOverlay(
      'ARCADE PROTOCOL // 01',
      'NEON<br><span>BREAKOUT</span>',
      'Clear the grid. Chase the high score.\nFive levels. Three lives. One more run.',
      'START GAME ↗',
    );
  }

  function showPauseOverlay() {
    showOverlay('SYSTEM // HOLD', 'PAUSED', 'Take a breath. The grid will wait.', 'RESUME ↵');
  }

  function showGameOverOverlay() {
    showOverlay(
      'SIGNAL // LOST',
      'GAME<br><span>OVER</span>',
      `Score ${score.toLocaleString()} · High score ${highScore.toLocaleString()}`,
      'PLAY AGAIN ↻',
    );
  }

  function showVictoryOverlay() {
    showOverlay(
      'PROTOCOL // COMPLETE',
      'YOU<br><span>WIN!</span>',
      `All five sectors cleared · Score ${score.toLocaleString()}`,
      'PLAY AGAIN ↻',
    );
  }

  function makeBall(x, y) {
    return {
      x,
      y,
      radius: 8,
      vx: 0,
      vy: 0,
      speed: 390 + levelIndex * 18,
      trail: [],
    };
  }

  function resetBall() {
    balls = [makeBall(paddle.x + paddle.w / 2, paddle.y - 12)];
    serving = true;
  }

  function setPaddleWidth(width) {
    const center = paddle.x + paddle.w / 2;
    paddle.w = width;
    paddle.x = clamp(center - width / 2, 12, W - width - 12);
  }

  function loadLevel(index) {
    levelIndex = index;
    bricks = [];
    destroyedThisLevel = 0;
    powerups = [];
    slowTime = 0;
    setPaddleWidth(BASE_PADDLE_WIDTH);
    paddle.wideTime = 0;

    LEVELS[index].rows.forEach((row, rowIndex) => {
      const normalized = row.padEnd(COLS, '.').slice(0, COLS);
      for (let col = 0; col < COLS; col += 1) {
        const type = normalized[col];
        if (type === '.' || type === ' ') continue;
        const maxHp = type === '3' ? 2 : type === '4' ? 3 : 1;
        const style = BRICK_STYLES[type] || BRICK_STYLES['1'];
        bricks.push({
          x: BRICK_X + col * (BRICK_W + BRICK_GAP_X),
          y: BRICK_Y + rowIndex * (BRICK_H + BRICK_GAP_Y),
          w: BRICK_W,
          h: BRICK_H,
          type,
          hp: maxHp,
          maxHp,
          ...style,
        });
      }
    });

    resetBall();
    announcement = { text: `LEVEL ${index + 1}`, sub: LEVELS[index].name, time: 1.8 };
    updateHUD();
  }

  function launchBall() {
    if (mode !== MODE.PLAYING || !serving) return;
    if (!balls.length) balls = [makeBall(paddle.x + paddle.w / 2, paddle.y - 12)];
    serving = false;
    const count = balls.length;
    balls.forEach((ball, index) => {
      const spread = count === 1 ? 0 : (index - (count - 1) / 2) * 0.16;
      const angle = spread + random(-0.07, 0.07);
      ball.vx = Math.sin(angle) * ball.speed;
      ball.vy = -Math.cos(angle) * ball.speed;
      ball.trail = [];
    });
    announcement.time = Math.min(announcement.time, 0.7);
    audio.play('launch');
  }

  function startGame() {
    audio.ensure();
    audio.play('start');
    score = 0;
    lives = 3;
    particles = [];
    popups = [];
    powerups = [];
    slowTime = 0;
    shake = 0;
    transitionTimer = 0;
    loadLevel(0);
    mode = MODE.PLAYING;
    hideOverlay();
    launchBall();
    updateHUD();
  }

  function pauseGame() {
    if (mode !== MODE.PLAYING) return;
    mode = MODE.PAUSED;
    keys.left = false;
    keys.right = false;
    showPauseOverlay();
    updatePowerStatus();
  }

  function resumeGame() {
    if (mode !== MODE.PAUSED) return;
    audio.ensure();
    mode = MODE.PLAYING;
    hideOverlay();
    updatePowerStatus();
  }

  function handleAction() {
    audio.ensure();
    if (mode === MODE.READY || mode === MODE.GAME_OVER || mode === MODE.VICTORY) {
      startGame();
    } else if (mode === MODE.PAUSED) {
      resumeGame();
    } else if (mode === MODE.PLAYING && serving) {
      launchBall();
    } else if (mode === MODE.LEVEL_CLEAR) {
      transitionTimer = 0;
    }
  }

  function addScore(points, x, y, label) {
    score += points;
    if (score > highScore) {
      highScore = score;
      saveHighScore();
    }
    popups.push({
      x,
      y,
      text: label || `+${points}`,
      color: '#d9fbff',
      life: 0.9,
      maxLife: 0.9,
    });
    updateHUD();
  }

  function burst(x, y, color, amount = 12, force = 180) {
    for (let i = 0; i < amount; i += 1) {
      const angle = random(0, Math.PI * 2);
      const speed = random(force * 0.35, force);
      const life = random(0.35, 0.8);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: random(2, 5),
        color,
        life,
        maxLife: life,
        gravity: 150,
      });
    }
    if (particles.length > 350) particles.splice(0, particles.length - 350);
  }

  function spawnPowerup(brick) {
    const roll = Math.random();
    let type = 'wide';
    if (roll > 0.82) type = 'life';
    else if (roll > 0.58) type = 'multi';
    else if (roll > 0.34) type = 'slow';
    powerups.push({
      x: brick.x + brick.w / 2,
      y: brick.y + brick.h / 2,
      vy: 105,
      type,
      spin: random(0, Math.PI * 2),
    });
  }

  function hitBrick(brick, index) {
    brick.hp -= 1;
    const centerX = brick.x + brick.w / 2;
    const centerY = brick.y + brick.h / 2;
    if (brick.hp > 0) {
      addScore(5, centerX, centerY - 8, '+5');
      burst(centerX, centerY, brick.main, 5, 100);
      audio.play('brickHit');
      return;
    }

    bricks.splice(index, 1);
    destroyedThisLevel += 1;
    const points = 25 + (brick.maxHp - 1) * 15;
    addScore(points, centerX, centerY - 8);
    burst(centerX, centerY, brick.main, 15, 230);
    shake = Math.max(shake, 3);
    audio.play('brick');
    if (destroyedThisLevel % 8 === 0 || Math.random() < 0.12) spawnPowerup(brick);
    if (!bricks.length) completeLevel();
  }

  function completeLevel() {
    if (mode !== MODE.PLAYING) return;
    powerups = [];
    if (levelIndex === LEVELS.length - 1) {
      mode = MODE.VICTORY;
      saveHighScore();
      audio.play('win');
      showVictoryOverlay();
    } else {
      mode = MODE.LEVEL_CLEAR;
      transitionTimer = 1.6;
      announcement = { text: 'SECTOR CLEAR', sub: 'NEXT LEVEL INCOMING', time: 1.6 };
      audio.play('level');
    }
    updatePowerStatus();
  }

  function loseLife() {
    if (mode !== MODE.PLAYING) return;
    lives -= 1;
    shake = 14;
    powerups = [];
    slowTime = 0;
    setPaddleWidth(BASE_PADDLE_WIDTH);
    paddle.wideTime = 0;
    audio.play('lose');

    if (lives <= 0) {
      mode = MODE.GAME_OVER;
      saveHighScore();
      showGameOverOverlay();
    } else {
      resetBall();
      announcement = { text: 'BALL LOST', sub: `${lives} ${lives === 1 ? 'LIFE' : 'LIVES'} REMAINING`, time: 1.4 };
    }
    updateHUD();
  }

  function applyPowerup(type) {
    const style = POWERUP_STYLES[type];
    if (type === 'wide') {
      paddle.wideTime = 12;
      setPaddleWidth(174);
    } else if (type === 'slow') {
      slowTime = 8;
    } else if (type === 'multi') {
      if (serving) launchBall();
      if (balls.length) {
        const source = balls[0];
        const sourceSpeed = Math.hypot(source.vx, source.vy) || source.speed;
        const sourceAngle = Math.atan2(source.vy, source.vx);
        [-0.34, 0.34].forEach((offset) => {
          if (balls.length >= 8) return;
          const ball = makeBall(source.x, source.y);
          ball.speed = source.speed;
          ball.vx = Math.cos(sourceAngle + offset) * sourceSpeed;
          ball.vy = Math.sin(sourceAngle + offset) * sourceSpeed;
          balls.push(ball);
        });
      }
    } else if (type === 'life') {
      lives = Math.min(5, lives + 1);
    }
    addScore(50, paddle.x + paddle.w / 2, paddle.y - 30, style.name);
    burst(paddle.x + paddle.w / 2, paddle.y, style.color, 18, 190);
    showToast(style.name);
    audio.play('power');
    updateHUD();
  }

  function updatePaddle(dt) {
    const direction = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (direction) paddle.x += direction * 540 * dt;
    paddle.x = clamp(paddle.x, 12, W - paddle.w - 12);
  }

  function circleHitsRect(ball, rect) {
    const closestX = clamp(ball.x, rect.x, rect.x + rect.w);
    const closestY = clamp(ball.y, rect.y, rect.y + rect.h);
    const dx = ball.x - closestX;
    const dy = ball.y - closestY;
    return dx * dx + dy * dy <= ball.radius * ball.radius;
  }

  function bounceOffPaddle(ball) {
    if (ball.vy <= 0 || !circleHitsRect(ball, paddle)) return;
    ball.y = paddle.y - ball.radius - 0.5;
    const relativeHit = clamp((ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2), -1, 1);
    const angle = relativeHit * 1.05;
    const speed = Math.hypot(ball.vx, ball.vy) || ball.speed;
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
    ball.speed = Math.min(560, ball.speed + 3);
    burst(ball.x, paddle.y, '#65eaff', 6, 100);
    audio.play('paddle');
  }

  function bounceOffBrick(ball, brick, previousX, previousY) {
    const fromAbove = previousY + ball.radius <= brick.y && ball.vy > 0;
    const fromBelow = previousY - ball.radius >= brick.y + brick.h && ball.vy < 0;
    const fromLeft = previousX + ball.radius <= brick.x && ball.vx > 0;
    const fromRight = previousX - ball.radius >= brick.x + brick.w && ball.vx < 0;

    if (fromAbove) {
      ball.y = brick.y - ball.radius - 0.5;
      ball.vy = -Math.abs(ball.vy);
    } else if (fromBelow) {
      ball.y = brick.y + brick.h + ball.radius + 0.5;
      ball.vy = Math.abs(ball.vy);
    } else if (fromLeft) {
      ball.x = brick.x - ball.radius - 0.5;
      ball.vx = -Math.abs(ball.vx);
    } else if (fromRight) {
      ball.x = brick.x + brick.w + ball.radius + 0.5;
      ball.vx = Math.abs(ball.vx);
    } else {
      // Fallback for a corner hit: reflect along the smallest penetration axis.
      const overlaps = [
        { value: ball.x + ball.radius - brick.x, axis: 'x', sign: -1 },
        { value: brick.x + brick.w - (ball.x - ball.radius), axis: 'x', sign: 1 },
        { value: ball.y + ball.radius - brick.y, axis: 'y', sign: -1 },
        { value: brick.y + brick.h - (ball.y - ball.radius), axis: 'y', sign: 1 },
      ].sort((a, b) => a.value - b.value);
      const hit = overlaps[0];
      if (hit.axis === 'x') {
        ball.vx = hit.sign * Math.abs(ball.vx);
        ball.x = hit.sign < 0
          ? brick.x - ball.radius - 0.5
          : brick.x + brick.w + ball.radius + 0.5;
      } else {
        ball.vy = hit.sign * Math.abs(ball.vy);
        ball.y = hit.sign < 0
          ? brick.y - ball.radius - 0.5
          : brick.y + brick.h + ball.radius + 0.5;
      }
    }
  }

  function collideWithBrick(ball, previousX, previousY) {
    for (let i = 0; i < bricks.length; i += 1) {
      const brick = bricks[i];
      if (!circleHitsRect(ball, brick)) continue;
      bounceOffBrick(ball, brick, previousX, previousY);
      hitBrick(brick, i);
      return true;
    }
    return false;
  }

  function updateBalls(dt) {
    if (serving) {
      if (balls[0]) {
        balls[0].x = paddle.x + paddle.w / 2;
        balls[0].y = paddle.y - balls[0].radius - 3;
        balls[0].vx = 0;
        balls[0].vy = 0;
        balls[0].trail = [];
      }
      return;
    }

    const speedFactor = slowTime > 0 ? 0.72 : 1;
    for (let i = balls.length - 1; i >= 0; i -= 1) {
      const ball = balls[i];
      const targetSpeed = ball.speed * speedFactor;
      const currentSpeed = Math.hypot(ball.vx, ball.vy) || 1;
      ball.vx = (ball.vx / currentSpeed) * targetSpeed;
      ball.vy = (ball.vy / currentSpeed) * targetSpeed;
      const steps = Math.max(1, Math.ceil((targetSpeed * dt) / 7));
      const stepDt = dt / steps;
      let fellOut = false;

      for (let step = 0; step < steps; step += 1) {
        const previousX = ball.x;
        const previousY = ball.y;
        ball.x += ball.vx * stepDt;
        ball.y += ball.vy * stepDt;

        if (ball.x - ball.radius < 0) {
          ball.x = ball.radius;
          ball.vx = Math.abs(ball.vx);
          audio.play('wall');
        } else if (ball.x + ball.radius > W) {
          ball.x = W - ball.radius;
          ball.vx = -Math.abs(ball.vx);
          audio.play('wall');
        }
        if (ball.y - ball.radius < 0) {
          ball.y = ball.radius;
          ball.vy = Math.abs(ball.vy);
          audio.play('wall');
        }

        bounceOffPaddle(ball);
        collideWithBrick(ball, previousX, previousY);
        if (mode !== MODE.PLAYING) return;

        if (ball.y - ball.radius > H) {
          balls.splice(i, 1);
          fellOut = true;
          break;
        }
      }

      if (!fellOut) {
        ball.trail.unshift({ x: ball.x, y: ball.y });
        if (ball.trail.length > 9) ball.trail.pop();
      }
    }

    if (!balls.length) loseLife();
  }

  function updatePowerups(dt) {
    for (let i = powerups.length - 1; i >= 0; i -= 1) {
      const powerup = powerups[i];
      powerup.y += powerup.vy * dt;
      powerup.spin += dt * 3;
      const rect = { x: powerup.x - 19, y: powerup.y - 11, w: 38, h: 22 };
      if (circleHitsRect({ x: powerup.x, y: powerup.y, radius: 12 }, paddle)
        || (powerup.y + 11 >= paddle.y && powerup.y - 11 <= paddle.y + paddle.h
          && powerup.x + 19 >= paddle.x && powerup.x - 19 <= paddle.x + paddle.w)) {
        powerups.splice(i, 1);
        applyPowerup(powerup.type);
      } else if (powerup.y - 11 > H) {
        powerups.splice(i, 1);
      }
    }
  }

  function updateEffects(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      particle.life -= dt;
      if (particle.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      particle.vy += particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.99;
    }
    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const popup = popups[i];
      popup.life -= dt;
      popup.y -= 32 * dt;
      if (popup.life <= 0) popups.splice(i, 1);
    }
  }

  function update(dt) {
    elapsed += dt;
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) ui.statusToast.classList.remove('visible');
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 28);
    if (announcement.time > 0) announcement.time = Math.max(0, announcement.time - dt);
    updateEffects(dt);

    if (mode === MODE.LEVEL_CLEAR) {
      transitionTimer -= dt;
      if (transitionTimer <= 0) {
        loadLevel(levelIndex + 1);
        mode = MODE.PLAYING;
        hideOverlay();
      }
      return;
    }
    if (mode !== MODE.PLAYING && mode !== MODE.READY) return;

    updatePaddle(dt);
    if (mode === MODE.READY) {
      updateBalls(dt);
      return;
    }
    if (mode !== MODE.PLAYING) return;

    if (paddle.wideTime > 0) {
      paddle.wideTime = Math.max(0, paddle.wideTime - dt);
      if (paddle.wideTime === 0) setPaddleWidth(BASE_PADDLE_WIDTH);
    }
    if (slowTime > 0) slowTime = Math.max(0, slowTime - dt);

    updatePowerups(dt);
    if (mode !== MODE.PLAYING) return;
    updateBalls(dt);
    updatePowerStatus();
  }

  function frame(timestamp) {
    const dt = lastTimestamp ? Math.min((timestamp - lastTimestamp) / 1000, 0.033) : 0;
    lastTimestamp = timestamp;
    if (mode !== MODE.PAUSED) update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function pointerToGame(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * W,
      y: ((event.clientY - rect.top) / rect.height) * H,
    };
  }

  canvasWrap.addEventListener('pointermove', (event) => {
    const point = pointerToGame(event);
    paddle.x = clamp(point.x - paddle.w / 2, 12, W - paddle.w - 12);
  });

  canvasWrap.addEventListener('pointerdown', (event) => {
    if (event.target.closest && event.target.closest('button')) return;
    handleAction();
  });

  ui.actionButton.addEventListener('click', (event) => {
    event.stopPropagation();
    handleAction();
  });

  ui.soundButton.addEventListener('click', (event) => {
    event.stopPropagation();
    toggleSound();
  });

  const controlCodes = new Set([
    'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'KeyA', 'KeyD',
    'KeyP', 'Escape', 'KeyR', 'KeyM',
  ]);

  window.addEventListener('keydown', (event) => {
    // Preserve native Space/Enter activation for focused buttons.
    const isButtonActivation = (event.code === 'Space' || event.code === 'Enter')
      && event.target && event.target.tagName === 'BUTTON';
    if (isButtonActivation) return;

    if (controlCodes.has(event.code)) event.preventDefault();
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') keys.left = true;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') keys.right = true;
    if (event.repeat) return;

    if (event.code === 'Space' || event.code === 'Enter') handleAction();
    if (event.code === 'KeyP' || event.code === 'Escape') {
      if (mode === MODE.PLAYING) pauseGame();
      else if (mode === MODE.PAUSED) resumeGame();
    }
    if (event.code === 'KeyR') startGame();
    if (event.code === 'KeyM') toggleSound();
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') keys.left = false;
    if (event.code === 'ArrowRight' || event.code === 'KeyD') keys.right = false;
  });

  window.addEventListener('blur', () => {
    keys.left = false;
    keys.right = false;
  });

  window.addEventListener('resize', resizeCanvas);

  function createStars() {
    stars = Array.from({ length: 72 }, () => ({
      x: random(0, W),
      y: random(0, H),
      size: random(0.5, 1.8),
      alpha: random(0.12, 0.5),
      phase: random(0, Math.PI * 2),
    }));
  }

  function drawBackground() {
    const background = ctx.createLinearGradient(0, 0, 0, H);
    background.addColorStop(0, '#0b1730');
    background.addColorStop(0.55, '#080e20');
    background.addColorStop(1, '#050914');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, W, H);

    const aura = ctx.createRadialGradient(W / 2, 110, 10, W / 2, 110, 520);
    aura.addColorStop(0, 'rgba(30, 120, 190, 0.16)');
    aura.addColorStop(0.5, 'rgba(30, 120, 190, 0.05)');
    aura.addColorStop(1, 'rgba(5, 9, 20, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.strokeStyle = 'rgba(70, 180, 220, 0.09)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(W, y + 0.5);
      ctx.stroke();
    }

    stars.forEach((star) => {
      const twinkle = 0.65 + Math.sin(elapsed * 1.4 + star.phase) * 0.35;
      ctx.globalAlpha = star.alpha * twinkle;
      ctx.fillStyle = '#a5efff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    const floorGlow = ctx.createLinearGradient(0, 500, 0, H);
    floorGlow.addColorStop(0, 'rgba(25, 110, 150, 0)');
    floorGlow.addColorStop(1, 'rgba(25, 110, 150, 0.09)');
    ctx.fillStyle = floorGlow;
    ctx.fillRect(0, 500, W, H - 500);
    ctx.strokeStyle = 'rgba(90, 210, 240, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, H - 12.5);
    ctx.lineTo(W, H - 12.5);
    ctx.stroke();
  }

  function drawBricks() {
    bricks.forEach((brick) => {
      ctx.save();
      ctx.shadowColor = brick.main;
      ctx.shadowBlur = brick.hp === brick.maxHp ? 12 : 6;
      const gradient = ctx.createLinearGradient(brick.x, brick.y, brick.x, brick.y + brick.h);
      gradient.addColorStop(0, brick.main);
      gradient.addColorStop(1, brick.dark);
      roundedRect(ctx, brick.x, brick.y, brick.w, brick.h, 4);
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = brick.edge;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.globalAlpha = 0.38;
      ctx.fillStyle = '#ffffff';
      roundedRect(ctx, brick.x + 5, brick.y + 4, brick.w - 10, 3, 1.5);
      ctx.fill();

      if (brick.maxHp > 1) {
        for (let pip = 0; pip < brick.maxHp; pip += 1) {
          ctx.globalAlpha = pip < brick.hp ? 0.85 : 0.18;
          ctx.fillStyle = brick.edge;
          ctx.fillRect(brick.x + 6 + pip * 7, brick.y + brick.h - 5, 4, 2);
        }
      }
      ctx.restore();
    });
  }

  function drawPowerups() {
    powerups.forEach((powerup) => {
      const style = POWERUP_STYLES[powerup.type];
      ctx.save();
      ctx.translate(powerup.x, powerup.y);
      ctx.rotate(Math.sin(powerup.spin) * 0.08);
      ctx.shadowColor = style.color;
      ctx.shadowBlur = 15;
      roundedRect(ctx, -19, -11, 38, 22, 5);
      ctx.fillStyle = 'rgba(8, 18, 32, 0.95)';
      ctx.fill();
      ctx.strokeStyle = style.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = style.color;
      ctx.font = '800 14px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(style.label, 0, 1);
      ctx.restore();
    });
  }

  function drawBalls() {
    balls.forEach((ball) => {
      ball.trail.forEach((point, index) => {
        const alpha = ((ball.trail.length - index) / ball.trail.length) * 0.16;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#7deaff';
        ctx.beginPath();
        ctx.arc(point.x, point.y, ball.radius * (1 - index / (ball.trail.length + 2)), 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.shadowColor = '#fff0a6';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#fffbd7';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ball.x - 2, ball.y - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.globalAlpha = 1;
  }

  function drawPaddle() {
    ctx.save();
    ctx.shadowColor = '#55e7ff';
    ctx.shadowBlur = 20;
    const gradient = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x, paddle.y + paddle.h);
    gradient.addColorStop(0, '#c4fbff');
    gradient.addColorStop(0.35, '#55e7ff');
    gradient.addColorStop(1, '#1485ad');
    roundedRect(ctx, paddle.x, paddle.y, paddle.w, paddle.h, 7);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#d5fcff';
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#e8ffff';
    roundedRect(ctx, paddle.x + paddle.w / 2 - 20, paddle.y + 4, 40, 3, 1.5);
    ctx.fill();
    if (paddle.wideTime > 0) {
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = '#b9f8ff';
      ctx.fillRect(paddle.x + 8, paddle.y + paddle.h - 3, paddle.w - 16, 1);
    }
    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    particles.forEach((particle) => {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawPopups() {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 14px ui-monospace, monospace';
    popups.forEach((popup) => {
      ctx.globalAlpha = Math.max(0, popup.life / popup.maxLife);
      ctx.fillStyle = popup.color;
      ctx.shadowColor = popup.color;
      ctx.shadowBlur = 8;
      ctx.fillText(popup.text, popup.x, popup.y);
    });
    ctx.restore();
  }

  function drawAnnouncement() {
    if (announcement.time <= 0) return;
    const alpha = Math.min(1, announcement.time * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    roundedRect(ctx, W / 2 - 170, 205, 340, 82, 8);
    ctx.fillStyle = 'rgba(7, 17, 32, 0.82)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(108, 236, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#e9fcff';
    ctx.font = '900 27px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(announcement.text, W / 2, 237);
    ctx.fillStyle = '#6cecff';
    ctx.font = '800 10px ui-monospace, monospace';
    ctx.fillText(announcement.sub, W / 2, 265);
    ctx.restore();
  }

  function drawServeHint() {
    if (mode !== MODE.PLAYING || !serving) return;
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.sin(elapsed * 4) * 0.2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b9f6ff';
    ctx.font = '800 11px ui-monospace, monospace';
    ctx.fillText('CLICK OR PRESS SPACE TO LAUNCH', W / 2, 532);
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    ctx.save();
    if (shake > 0) ctx.translate(random(-shake, shake), random(-shake, shake));
    drawBricks();
    drawPowerups();
    drawParticles();
    drawBalls();
    drawPaddle();
    drawPopups();
    drawAnnouncement();
    drawServeHint();
    ctx.restore();
  }

  resizeCanvas();
  createStars();
  audio.setMuted(muted);
  updateSoundButton();
  loadLevel(0);
  mode = MODE.READY;
  showReadyOverlay();
  updateHUD();
  requestAnimationFrame(frame);
})();
