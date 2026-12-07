// Senja Kickoff — ball and player physics: movement, friction, bouncing,
// kicking, passing, shooting, goals and stamina. No rendering here.
import { PITCH, GOAL, BALL_R, PLAYER_R, PHYSICS } from './config.js';
import { clamp, len } from './random.js';

export class Ball {
  constructor() {
    this.reset();
  }

  reset(x = PITCH.x + PITCH.w / 2, y = PITCH.y + PITCH.h / 2) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0; // height above the pitch; a shot rises
    this.vz = 0;
    this.lastTouch = -1; // team id that last touched it
    this.spin = 0;
  }

  // Ground speed, ignoring height.
  speed() {
    return len(this.vx, this.vy);
  }

  // Strike the ball: direction (dx, dy) normalised, power in px/s, lift in px/s.
  strike(dx, dy, power, lift, team) {
    const l = len(dx, dy) || 1;
    this.vx = (dx / l) * power;
    this.vy = (dy / l) * power;
    this.vz = lift;
    this.lastTouch = team;
  }

  update(dt) {
    const damp = Math.exp(-(this.z > 0.5 ? PHYSICS.ballAirDrag : PHYSICS.ballFriction) * dt);
    this.vx *= damp;
    this.vy *= damp;
    const sp = this.speed();
    if (sp > PHYSICS.maxBallSpeed) {
      const s = PHYSICS.maxBallSpeed / sp;
      this.vx *= s;
      this.vy *= s;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Height: gravity pulls it back down; it lands softly on the turf.
    if (this.z > 0 || this.vz > 0) {
      this.vz -= PHYSICS.gravity * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
      }
    }
    this.spin += sp * dt * 0.02;
    return this.bounceWalls();
  }

  // The ball bounces off the touchlines and the goal line — except through a
  // goal mouth, where it flies into the net. Returns 'goal-left' / 'goal-right'
  // when it crosses a goal line inside the mouth, else null.
  bounceWalls() {
    const top = PITCH.y;
    const bottom = PITCH.y + PITCH.h;
    const left = PITCH.x;
    const right = PITCH.x + PITCH.w;
    const cy = PITCH.y + PITCH.h / 2;
    if (this.y < top + BALL_R) {
      this.y = top + BALL_R;
      this.vy = Math.abs(this.vy) * PHYSICS.bounce;
    }
    if (this.y > bottom - BALL_R) {
      this.y = bottom - BALL_R;
      this.vy = -Math.abs(this.vy) * PHYSICS.bounce;
    }
    const inMouth = Math.abs(this.y - cy) < GOAL.mouth / 2 - BALL_R * 0.4;
    if (this.x < left + BALL_R) {
      if (inMouth && this.z < 26) return 'goal-left';
      this.x = left + BALL_R;
      this.vx = Math.abs(this.vx) * PHYSICS.bounce;
    }
    if (this.x > right - BALL_R) {
      if (inMouth && this.z < 26) return 'goal-right';
      this.x = right - BALL_R;
      this.vx = -Math.abs(this.vx) * PHYSICS.bounce;
    }
    return null;
  }
}

export class Player {
  constructor(team, slot, number) {
    this.team = team;
    this.slot = slot; // formation slot index
    this.number = number;
    this.role = slot.role;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.homeX = 0; // formation anchor, recomputed each kickoff
    this.homeY = 0;
    this.stamina = PHYSICS.staminaMax;
    this.sprinting = false;
    this.hasBall = false;
    this.faceX = team.attacks;
    this.faceY = 0;
    this.kickCooldown = 0;
    this.stride = 0; // run-cycle phase, for the renderer's legs
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.homeX = x;
    this.homeY = y;
    this.stamina = PHYSICS.staminaMax;
    this.sprinting = false;
    this.hasBall = false;
    this.kickCooldown = 0;
  }

