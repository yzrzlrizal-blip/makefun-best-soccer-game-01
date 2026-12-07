// Senja Kickoff — everything the eye sees: the pitch and its markings, the
// crowd in the stands, the players and the ball, the scoreboard and the
// banners. No game logic here; it only draws the match it is handed.
import { CANVAS_W, CANVAS_H, PITCH, GOAL, HUD_H, BALL_R, PLAYER_R, TEAMS, CROWD } from './config.js';
import { makeRng, clamp } from './random.js';

const STRIPES = 12;

// The crowd is fixed per match: same seats, same shirts, every frame.
export function makeCrowd(seed) {
  const rng = makeRng(seed);
  const palette = ['#ff5a5f', '#ffd23e', '#4fc3f7', '#ffffff', '#ff9f43', '#a78bfa', '#7CFC00', '#f472b6'];
  const dots = [];
  for (let i = 0; i < CROWD.count; i++) {
    const side = Math.floor(rng() * 4); // 0 top, 1 bottom, 2 left, 3 right
    let x;
    let y;
    if (side === 0) {
      x = PITCH.x - 40 + rng() * (PITCH.w + 80);
      y = PITCH.y - 58 + rng() * 44;
    } else if (side === 1) {
      x = PITCH.x - 40 + rng() * (PITCH.w + 80);
      y = PITCH.y + PITCH.h + 14 + rng() * 44;
    } else if (side === 2) {
      x = PITCH.x - 58 + rng() * 44;
      y = PITCH.y - 40 + rng() * (PITCH.h + 80);
    } else {
      x = PITCH.x + PITCH.w + 14 + rng() * 44;
      y = PITCH.y - 40 + rng() * (PITCH.h + 80);
    }
    dots.push({ x, y, c: palette[Math.floor(rng() * palette.length)], phase: rng() * Math.PI * 2, size: 2.2 + rng() * 2.4 });
  }
  return dots;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx, time) {
  // Mown stripes, alternating light and lighter green.
  const sw = PITCH.w / STRIPES;
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#34b24a';
    ctx.fillRect(PITCH.x + i * sw, PITCH.y, sw + 1, PITCH.h);
  }
  // Subtle light falloff toward the edges.
  const glow = ctx.createRadialGradient(
    CANVAS_W / 2, PITCH.y + PITCH.h / 2, 200,
    CANVAS_W / 2, PITCH.y + PITCH.h / 2, 800,
  );
  glow.addColorStop(0, 'rgba(255,255,255,0.05)');
  glow.addColorStop(1, 'rgba(0,0,0,0.10)');
  ctx.fillStyle = glow;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const { x, y, w, h } = PITCH;
  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? x : x + w;
    const s = dir;
    ctx.strokeRect(Math.min(gx, gx + s * 150), cy - 150, 150, 300);
    ctx.strokeRect(Math.min(gx, gx + s * 62), cy - 92, 62, 184);
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + s * 108, cy, 76, dir === 1 ? -0.93 : Math.PI - 0.93, dir === 1 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(gx + s * 108, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cornerY of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(gx, cornerY, 14, dir === 1 ? (cornerY === y ? 0 : -Math.PI / 2) : (cornerY === y ? Math.PI / 2 : Math.PI), dir === 1 ? (cornerY === y ? Math.PI / 2 : 0) : (cornerY === y ? Math.PI : Math.PI * 1.5));
      ctx.stroke();
    }
  }
  // Goals: white frame and netting, drawn over the line.
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? x - GOAL.depth : x + w;
    const gy = cy - GOAL.mouth / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(gx, gy, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, gy, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (GOAL.depth / 5) * i, gy);
      ctx.lineTo(gx + (GOAL.depth / 5) * i, gy + GOAL.mouth);
      ctx.stroke();
    }
    for (let j = 1; j < 8; j++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (GOAL.mouth / 8) * j);
      ctx.lineTo(gx + GOAL.depth, gy + (GOAL.mouth / 8) * j);
      ctx.stroke();
    }
  }
  void time;
}

