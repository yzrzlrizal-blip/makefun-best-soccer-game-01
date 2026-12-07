// Senja Kickoff — configuration: pitch, teams, physics and match rules.
// Every number the game uses lives here, so tuning is one file.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch: x 70..1210, y 96..684. Goals sit on the left and right ends.
export const PITCH = { x: 70, y: 96, w: 1140, h: 588 };
export const GOAL = { depth: 18, mouth: 168 };
export const HUD_H = 84;

// A match is one 2-minute half; the clock only runs while the ball is live.
export const MATCH_SECONDS = 120;
export const COUNTDOWN_SECONDS = 3;
export const GOAL_BANNER_SECONDS = 2.6;

export const BALL_R = 9;
export const PLAYER_R = 14;

// Teams: Senja United attack right, Biru Laut attack left. Original names,
// original kits — nothing borrowed from any commercial club or game.
export const TEAMS = [
  {
    id: 0,
    name: 'SENJA UNITED',
    short: 'SEN',
    shirt: '#ff7a1a',
    shorts: '#1c2733',
    socks: '#ff7a1a',
    trim: '#ffffff',
    attacks: 1, // +x
    keeperShirt: '#ffd23e',
  },
  {
    id: 1,
    name: 'BIRU LAUT',
    short: 'BIR',
    shirt: '#1e88e5',
    shorts: '#ffffff',
    socks: '#1e88e5',
    trim: '#ffffff',
    attacks: -1, // -x
    keeperShirt: '#7CFC00',
  },
];

// 5-a-side formation slots, in fractions of the pitch from the team's own
// goal line (u) across (v). The keeper is slot 0; the rest play outfield.
export const FORMATION = [
  { u: 0.04, v: 0.5, role: 'GK' },
  { u: 0.22, v: 0.26, role: 'DF' },
  { u: 0.22, v: 0.74, role: 'DF' },
  { u: 0.44, v: 0.38, role: 'MF' },
  { u: 0.48, v: 0.62, role: 'FW' },
];

export const PHYSICS = {
  playerSpeed: 235, // px/s at full tilt
  sprintSpeed: 325,
  playerAccel: 1900,
  playerFriction: 7.5,
  ballFriction: 0.62, // exponential damping per second on the ground
  ballAirDrag: 0.18,
  gravity: 1500, // px/s^2 on the ball's height
  bounce: 0.62, // wall restitution
  kickPower: 430, // dribble nudge when a player runs into the ball
  passPower: 560,
  shootPower: 780,
  shootLift: 330, // upward velocity of a shot, so a shot rises
  maxBallSpeed: 980,
  staminaMax: 100,
  staminaDrain: 34, // per second of sprinting
  staminaRegen: 22,
  sprintMin: 12, // stamina needed to start a sprint
};

// Crowd: how many dots fill the stands, and how lively they get.
export const CROWD = { count: 640, baseExcite: 0.12 };
