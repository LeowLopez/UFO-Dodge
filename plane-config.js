// plane-config.js — a nave original (padrão do jogo).
// Quem joga personaliza uma cópia no editor, salva no próprio navegador.

// ── HITBOX ──
var BODY_RADIUS = 18;
var BODY_HIT_CX = 0;
var BODY_HIT_CY = -2;
var SPIKE_R = { x: 21, y: 5 };
var SPIKE_L = { x: -21, y: 5 };
var KILL_RADIUS = 4;

// ── CORPO ──
var PLANE_POLYGON = [
  [0,-30],
  [8,-6],
  [22,4],
  [22,8],
  [6,8],
  [3,13],
  [0,11],
  [-3,13],
  [-6,8],
  [-22,8],
  [-22,4],
  [-8,-6]
];
var PLANE_COLOR_UNARMED = '#007733';
var PLANE_COLOR_ARMED   = '#00cc66';
var PLANE_GLOW_COLOR    = '#00ff88';
var PLANE_GLOW_BLUR     = 12;

// ── COCKPIT ──
var COCKPIT_POLYGON = [
  [0,-22],
  [4,-12],
  [0,-5],
  [-4,-12]
];
var COCKPIT_GLASS_COLOR  = 'rgba(0,20,12,.9)';
var COCKPIT_RIM_COLOR    = 'rgba(0,255,136,0.45)';
var COCKPIT_LINE_COLOR_1 = 'rgba(0,255,136,0.20)';
var COCKPIT_LINE_COLOR_2 = 'rgba(0,255,136,0.30)';
var COCKPIT_LINE_TOP_Y   = -28;
var COCKPIT_LINE_BOT_Y   = 8;
var COCKPIT_WING_Y       = 8;
var COCKPIT_WING_X       = 22;

// ── SPIKES ──
var SPIKE_SHAPE    = 'diamond';
var SPIKE_W        = 5;
var SPIKE_H        = 8;
var SPIKE_ROT      = -1.57080;
var SPIKE_ANCHOR_X = 22;
var SPIKE_ANCHOR_Y = 9;
var SPIKE_COLOR      = '#ffffff';
var SPIKE_GLOW_COLOR = '#ffffff';
var SPIKE_GLOW_BLUR  = 22;
var SPIKE_CORE_COLOR = 'rgba(0,255,160,.8)';

// ── THRUSTER (parâmetros do estilo original) ──
var THRUSTER_CENTER_Y       = 8;
var THRUSTER_INNER_R1       = 11;
var THRUSTER_INNER_R2       = 15;
var THRUSTER_OUTER_R1       = 11;
var THRUSTER_OUTER_R2       = 17;
var THRUSTER_GLOW_COLOR     = '#ff9900';
var THRUSTER_GLOW_BLUR_BASE = 18;
var THRUSTER_GLOW_BLUR_PULSE= 14;