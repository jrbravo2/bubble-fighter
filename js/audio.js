/**
 * BUBBLE FIGHTER 2D - 부드럽고 경쾌한 물총/물방울 Web Audio 효과음
 */
(function (root) {
  let ctx = null;
  let filter = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = root.AudioContext || root.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1600;
      filter.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(f1, f2, dur, type, vol, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(50, f2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol || 0.06, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(filter);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  root.BFAudio = {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    unlock() {
      ensureCtx();
    },
    shootRifle() {
      tone(520, 290, 0.07, 'sine', 0.05);
    },
    shootShotgun() {
      tone(280, 120, 0.14, 'triangle', 0.08);
      tone(420, 180, 0.1, 'sine', 0.05);
    },
    shootSniper() {
      tone(680, 220, 0.16, 'triangle', 0.07);
    },
    hit() {
      tone(320, 240, 0.05, 'sine', 0.045);
    },
    bubbleTrap() {
      // 뽀글~ 물방울에 갇히는 소리
      tone(280, 560, 0.16, 'sine', 0.075);
      tone(420, 720, 0.14, 'sine', 0.06, 0.08);
    },
    bang() {
      // 팡!! 시원하게 터지는 팝 사운드
      tone(220, 680, 0.08, 'sine', 0.09);
      tone(480, 140, 0.18, 'triangle', 0.095, 0.04);
    },
    help() {
      // 헬프! 경쾌한 구출 화음
      tone(523, 523, 0.1, 'sine', 0.07, 0);
      tone(659, 784, 0.16, 'sine', 0.075, 0.08);
    },
    bomb() {
      // 물폭탄 첨벙!
      tone(190, 75, 0.28, 'triangle', 0.095);
      tone(340, 140, 0.22, 'sine', 0.06, 0.03);
    },
    roll() {
      tone(240, 380, 0.11, 'sine', 0.05);
    },
    reload() {
      tone(360, 480, 0.09, 'sine', 0.045);
    },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
