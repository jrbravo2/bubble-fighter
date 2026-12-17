const test = require('node:test');
const assert = require('node:assert/strict');
const Config = require('../js/config.js');
const Logic = require('../js/logic.js');

test('resolveCircleRect pushes colliding circle outside obstacle', () => {
  const rect = { x: 100, y: 100, w: 50, h: 50 };
  const res = Logic.resolveCircleRect(95, 125, 10, rect);
  assert.equal(res.hit, true);
  assert.ok(res.x <= 90 + 1e-6);

  const miss = Logic.resolveCircleRect(50, 50, 10, rect);
  assert.equal(miss.hit, false);
});

test('hasLineOfSight detects obstacles blocking aim', () => {
  const obs = [{ x: 100, y: 80, w: 40, h: 40 }];
  assert.equal(Logic.hasLineOfSight(50, 100, 200, 100, obs), false);
  assert.equal(Logic.hasLineOfSight(50, 40, 200, 40, obs), true);
});

test('applyWaterDamage transitions alive unit to bubbled when HP hits 0', () => {
  const unit = { state: 'alive', hp: 30, bubbleTimer: 0 };
  const r1 = Logic.applyWaterDamage(unit, 15);
  assert.equal(r1.trapped, false);
  assert.equal(unit.state, 'alive');

  const r2 = Logic.applyWaterDamage(unit, 20);
  assert.equal(r2.trapped, true);
  assert.equal(unit.state, 'bubbled');
  assert.equal(unit.bubbleTimer, Config.MATCH.bubbleDuration);
});

test('resolveBubbleContact handles BANG for enemy and HELP for ally', () => {
  const blueActor = { team: 'blue', state: 'alive' };
  const redBubbled = { team: 'red', state: 'bubbled', hp: 0, bubbleTimer: 4 };
  assert.equal(Logic.resolveBubbleContact(blueActor, redBubbled), 'bang');
  assert.equal(redBubbled.state, 'respawning');

  const blueBubbled = { team: 'blue', state: 'bubbled', hp: 0, bubbleTimer: 4 };
  assert.equal(Logic.resolveBubbleContact(blueActor, blueBubbled), 'help');
  assert.equal(blueBubbled.state, 'alive');
  assert.ok(blueBubbled.hp > 0);
});

test('checkMatchWinner evaluates target score and timeout', () => {
  assert.equal(Logic.checkMatchWinner(15, 10, 60), 'blue');
  assert.equal(Logic.checkMatchWinner(8, 15, 60), 'red');
  assert.equal(Logic.checkMatchWinner(10, 9, 0), 'blue');
  assert.equal(Logic.checkMatchWinner(9, 9, 0), 'draw');
  assert.equal(Logic.checkMatchWinner(5, 5, 45), null);
});
