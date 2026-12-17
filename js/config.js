/**
 * BUBBLE FIGHTER 2D - 무기, 맵, 규칙 설정
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BFConfig = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const MATCH = {
    targetScore: 15, // 먼저 15 팡(처치) 달성 시 승리
    durationSec: 180, // 3분 매치
    teamSize: 3, // 3 vs 3
    bubbleDuration: 6.5, // 물방울 상태 유지 시간 (지나면 자동 탈출)
    respawnDelay: 3.0, // 팡 당한 뒤 부활 시간
    bombCooldown: 5.5,
  };

  const ARENA = {
    width: 1400,
    height: 920,
    wallThickness: 28,
    // 대칭형 아레나 엄폐물 (x, y, w, h, kind)
    obstacles: [
      // 중앙 큰 엄폐물 2개
      { x: 640, y: 310, w: 120, h: 90, kind: 'crate' },
      { x: 640, y: 520, w: 120, h: 90, kind: 'crate' },
      // 좌측(블루 진영) 엄폐물
      { x: 260, y: 170, w: 110, h: 70, kind: 'wall' },
      { x: 260, y: 680, w: 110, h: 70, kind: 'wall' },
      { x: 430, y: 390, w: 70, h: 140, kind: 'wall' },
      // 우측(레드 진영) 엄폐물
      { x: 1030, y: 170, w: 110, h: 70, kind: 'wall' },
      { x: 1030, y: 680, w: 110, h: 70, kind: 'wall' },
      { x: 900, y: 390, w: 70, h: 140, kind: 'wall' },
      // 상/하단 측면 작은 박스
      { x: 655, y: 115, w: 90, h: 54, kind: 'crate' },
      { x: 655, y: 751, w: 90, h: 54, kind: 'crate' },
    ],
    spawns: {
      blue: [
        { x: 110, y: 260 },
        { x: 110, y: 460 },
        { x: 110, y: 660 },
      ],
      red: [
        { x: 1290, y: 260 },
        { x: 1290, y: 460 },
        { x: 1290, y: 660 },
      ],
    },
  };

  const UNIT = {
    radius: 17,
    maxHp: 100,
    speed: 235,
    bubbledSpeed: 68,
    rollSpeed: 540,
    rollDuration: 0.22,
    rollCooldown: 2.2,
  };

  const WEAPONS = {
    rifle: {
      id: 'rifle',
      key: '1',
      name: '코튼 라이플',
      shortName: '라이플',
      damage: 19,
      fireRate: 0.16,
      magSize: 24,
      reloadTime: 1.25,
      pellets: 1,
      spread: 0.045,
      speed: 780,
      range: 560,
      bulletRadius: 5,
      color: '#38bdf8',
    },
    shotgun: {
      id: 'shotgun',
      key: '2',
      name: '버스트 샷건',
      shortName: '샷건',
      damage: 18,
      fireRate: 0.68,
      magSize: 6,
      reloadTime: 1.45,
      pellets: 5,
      spread: 0.28,
      speed: 680,
      range: 310,
      bulletRadius: 5.5,
      color: '#0ea5e9',
    },
    sniper: {
      id: 'sniper',
      key: '3',
      name: '스나이퍼 물총',
      shortName: '스나이퍼',
      damage: 66,
      fireRate: 0.92,
      magSize: 5,
      reloadTime: 1.55,
      pellets: 1,
      spread: 0.008,
      speed: 1180,
      range: 860,
      bulletRadius: 4.5,
      color: '#6366f1',
    },
  };

  const WATER_BOMB = {
    radius: 115,
    damage: 58,
    fuseTime: 0.72,
    maxThrowDist: 360,
  };

  return {
    MATCH,
    ARENA,
    UNIT,
    WEAPONS,
    WATER_BOMB,
  };
});