  // Steer toward a target point at up to `speed` px/s; returns nothing.
  // Movement is acceleration-based so players ease in and out of runs.
  moveToward(tx, ty, speed, dt) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = len(dx, dy);
    if (d < 2) return;
    const ax = (dx / d) * PHYSICS.playerAccel;
    const ay = (dy / d) * PHYSICS.playerAccel;
    this.vx += ax * dt;
    this.vy += ay * dt;
    const sp = len(this.vx, this.vy);
    if (sp > speed) {
      this.vx *= speed / sp;
      this.vy *= speed / sp;
    }
    if (sp > 20) {
      this.faceX = this.vx / sp;
      this.faceY = this.vy / sp;
    }
  }

  // Direct control: accelerate along a unit vector (from the keyboard).
  moveVector(mx, my, speed, dt) {
    this.vx += mx * PHYSICS.playerAccel * dt;
    this.vy += my * PHYSICS.playerAccel * dt;
    const sp = len(this.vx, this.vy);
    if (sp > speed) {
      this.vx *= speed / sp;
      this.vy *= speed / sp;
    }
    if (mx !== 0 || my !== 0) {
      this.faceX = mx;
      this.faceY = my;
    }
  }

  update(dt, sprinting) {
    this.sprinting = sprinting;
    if (sprinting) {
      this.stamina = Math.max(0, this.stamina - PHYSICS.staminaDrain * dt);
    } else {
      this.stamina = Math.min(PHYSICS.staminaMax, this.stamina + PHYSICS.staminaRegen * dt);
    }
    const damp = Math.exp(-PHYSICS.playerFriction * dt);
    this.vx *= damp;
    this.vy *= damp;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Players stay on the pitch (keepers may step a little past the line).
    const m = this.role === 'GK' ? GOAL.depth + 4 : 0;
    this.x = clamp(this.x, PITCH.x - m + PLAYER_R, PITCH.x + PITCH.w + m - PLAYER_R);
    this.y = clamp(this.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
    this.stride += len(this.vx, this.vy) * dt * 0.045;
    if (this.kickCooldown > 0) this.kickCooldown -= dt;
  }

  // Can this player strike the ball right now? Close enough, not on cooldown.
  canReach(ball) {
    if (this.kickCooldown > 0) return false;
    const d = len(ball.x - this.x, ball.y - this.y);
    return d < PLAYER_R + BALL_R + 6 && ball.z < 30;
  }

  // Nudge the ball as the player runs into it (dribbling).
  dribble(ball) {
    const dx = ball.x - this.x;
    const dy = ball.y - this.y;
    const d = len(dx, dy) || 1;
    const overlap = PLAYER_R + BALL_R - d;
    if (overlap <= 0 || ball.z > 26) return;
    ball.x += (dx / d) * overlap;
    ball.y += (dy / d) * overlap;
    const push = PHYSICS.kickPower * 0.55;
    ball.vx += (dx / d) * push * 0.12 + this.vx * 0.55;
    ball.vy += (dy / d) * push * 0.12 + this.vy * 0.55;
    ball.lastTouch = this.team;
  }

  // Pass to a point: the ball travels low and fast, with a little lead.
  passTo(ball, tx, ty) {
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const d = len(dx, dy);
    if (d < 10) return;
    ball.strike(dx, dy, PHYSICS.passPower, 0, this.team);
    this.kickCooldown = 0.28;
  }

  // Shoot at the opponent's goal: aim at a spot in the mouth, with lift so
  // the ball rises off the turf.
  shoot(ball, rng) {
    const dir = this.team === 0 ? 1 : -1;
    const gx = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
    const cy = PITCH.y + PITCH.h / 2;
    const aimY = cy + (rng() - 0.5) * (GOAL.mouth - 46);
    const dx = gx - ball.x;
    const dy = aimY - ball.y;
    const d = len(dx, dy);
    const dist = clamp(d / 600, 0.55, 1);
    ball.strike(dx, dy, PHYSICS.shootPower * dist, PHYSICS.shootLift * (0.7 + rng() * 0.5), this.team);
    this.kickCooldown = 0.35;
  }
}
