/**
 * BUBBLE FIGHTER 2D - 순수 물리, 충돌, 물방울 팡/헬프 상태 로직
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./config.js'));
  } else {
    root.BFLogic = factory(root.BFConfig);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Config) {
  const SAVE_KEY = 'bubble_fighter_2d_stats_v1';

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  function normalize(dx, dy) {
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) return { x: 0, y: 0 };
    return { x: dx / len, y: dy / len };
  }

  /**
   * 원과 사각형(엄폐물) 충돌 판정 및 밀어내기 위치 보정
   */
  function resolveCircleRect(cx, cy, r, rect) {
    const closestX = clamp(cx, rect.x, rect.x + rect.w);
    const closestY = clamp(cy, rect.y, rect.y + rect.h);
    const dx = cx - closestX;
    const dy = cy - closestY;
    const dSq = dx * dx + dy * dy;

    if (dSq >= r * r) {
      return { x: cx, y: cy, hit: false };
    }

    if (dSq < 1e-6) {
      // 원의 중심이 사각형 내부에 들어간 경우 가장 가까운 변으로 탈출
      const left = Math.abs(cx - rect.x);
      const right = Math.abs(rect.x + rect.w - cx);
      const top = Math.abs(cy - rect.y);
      const bottom = Math.abs(rect.y + rect.h - cy);
      const m = Math.min(left, right, top, bottom);
      if (m === left) return { x: rect.x - r, y: cy, hit: true };
      if (m === right) return { x: rect.x + rect.w + r, y: cy, hit: true };
      if (m === top) return { x: cx, y: rect.y - r, hit: true };
      return { x: cx, y: rect.y + rect.h + r, hit: true };
    }

    const d = Math.sqrt(dSq);
    const overlap = r - d;
    return {
      x: cx + (dx / d) * overlap,
      y: cy + (dy / d) * overlap,
      hit: true,
    };
  }

  /**
   * 아레나 경계 + 모든 엄폐물 충돌 해결
   */
  function resolveArenaPosition(x, y, radius, arena) {
    const a = arena || Config.ARENA;
    let nx = clamp(x, a.wallThickness + radius, a.width - a.wallThickness - radius);
    let ny = clamp(y, a.wallThickness + radius, a.height - a.wallThickness - radius);
    for (const obs of a.obstacles) {
      const res = resolveCircleRect(nx, ny, radius, obs);
      nx = res.x;
      ny = res.y;
    }
    return { x: nx, y: ny };
  }

  /**
   * 점이 엄폐물(사각형) 안에 있는지 확인 (탄환 벽 충돌용)
   */
  function pointInRect(px, py, rect) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }

  /**
   * 선분(x1,y1 -> x2,y2)이 사각형과 교차하는지 검사 (AI 시야선 판정)
   */
  function segmentIntersectsRect(x1, y1, x2, y2, rect) {
    let t0 = 0;
    let t1 = 1;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const checks = [
      [-dx, x1 - rect.x],
      [dx, rect.x + rect.w - x1],
      [-dy, y1 - rect.y],
      [dy, rect.y + rect.h - y1],
    ];
    for (const [p, q] of checks) {
      if (Math.abs(p) < 1e-8) {
        if (q < 0) return false;
      } else {
        const r = q / p;
        if (p < 0) {
          if (r > t1) return false;
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return false;
          if (r < t1) t1 = r;
        }
      }
    }
    return t0 <= t1;
  }

  function hasLineOfSight(x1, y1, x2, y2, obstacles) {
    for (const obs of obstacles || Config.ARENA.obstacles) {
      if (segmentIntersectsRect(x1, y1, x2, y2, obs)) return false;
    }
    return true;
  }

  /**
   * 유닛이 피해를 받았을 때 상태 전이 (alive -> bubbled)
   */
  function applyWaterDamage(unit, dmg) {
    if (unit.state !== 'alive') return { trapped: false };
    unit.hp = Math.max(0, unit.hp - dmg);
    if (unit.hp <= 0) {
      unit.state = 'bubbled';
      unit.bubbleTimer = Config.MATCH.bubbleDuration;
      return { trapped: true };
    }
    return { trapped: false };
  }

  /**
   * 물방울에 갇힌 유닛과 다른 유닛이 접촉했을 때 팡(적) 또는 헬프(아군) 처리
   */
  function resolveBubbleContact(actor, target) {
    if (actor.state !== 'alive' || target.state !== 'bubbled') {
      return null;
    }
    if (actor.team === target.team) {
      // 아군 구출 (HELP!)
      target.state = 'alive';
      target.hp = Math.round(Config.UNIT.maxHp * 0.65);
      target.bubbleTimer = 0;
      return 'help';
    }
    // 적 처치 (BANG! 팡!)
    target.state = 'respawning';
    target.respawnTimer = Config.MATCH.respawnDelay;
    target.bubbleTimer = 0;
    return 'bang';
  }

  /**
   * 매치 종료 및 승자 판정
   */
  function checkMatchWinner(blueScore, redScore, timeLeftSec, targetScore = Config.MATCH.targetScore) {
    if (blueScore >= targetScore) return 'blue';
    if (redScore >= targetScore) return 'red';
    if (timeLeftSec <= 0) {
      if (blueScore > redScore) return 'blue';
      if (redScore > blueScore) return 'red';
      return 'draw';
    }
    return null;
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function defaultStats() {
    return { wins: 0, losses: 0, draws: 0, totalBangs: 0, totalHelps: 0 };
  }

  return {
    SAVE_KEY,
    clamp,
    dist,
    normalize,
    resolveCircleRect,
    resolveArenaPosition,
    pointInRect,
    segmentIntersectsRect,
    hasLineOfSight,
    applyWaterDamage,
    resolveBubbleContact,
    checkMatchWinner,
    formatTime,
    defaultStats,
  };
});