function drawCrowd(ctx, crowd, excitement, time) {
  ctx.fillStyle = '#20242b';
  ctx.fillRect(PITCH.x - 64, PITCH.y - 64, PITCH.w + 128, 50);
  ctx.fillRect(PITCH.x - 64, PITCH.y + PITCH.h + 14, PITCH.w + 128, 50);
  ctx.fillRect(PITCH.x - 64, PITCH.y - 14, 50, PITCH.h + 28);
  ctx.fillRect(PITCH.x + PITCH.w + 14, PITCH.y - 14, 50, PITCH.h + 28);
  for (const d of crowd) {
    const jump = excitement * Math.abs(Math.sin(time * 7 + d.phase)) * 9;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump, d.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between the crowd and the pitch.
  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(PITCH.x - 12, PITCH.y - 12, PITCH.w + 24, 8);
  ctx.fillRect(PITCH.x - 12, PITCH.y + PITCH.h + 4, PITCH.w + 24, 8);
  ctx.fillStyle = '#1864ab';
  ctx.font = 'bold 7px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SENJA KICKOFF  •  PLAYED WITH KEYBOARD + MOUSE  •  MAKE.FUN', PITCH.x + PITCH.w / 2, PITCH.y - 8);
}

function drawPlayer(ctx, p, team, controlled, time) {
  const isKeeper = p.role === 'GK';
  const shirt = isKeeper ? team.keeperShirt : team.shirt;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled player's ring and arrow.
  if (controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
    ctx.stroke();
    const bob = Math.sin(time * 5) * 3;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_R - 16 + bob);
    ctx.lineTo(p.x - 6, p.y - PLAYER_R - 26 + bob);
    ctx.lineTo(p.x + 6, p.y - PLAYER_R - 26 + bob);
    ctx.closePath();
    ctx.fill();
  }
  // Legs: two small ticks that swing with the stride.
  const swing = Math.sin(p.stride) * 5;
  ctx.strokeStyle = team.shorts;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.x - 5, p.y + 6);
  ctx.lineTo(p.x - 5 + swing, p.y + PLAYER_R + 2);
  ctx.moveTo(p.x + 5, p.y + 6);
  ctx.lineTo(p.x + 5 - swing, p.y + PLAYER_R + 2);
  ctx.stroke();
  // Body: shirt circle with trim ring and number.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_R - 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = isKeeper ? '#1c2733' : '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Facing tick: a small nose in the direction of travel.
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + p.faceX * (PLAYER_R - 3), p.y + p.faceY * (PLAYER_R - 3));
  ctx.lineTo(p.x + p.faceX * (PLAYER_R + 3), p.y + p.faceY * (PLAYER_R + 3));
  ctx.stroke();
  // Stamina bar under the controlled player.
  if (controlled) {
    const w = 40;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, p.x - w / 2, p.y + PLAYER_R + 8, w, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = p.stamina > 30 ? '#7CFC00' : '#ffb703';
    roundRect(ctx, p.x - w / 2, p.y + PLAYER_R + 8, w * clamp(p.stamina / 100, 0, 1), 5, 2.5);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const scale = 1 + ball.z / 160;
  // Shadow stays on the turf while the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + BALL_R - 2, BALL_R * (1 - ball.z / 500), 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.55;
  const r = BALL_R * scale;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9aa0a6';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.stroke();
  // Pentagon patches, rotating with the ball's spin.
  ctx.fillStyle = '#1c2733';
  const patches = 5;
  for (let i = 0; i < patches; i++) {
    const a = ball.spin + (i / patches) * Math.PI * 2;
    const px = ball.x + Math.cos(a) * r * 0.55;
    const py = by + Math.sin(a) * r * 0.55;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, match) {
  const w = 560;
  const x = (CANVAS_W - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(12,16,24,0.88)';
  roundRect(ctx, x, y, w, 58, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, 58, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home side.
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(x + 14, y + 14, 26, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SENJA UNITED', x + 48, y + 28);
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(match.score[0]), x + 218, y + 30);
  // Clock in the middle.
  ctx.fillStyle = match.clock <= 10 && match.state === 'play' ? '#ff6b6b' : '#ffffff';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(formatClock(match.clock), x + w / 2, y + 30);
  ctx.fillStyle = '#adb5bd';
  ctx.font = '11px sans-serif';
  const phaseLabel = match.state === 'fulltime' ? 'FULL TIME'
    : match.state === 'goal' ? 'GOAL!'
    : match.state === 'title' ? 'KICK-OFF 02:00'
    : match.state === 'countdown' ? 'KICK-OFF'
    : '2-MINUTE MATCH';
  ctx.fillText(phaseLabel, x + w / 2, y + 50);
  // Away side.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(String(match.score[1]), x + w - 218, y + 30);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(x + w - 40, y + 14, 26, 26);
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('BIRU LAUT', x + w - 48, y + 28);
  // Mute hint.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(match.sounds.muted ? 'M — sound off' : 'M — mute', CANVAS_W - 14, 24);
  ctx.textAlign = 'left';
  ctx.fillText('Senja Kickoff — 5-a-side', 14, 24);
}

function drawBanner(ctx, title, sub) {
  ctx.fillStyle = 'rgba(12,16,24,0.72)';
  ctx.fillRect(0, CANVAS_H / 2 - 74, CANVAS_W, 148);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, CANVAS_W / 2, CANVAS_H / 2 - 18);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(sub, CANVAS_W / 2, CANVAS_H / 2 + 38);
  }
}

function drawHint(ctx, text) {
  ctx.fillStyle = 'rgba(12,16,24,0.66)';
  const w = ctx.measureText(text).width + 36;
  roundRect(ctx, (CANVAS_W - w) / 2, CANVAS_H - 34, w, 24, 12);
  ctx.fill();
  ctx.fillStyle = '#e9ecef';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, CANVAS_W / 2, CANVAS_H - 22);
}

