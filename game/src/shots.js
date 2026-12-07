// Senja Kickoff — deterministic staged scenes for the screenshots. Each one
// poses the match from a fixed seed so the same shot always looks the same:
// title, mid-match action, a goal celebration and the full-time result.
import { PITCH, GOAL, MATCH_SECONDS } from './config.js';
import { makeRng, range, clamp } from './random.js';

// Put both teams on their formation spots for a kickoff by `team`.
export function poseKickoff(match, team) {
  const other = 1 - team;
  for (const side of [0, 1]) {
    const t = match.teams[side];
    for (const p of t.players) {
      const pos = match.slotPos(t, p.slot);
      p.reset(pos.x, pos.y);
    }
  }
  match.teams[team].players[4].x = PITCH.x + PITCH.w / 2 - 26 * match.teams[team].attacks;
  match.teams[team].players[4].y = PITCH.y + PITCH.h / 2 + 18;
  match.teams[team].players[3].x = PITCH.x + PITCH.w / 2 - 26 * match.teams[team].attacks;
  match.teams[team].players[3].y = PITCH.y + PITCH.h / 2 - 18;
  match.ball.reset();
  match.carrier = null;
  match.controlled = match.teams[0].players[4];
  void other;
}

// Run the AI against itself for `seconds` of simulated play at a fixed step,
// so a staged scene shows a real passage of play, not a posed diorama.
export function simulate(match, seconds, seed) {
  const rng = makeRng(seed);
  match.rng = rng;
  const dt = 1 / 60;
  const steps = Math.floor(seconds / dt);
  for (let i = 0; i < steps; i++) {
    match.tick(dt, { x: 0, y: 0 }, false, false, false, false);
    if (match.state !== 'play') break;
  }
}

// Title: both teams lined up for kickoff under the lights.
export function stageTitle(match) {
  match.state = 'title';
  match.score = [0, 0];
  match.clock = MATCH_SECONDS;
  match.excitement = 0.35;
  poseKickoff(match, 0);
}

// Mid-match: 1–1 after 37 seconds of real simulated play, ball at the feet
// of the home forward with a defender closing in.
export function stagePlay(match) {
  match.score = [1, 1];
  match.clock = MATCH_SECONDS - 37;
  match.state = 'play';
  poseKickoff(match, 0);
  simulate(match, 9, 7);
  // Nudge the scene into a readable duel: ball with the home forward.
  const fwd = match.teams[0].players[4];
  match.ball.x = fwd.x + 20;
  match.ball.y = fwd.y + 6;
  match.ball.vx = 60;
  match.ball.vy = 10;
  match.ball.lastTouch = 0;
  match.carrier = fwd;
  match.controlled = fwd;
  const presser = match.teams[1].players[3];
  presser.x = fwd.x + 95;
  presser.y = fwd.y - 42;
  match.excitement = 0.45;
}

// A goal: the ball is in the net, the banner is up and the crowd is on its feet.
export function stageGoal(match) {
  match.score = [2, 1];
  match.clock = MATCH_SECONDS - 74;
  match.state = 'goal';
  match.goalTimer = 1.4;
  match.excitement = 1;
  poseKickoff(match, 1);
  // The scorer wheels away; the scorer's mates raise their arms (posed by
  // their stride), the keeper is beaten on the turf near the post.
  const scorer = match.teams[0].players[4];
  scorer.x = PITCH.x + PITCH.w - 260;
  scorer.y = PITCH.y + PITCH.h / 2 - 120;
  scorer.faceX = -1;
  scorer.faceY = 0;
  const keeper = match.teams[1].players[0];
  keeper.x = PITCH.x + PITCH.w - 30;
  keeper.y = PITCH.y + PITCH.h / 2 + 60;
  match.ball.x = PITCH.x + PITCH.w + 4;
  match.ball.y = PITCH.y + PITCH.h / 2 - 24;
  match.ball.vx = 40;
  match.ball.vy = 0;
  match.ball.z = 0;
  match.ball.lastTouch = 0;
  match.carrier = null;
  match.controlled = scorer;
}

// Full time: 3–2 to Senja United, the result banner over a tired pitch.
export function stageEnd(match) {
  match.score = [3, 2];
  match.clock = 0;
  match.state = 'fulltime';
  match.excitement = 0.9;
  poseKickoff(match, 0);
  const rng = makeRng(11);
  for (const side of [0, 1]) {
    for (const p of match.teams[side].players) {
      p.x = clamp(p.x + range(rng, -70, 70), PITCH.x + 30, PITCH.x + PITCH.w - 30);
      p.y = clamp(p.y + range(rng, -60, 60), PITCH.y + 30, PITCH.y + PITCH.h - 30);
    }
  }
  match.ball.x = PITCH.x + PITCH.w / 2 + 90;
  match.ball.y = PITCH.y + PITCH.h / 2 - 40;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.carrier = null;
  match.controlled = match.teams[0].players[4];
}

export const SHOTS = { title: stageTitle, play: stagePlay, goal: stageGoal, end: stageEnd };
export const GOAL_MOUTH = GOAL;
