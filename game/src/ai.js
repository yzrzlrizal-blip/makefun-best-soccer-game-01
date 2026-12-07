// Senja Kickoff — the other nine players' brains: pressing, marking,
// supporting runs and goalkeeping. The controlled player is driven by input;
// everyone else decides here, once per tick.
import { PITCH, GOAL, PHYSICS } from './config.js';
import { clamp, len } from './random.js';

// Where a formation slot stands when its team attacks right (team 0) or left.
export function slotPosition(team, slot, ball) {
  const dir = team.attacks;
  const x0 = dir === 1 ? PITCH.x : PITCH.x + PITCH.w;
  const u = slot.u * PITCH.w * dir;
  const x = x0 + u;
  const y = PITCH.y + slot.v * PITCH.h;
  // The whole shape leans toward the ball, so the team shifts as one.
  const lean = clamp((ball.x - (PITCH.x + PITCH.w / 2)) / (PITCH.w / 2), -1, 1) * 0.12 * PITCH.w * dir;
  return { x: clamp(x + lean, PITCH.x + 20, PITCH.x + PITCH.w - 20), y };
}

// Goalkeeper's spot: on the line between the ball and the centre of the goal.
function keeperSpot(team, ball) {
  const gx = team.attacks === 1 ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
  const cy = PITCH.y + PITCH.h / 2;
  const t = 0.22;
  const x = gx + (ball.x - gx) * t * 0.35;
  const y = cy + (ball.y - cy) * t;
  return { x, y };
}

// Pick the teammate best placed to receive a pass in direction (dx, dy).
export function bestPassTarget(passer, teammates) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = len(dx, dy);
    if (d < 40) continue;
    // Reward distance ahead and alignment with the passer's facing.
    const ahead = (dx * passer.faceX + dy * passer.faceY) / d;
    const score = ahead * 2 + d / 500 - (mate.role === 'GK' ? 1.5 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Should the carrier shoot? Close in, roughly in front of goal, and not
// too rushed — plus a little nerve, so not every chance becomes a shot.
export function shouldShoot(carrier, rng) {
  const gx = carrier.team === 0 ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const d = len(gx - carrier.x, cy - carrier.y);
  if (d > 430) return false;
  const angle = Math.abs(Math.atan2(cy - carrier.y, gx - carrier.x));
  const facing = carrier.team === 0 ? 0 : Math.PI;
  const off = Math.abs(angle - facing);
  if (off > 0.85) return false;
  return rng() < clamp(1.15 - d / 430, 0.25, 0.9);
}

// One AI tick for a single non-controlled player.
export function aiTick(p, match, dt) {
  const ball = match.ball;
  const myTeam = match.teams[p.team];
  const oppTeam = match.teams[1 - p.team];
  const weHaveIt = ball.lastTouch === p.team && match.carrier && match.carrier.team === p.team;
  const iAmCarrier = match.carrier === p;
  const speed = PHYSICS.playerSpeed;

  if (p.role === 'GK') {
    // The keeper shadows the ball and rushes a slow ball near the box.
    const spot = keeperSpot(myTeam, ball);
    const ballNear = len(ball.x - p.x, ball.y - p.y) < 190 && ball.speed() < 260;
    if (ballNear && ball.lastTouch !== p.team) {
      p.moveToward(ball.x, ball.y, PHYSICS.sprintSpeed, dt);
    } else {
      p.moveToward(spot.x, spot.y, speed * 0.9, dt);
    }
    // A keeper smothers a loose ball at his feet instead of passing.
    if (p.canReach(ball) && ball.speed() < 300) {
      const mate = bestPassTarget(p, myTeam.players);
      if (mate) p.passTo(ball, mate.x + mate.vx * 0.25, mate.y + mate.vy * 0.25);
    }
    return;
  }

  if (iAmCarrier) {
    // Dribble at the goal, veering away from the nearest presser.
    const gx = myTeam.attacks === 1 ? PITCH.x + PITCH.w : PITCH.x;
    const cy = PITCH.y + PITCH.h / 2;
    let tx = gx;
    let ty = cy + (p.y - cy) * 0.4;
    let nearest = null;
    let nd = Infinity;
    for (const opp of oppTeam.players) {
      const d = len(opp.x - p.x, opp.y - p.y);
      if (d < nd) {
        nd = d;
        nearest = opp;
      }
    }
    if (nearest && nd < 130) {
      // Swerve away from the presser, keeping the goal in mind.
      const away = p.y < nearest.y ? -1 : 1;
      ty = clamp(p.y + away * 130, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    }
    // Pressured and a mate is open? Pass. In range? Shoot.
    if (nearest && nd < 70 && match.rng() < 0.5) {
      const mate = bestPassTarget(p, myTeam.players);
      if (mate) {
        p.passTo(ball, mate.x + mate.vx * 0.3, mate.y + mate.vy * 0.3);
        return;
      }
    }
    if (p.canReach(ball) && shouldShoot(p, match.rng)) {
      p.shoot(ball, match.rng);
      return;
    }
    p.moveToward(tx, ty, speed, dt);
    return;
  }

  if (weHaveIt) {
    // Support: push into space ahead of the ball, keeping the shape spread.
    const base = slotPosition(myTeam, p.slot, ball);
    const push = myTeam.attacks * 90;
    const tx = clamp(base.x + push, PITCH.x + 30, PITCH.x + PITCH.w - 30);
    const ty = clamp(base.y + (ball.y - base.y) * 0.25, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    p.moveToward(tx, ty, speed * 0.85, dt);
    return;
  }

  // Defending: the two nearest outfielders press the carrier, the rest drop
  // goal-side and mark the space between ball and goal.
  const carrier = match.carrier;
  const pressers = [...myTeam.players]
    .filter((q) => q.role !== 'GK')
    .sort((a, b) => len(a.x - ball.x, a.y - ball.y) - len(b.x - ball.x, b.y - ball.y));
  const iPress = pressers[0] === p || pressers[1] === p;
  if (iPress && carrier) {
    // Press the ball, aiming a step ahead of it to cut the dribble off.
    const lead = 0.22;
    p.moveToward(ball.x + ball.vx * lead, ball.y + ball.vy * lead, PHYSICS.sprintSpeed * 0.92, dt);
    // A presser who gets there first wins the ball with a nudge.
    if (p.canReach(ball) && ball.lastTouch !== p.team) {
      const dir = myTeam.attacks;
      ball.strike(dir, (PITCH.y + PITCH.h / 2 - ball.y) / 300, 300, 0, p.team);
      p.kickCooldown = 0.4;
    }
    return;
  }
  const base = slotPosition(myTeam, p.slot, ball);
  const gx = myTeam.attacks === 1 ? PITCH.x : PITCH.x + PITCH.w;
  const goalSide = clamp(base.x + (gx - base.x) * 0.18, PITCH.x + 30, PITCH.x + PITCH.w - 30);
  p.moveToward(goalSide, base.y, speed * 0.9, dt);
}