// Draw one frame of the match.
export function render(ctx, match, time) {
  ctx.fillStyle = '#1d7a33';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawCrowd(ctx, match.crowd, match.excitement, time);
  drawPitch(ctx, time);
  // Players, furthest first is unnecessary top-down; draw visitors first so
  // the home side reads on top, then the ball above them all.
  for (const p of match.teams[1].players) drawPlayer(ctx, p, TEAMS[1], false, time);
  for (const p of match.teams[0].players) drawPlayer(ctx, p, TEAMS[0], p === match.controlled, time);
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match);

  if (match.state === 'title') {
    ctx.fillStyle = 'rgba(12,16,24,0.55)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 84px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SENJA KICKOFF', CANVAS_W / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('5-a-side arcade soccer under the lights', CANVAS_W / 2, 312);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#e9ecef';
    ctx.fillText('SENJA UNITED  vs  BIRU LAUT   •   first to the final whistle wins', CANVAS_W / 2, 352);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Press ENTER or click to kick off', CANVAS_W / 2, 420);
    ctx.fillStyle = '#ced4da';
    ctx.font = '16px sans-serif';
    ctx.fillText('Move: WASD / arrows    Shoot: Space or click    Pass: X or right-click    Sprint: Shift    Mute: M', CANVAS_W / 2, 462);
    return;
  }
  if (match.state === 'countdown') {
    const n = Math.ceil(match.countdown);
    drawBanner(ctx, n > 0 ? String(n) : 'KICK OFF!', match.countdown > 0 ? 'Get ready…' : '');
    return;
  }
  if (match.state === 'goal') {
    const scorer = match.score[0] > match.score[1] ? 'SENJA UNITED' : match.score[0] < match.score[1] ? 'BIRU LAUT' : 'SENJA UNITED';
    drawBanner(ctx, 'GOAL!', `${scorer} score — ${match.score[0]} : ${match.score[1]}`);
    return;
  }
  if (match.state === 'fulltime') {
    const [a, b] = match.score;
    const result = a > b ? 'SENJA UNITED WIN!' : b > a ? 'BIRU LAUT WIN!' : "IT'S A DRAW!";
    drawBanner(ctx, 'FULL TIME', `${result}   ${a} : ${b}  —  press R to play again`);
    return;
  }
  drawHint(ctx, 'WASD move   •   SPACE shoot   •   X pass   •   SHIFT sprint   •   R restart');
}
