// Senja Kickoff — the match itself: state machine, the game loop, input
// wiring, goals, the clock and the staged screenshot states.
import {
  CANVAS_W, CANVAS_H, PITCH, GOAL, MATCH_SECONDS, COUNTDOWN_SECONDS,
  GOAL_BANNER_SECONDS, PLAYER_R, BALL_R, TEAMS, FORMATION, PHYSICS,
} from './config.js';
import { makeRng, clamp, len } from './random.js';
import { Ball, Player } from './physics.js';
import { aiTick, slotPosition, bestPassTarget } from './ai.js';
import { render, makeCrowd } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { SHOTS, poseKickoff } from './shots.js';

export class Match {
  constructor(seed = 20261207) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.ball = new Ball();
    this.teams = TEAMS.map((t, i) => ({
      ...t,
      players: FORMATION.map((slot, j) => new Player(i, slot, [1, 2, 3, 7, 9][j])),
    }));
    this.crowd = makeCrowd(seed);
    this.sounds = new SoundBank();
    this.score = [0, 0];
    this.clock = MATCH_SECONDS;
    this.state = 'title'; // title | countdown | play | goal | fulltime
    this.countdown = COUNTDOWN_SECONDS;
    this.goalTimer = 0;
    this.excitement = 0.2;
    this.carrier = null;
    this.controlled = this.teams[0].players[4];
    this.time = 0;
    this.kickoffTeam = 0;
    poseKickoff(this, 0);
  }

  slotPos(team, slot) {
    return slotPosition(team, slot, this.ball);
  }

  resetMatch() {
    this.score = [0, 0];
    this.clock = MATCH_SECONDS;
    this.excitement = 0.2;
    this.kickoffTeam = 0;
    poseKickoff(this, 0);
    this.state = 'countdown';
    this.countdown = COUNTDOWN_SECONDS;
    this.sounds.whistle(1);
  }

  startKickoff(team) {
    this.kickoffTeam = team;
    poseKickoff(this, team);
    this.state = 'countdown';
    this.countdown = COUNTDOWN_SECONDS;
  }

  // Who has the ball? The closest player to a slow, low ball.
  findCarrier() {
    if (this.ball.z > 26 || this.ball.speed() > 300) return null;
    let best = null;
    let bd = Infinity;
    for (const t of this.teams) {
      for (const p of t.players) {
        const d = len(p.x - this.ball.x, p.y - this.ball.y);
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
    }
    return bd < PLAYER_R + BALL_R + 12 ? best : null;
  }

  // The player you control: your nearest outfield player to the ball.
  pickControlled() {
    let best = null;
    let bd = Infinity;
    for (const p of this.teams[0].players) {
      if (p.role === 'GK') continue;
      const d = len(p.x - this.ball.x, p.y - this.ball.y);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best ?? this.teams[0].players[4];
  }

  // One fixed step. mv is the movement vector, sprint/shoot/pass are booleans,
  // shootAt is a canvas point to shoot toward (mouse), or null.
  tick(dt, mv, sprint, shoot, pass, shootAt) {
    this.time += dt;
    this.excitement += (0.12 - this.excitement) * dt * 0.25;

    if (this.state === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.state = 'play';
        this.sounds.whistle(1);
      }
      return;
    }
    if (this.state === 'goal') {
      this.goalTimer -= dt;
      this.ball.update(dt);
      // The ball rests in the net while the banner is up, not through it.
      const netL = PITCH.x - GOAL.depth + BALL_R;
      const netR = PITCH.x + PITCH.w + GOAL.depth - BALL_R;
      if (this.ball.x < netL) {
        this.ball.x = netL;
        this.ball.vx = 0;
      }
      if (this.ball.x > netR) {
        this.ball.x = netR;
        this.ball.vx = 0;
      }
      if (this.goalTimer <= 0) this.startKickoff(1 - this.lastScorer);
      return;
    }
    if (this.state !== 'play') return;

    // The clock runs only while the ball is live.
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.state = 'fulltime';
      this.sounds.whistle(3);
      this.sounds.cheer(2.5);
      this.excitement = 1;
      return;
    }

    this.carrier = this.findCarrier();

    // The controlled player follows the keyboard; sprint drains stamina.
    const ctrl = this.controlled;
    const wantSprint = sprint && ctrl.stamina > PHYSICS.sprintMin;
    const speed = wantSprint ? PHYSICS.sprintSpeed : PHYSICS.playerSpeed;
    ctrl.moveVector(mv.x, mv.y, speed, dt);
    if (this.carrier === ctrl && (shoot || shootAt)) {
      if (shootAt) {
        const dx = shootAt.x - this.ball.x;
        const dy = shootAt.y - this.ball.y;
        const d = len(dx, dy);
        if (d > 30) {
          this.ball.strike(dx, dy, PHYSICS.shootPower * clamp(d / 500, 0.6, 1), PHYSICS.shootLift, 0);
          ctrl.kickCooldown = 0.35;
          this.sounds.kick(1);
        }
      } else {
        ctrl.shoot(this.ball, this.rng);
        this.sounds.kick(1);
      }
      this.carrier = null;
    } else if (this.carrier === ctrl && pass) {
      const mate = bestPassTarget(ctrl, this.teams[0].players);
      if (mate) {
        ctrl.passTo(this.ball, mate.x + mate.vx * 0.3, mate.y + mate.vy * 0.3);
        this.sounds.kick(0.6);
        this.carrier = null;
      }
    }

    // Everyone else thinks for themselves.
    for (const t of this.teams) {
      for (const p of t.players) {
        if (p === ctrl) continue;
        aiTick(p, this, dt);
      }
    }

    // Physics: players, then the ball, then contact between them.
    for (const t of this.teams) {
      for (const p of t.players) {
        const isCtrl = p === ctrl;
        p.update(dt, isCtrl && wantSprint);
        if (p.canReach(this.ball)) p.dribble(this.ball);
      }
    }
    const goal = this.ball.update(dt);
    if (goal === 'goal-right') this.onGoal(0);
    else if (goal === 'goal-left') this.onGoal(1);

    // Re-pick who you control when the ball changes hands or runs loose.
    if (this.carrier === null || this.carrier.team === 1) {
      const next = this.pickControlled();
      if (next !== this.controlled) this.controlled = next;
    }
  }

  onGoal(team) {
    this.score[team] += 1;
    this.lastScorer = team;
    this.state = 'goal';
    this.goalTimer = GOAL_BANNER_SECONDS;
    this.excitement = 1;
    this.sounds.cheer(2.2);
    this.sounds.whistle(2);
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
  }
}

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 20261207);
  const match = new Match(seed);
  const input = new Input(canvas);
  input.onFirstGesture = () => match.sounds.ensure();
  window.__game = match; // play-testing hook: inspect and drive the match

  if (shot && SHOTS[shot]) {
    // A staged screenshot: pose the scene, draw one frame, stop.
    SHOTS[shot](match);
    render(ctx, match, 1.7);
    window.__shotReady = true;
    document.title = `Senja Kickoff — shot ${shot}`;
    return;
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const mv = input.moveVector();
    const sprint = input.down('Shift');
    const shoot = input.wasPressed(' ', 'Spacebar');
    const pass = input.wasPressed('x');
    const shootAt = input.mouse.clicked ? { x: input.mouse.x, y: input.mouse.y } : null;
    const passClick = input.mouse.rightClicked;

    if (match.state === 'title' && (input.wasPressed('Enter') || input.mouse.clicked)) {
      match.sounds.ensure();
      match.sounds.click();
      match.resetMatch();
    } else if (match.state === 'fulltime' && (input.wasPressed('r') || input.wasPressed('Enter'))) {
      match.sounds.click();
      match.resetMatch();
    } else if (input.wasPressed('r') && match.state === 'play') {
      match.resetMatch();
    } else {
      match.tick(dt, mv, sprint, shoot, pass || passClick, shootAt);
    }
    if (input.wasPressed('m')) match.sounds.toggleMute();
    input.clearPressed();
    render(ctx, match, match.time);
    requestAnimationFrame(frame);
  }
  render(ctx, match, 0);
  requestAnimationFrame(frame);
}

document.addEventListener('DOMContentLoaded', boot);
