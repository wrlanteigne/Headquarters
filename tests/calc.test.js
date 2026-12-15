// Tests for the money maths in calc.js. Run with: node tests/calc.test.js
// Every number here is made up. No real paycheques or balances belong in this file (the repo is public).
process.env.TZ = 'America/Vancouver';
const assert = require('node:assert/strict');
const path = require('node:path');

// A clock the tests control, so "today" is the same on every run
const RealDate = Date;
function setNow(iso) {
  const fixed = new RealDate(iso).getTime();
  global.Date = class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(fixed); }
    static now() { return fixed; }
  };
}
global.window = {};
require(path.join(__dirname, '..', 'calc.js'));
const C = global.window.HQ_CALC;

let failed = 0, ran = 0;
function test(name, fn) {
  ran++;
  try { fn(); console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n').join('\n       ')); }
}
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.005, (msg || '') + ' expected ' + b + ', got ' + a);
const shift = (date, more) => Object.assign({date, hours: 10, gross_cad: 300, pay_hours: null, extra: null}, more);
const base = (more) => Object.assign({shifts: [], paycheques: [], income: [], costs: [], expenses: [], accounts: [], outreach: [], clients: [], tasks: [], attention: [], invest: null}, more);

// ---------- Pay periods: 14 days, ending on a Sunday, paid the Friday after ----------
setNow('2026-12-10T12:00:00');
test('pay period: last day of a period', () => assert.deepEqual(C.payPeriod('2026-11-15'), {start: '2026-11-02', end: '2026-11-15', pay: '2026-11-20'}));
test('pay period: first day of the next one', () => assert.deepEqual(C.payPeriod('2026-11-16'), {start: '2026-11-16', end: '2026-11-29', pay: '2026-12-04'}));
test('pay period: crosses the new year', () => assert.deepEqual(C.payPeriod('2026-12-31'), {start: '2026-12-28', end: '2027-01-10', pay: '2027-01-15'}));
test('pay period: the day clocks go back (Nov 1, 2026)', () => assert.deepEqual(C.payPeriod('2026-11-01'), {start: '2026-10-19', end: '2026-11-01', pay: '2026-11-06'}));
test('pay period: the day clocks go forward (Mar 14, 2027)', () => assert.deepEqual(C.payPeriod('2027-03-14'), {start: '2027-03-08', end: '2027-03-21', pay: '2027-03-26'}));
test('pay period: every day for two years lands in a 14-day period paid on a Friday', () => {
  const day = 864e5, utc = (s) => RealDate.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  for (let t = utc('2026-10-01'); t < utc('2028-10-01'); t += day) {
    const d = new RealDate(t).toISOString().slice(0, 10), p = C.payPeriod(d);
    assert.ok(p.start <= d && d <= p.end, d + ' is outside ' + p.start + ' to ' + p.end);
    assert.equal((utc(p.end) - utc(p.start)) / day, 13, d + ': period is not 14 days');
    assert.equal((utc(p.pay) - utc(p.end)) / day, 5, d + ': payday is not 5 days after the period ends');
    assert.equal(new RealDate(utc(p.pay)).getUTCDay(), 5, d + ': payday ' + p.pay + ' is not a Friday');
  }
});

// ---------- One made-up December ----------
// One cheque so far: $800 for 40 hours, so take-home is $20 an hour.
const pay = [{paid: '2026-12-04', hours: 40, net_cad: 800, covers_through: '2026-11-29'}];
const shifts = [
  shift('2026-11-20'), shift('2026-11-21'), shift('2026-11-27'), shift('2026-11-28'), // on the Dec 4 cheque
  shift('2026-12-01'),                                               // 10 h
  shift('2026-12-02', {hours: 2, pay_hours: 2, gross_cad: 60, extra: 'Training'}), // 2 h, not a real shift
  shift('2026-12-05', {pay_hours: 20, gross_cad: 600}),              // double time: 10 h worked, 20 h paid
  shift('2026-12-08'),                                               // 10 h
  shift('2026-12-12'),                                               // not worked yet, same pay period
  shift('2026-12-15')                                                // next pay period, paid Jan 1
];
const D = base({
  shifts, paycheques: pay,
  income: [{month: '2026-12', source: 'Etsy', amount_cad: '50.50', passive: true}],
  costs: [{kind: 'business', monthly: 20}],
  accounts: [{type: 'checking', balance_cad: 1500}, {type: 'savings', balance_cad: 2000, goal: 'future'}],
  invest: {total_equity_cad: 500}
});
const out = C.compute(D);

test('take-home rate comes from real cheques', () => near(out.job.nph, 20));
test('next cheque: date, paid hours x rate, and real shifts only', () => {
  assert.equal(out.job.nextPay.date, '2026-12-18');
  near(out.job.nextPay.est, 52 * 20); // 10 + 2 + 20 + 10 + 10 paid hours
  assert.equal(out.job.nextPay.shifts, 4);
});
test('this month so far: the cheque received plus worked, unpaid shifts (never counted twice)', () => near(out.job.net, 800 + 42 * 20));
test('this month projected: adds booked shifts paid this month, leaves out the one paid in January', () => near(out.job.projected, 800 + 52 * 20));
test('money received is kept apart from money still to come', () => { near(out.job.received, 800); near(out.job.net - out.job.received, 42 * 20); });
test('shift counts ignore extras; paid hours include double time', () => {
  assert.equal(out.job.shifts, 3); assert.equal(out.job.hours, 30); assert.equal(out.job.hoursPaid, 42); assert.equal(out.job.upcoming, 2);
});
test('income this month = job + business; passive and business kept apart', () => {
  near(out.thisMonthIncome, 800 + 840 + 50.5); near(out.businessMonth, 50.5); near(out.businessNet, 30.5);
  near(out.goalProgress.find((g) => g.passive).current, 50.5);
});
test('paycheque split adds up to the cheque; Claude Max only comes off the first cheque of a month', () => {
  const row = (name) => out.paySplit.find((r) => r.bucket.startsWith(name));
  assert.deepEqual([row('Switzerland').next, row('TFSA').next, row('Claude').next, row('Spending').next], [624, 156, 0, 260]);   // $1,040 on Dec 18
  assert.deepEqual([row('Switzerland').last, row('TFSA').last, row('Claude').last, row('Spending').last], [480, 120, 155, 45]); // $800 on Dec 4
  assert.equal(624 + 156 + 0 + 260, 1040); assert.equal(480 + 120 + 155 + 45, 800);
});
test('money to move: chequing minus the $750 cap', () => assert.equal(out.sweep.move, 750));
test('savings: goal progress and total with investments', () => {
  assert.equal(out.goals[0].saved, 2000); assert.equal(out.goals[0].left, 13500); assert.equal(out.goals[0].pct, 13); assert.equal(out.savingsTotal, 2500);
});

test('a one-time cost comes off the top of the next cheque, and is held back from the sweep', () => {
  const o = C.compute(Object.assign({}, D, {expenses: [{id: 'e1', type: 'planned', item: 'Gift (one time)', amount_cad: 100, month: '2026-12', from_pay: '2026-12-18'}]}));
  const row = (name) => o.paySplit.find((r) => r.bucket.startsWith(name));
  assert.equal(o.payDeduct, 100);
  assert.deepEqual([row('Switzerland').next, row('TFSA').next, row('Spending').next], [564, 141, 235]); // split of $940
  assert.equal(o.sweep.move, 650);
});
test('money to move is never negative', () => {
  const o = C.compute(Object.assign({}, D, {accounts: [{type: 'checking', balance_cad: 500}]}));
  assert.equal(o.sweep.move, 0);
});

// ---------- Before the first cheque: the tax estimate ----------
test('with no cheques yet, take-home is estimated from the tax tables and stays in a sane range', () => {
  const three = []; // three shifts a week for six weeks
  for (let w = 0; w < 6; w++) ['2026-10-26', '2026-10-28', '2026-10-30'].forEach((d0) => { const d = C.parse(d0); d.setDate(d.getDate() + 7 * w); three.push(shift(C.ymd(d))); });
  const r = C.netRate(three);
  assert.ok(r > 0.75 && r < 0.9, 'take-home share was ' + r);
  const o = C.compute(base({shifts: three}));
  assert.equal(o.job.nph, null);
  assert.ok(o.job.net > 0 && o.job.net < 300 * three.length);
});
test('nothing logged at all: no crash, zeros not NaN', () => {
  const o = C.compute(base());
  assert.equal(o.thisMonthIncome, 0); assert.equal(o.job.net, 0); assert.equal(o.sweep.move, 0);
  assert.ok(Number.isFinite(o.job.nextPay.est));
});

// ---------- The next move on Today ----------
const plan = (ticked) => [['6:00 am', 'Get up'], ['7:30 am', 'School block 1'], ['9:30 am', 'School block 2'], ['12:00 pm', 'School block 3'], ['3:15 pm', 'French'], ['9:30 pm', 'Tick off today']]
  .map(([time, what]) => ({time, what, done: (ticked || []).includes(what)}));
const at = (h, m) => h * 60 + m;
test('next move: before the day starts it is the first step, not yet started', () => {
  const r = C.pickNext(plan(), at(5, 30));
  assert.equal(r.next.what, 'Get up'); assert.equal(r.started, false); assert.equal(r.behind, 0);
});
test('next move: mid-afternoon with nothing ticked it is the step in progress, and it says how many are behind', () => {
  const r = C.pickNext(plan(), at(15, 33));
  assert.equal(r.next.what, 'French'); assert.equal(r.started, true); assert.equal(r.behind, 4);
});
test('next move: ticked steps are skipped and not counted as behind', () => {
  const r = C.pickNext(plan(['Get up', 'School block 1', 'School block 2', 'French']), at(15, 33));
  assert.equal(r.next.what, 'School block 3'); assert.equal(r.behind, 0);
});
test('next move: everything ticked means nothing is next', () => {
  assert.equal(C.pickNext(plan(['Get up', 'School block 1', 'School block 2', 'School block 3', 'French', 'Tick off today']), at(22, 0)).next, null);
});
test('next move: a bedtime after midnight is tomorrow, so it never looks started in the afternoon', () => {
  const night = [{time: '11:00 am', what: 'Get up', done: true}, {time: '3:00 pm–11:00 pm', what: 'Work', done: false}, {time: '1:15 am', what: 'Bed', done: false}];
  const r = C.pickNext(night, at(16, 0));
  assert.equal(r.next.what, 'Work'); assert.equal(r.started, true); assert.equal(r.behind, 0);
});
test('next move: a step with no clock time is still picked when it is first', () => {
  assert.equal(C.pickNext([{time: 'Any time', what: 'Stretch', done: false}], at(9, 0)).next.what, 'Stretch');
});

// The plan timeline and day counts
test('timeline: ticked, missed, now and later are told apart', () => {
  const rows = [{time: '6:00 am', what: 'Get up', done: true}, {time: '7:30 am', what: 'School', done: false}, {time: '3:15 pm', what: 'French', done: false}, {time: '9:30 pm', what: 'Review', done: false}];
  assert.deepEqual(C.planStates(rows, 19 * 60 + 45), ['done', 'missed', 'now', 'later']);
  assert.deepEqual(C.planStates(rows, 5 * 60), ['done', 'now', 'later', 'later']);
});
test('timeline: a step with no clock time is never missed', () => {
  assert.deepEqual(C.planStates([{time: '5:30 am', what: 'Work', done: false}, {time: 'On break', what: 'French', done: false}], 20 * 60), ['now', 'later']);
});
test('days until: counted on the calendar, whatever the time of day', () => {
  setNow('2030-03-06T19:45:00-08:00');
  assert.equal(C.daysUntil('2030-03-14'), 8);
  assert.equal(C.daysUntil('2030-03-06'), 0);
  assert.equal(C.daysUntil('2030-03-05'), -1);
  assert.equal(C.daysUntil('2030-03-11', '2030-03-09'), 2); // across the spring clock change
});

// Simulator: a monthly amount that rises every year
test('grow with a yearly raise: no raise matches the closed form, a raise only adds', () => {
  const a = C.grow(1000, 200, 0.05, 120), b = C.grow(1000, 200, 0.05, 120, 0);
  assert.ok(Math.abs(a - b) < 1e-6);
  assert.ok(C.grow(1000, 200, 0.05, 120, 0.05) > a);
  assert.equal(Math.round(C.grow(0, 100, 0, 24, 0.1)), 1200 + 1320);
});
test('months to a target with a yearly raise', () => {
  assert.equal(C.monthsTo(0, 100, 0, 2520, 0.1), 24);
  assert.equal(C.monthsTo(5000, 100, 0.05, 1000, 0.1), 0);
  assert.equal(C.monthsTo(0, 0, 0, 1000, 0.1), Infinity);
  assert.ok(C.monthsTo(0, 500, 0.05, 1e6, 0.05) < C.monthsTo(0, 500, 0.05, 1e6));
});

// Goals what-if
test('what-if: with no growth it is plain addition', () => assert.equal(C.grow(1000, 100, 0, 12), 2200));
test('what-if: growth compounds monthly', () => assert.ok(Math.abs(C.grow(1000, 0, 0.12, 12) - 1126.83) < 0.01));
test('what-if: months to a target', () => { assert.equal(C.monthsTo(0, 500, 0, 6000), 12); assert.equal(C.monthsTo(5000, 500, 0, 5000), 0); assert.equal(C.monthsTo(100, 0, 0, 1000), Infinity); });
test('what-if: the month found is the first one that reaches the target', () => { const n = C.monthsTo(2000, 300, 0.05, 50000); assert.ok(C.grow(2000, 300, 0.05, n) >= 50000 && C.grow(2000, 300, 0.05, n - 1) < 50000); });

// ---------- Simulator dates and spans (v141) ----------
test('dur: months, years, both', () => {
  assert.equal(C.dur(0), 'this month'); assert.equal(C.dur(1), '1 month'); assert.equal(C.dur(11), '11 months');
  assert.equal(C.dur(12), '1 year'); assert.equal(C.dur(125), '10 years 5 months'); assert.equal(C.dur(Infinity), 'more than 100 years');
});
test('reachDate: counted from this month, across years', () => {
  const now = new RealDate(2026, 11, 11);
  const d = C.reachDate(125, now); assert.equal(d.getFullYear(), 2037); assert.equal(d.getMonth(), 4);
  assert.equal(C.reachDate(1, now).getFullYear(), 2027); assert.equal(C.reachDate(Infinity, now), null);
});
test('reachDate and dur agree: the year shown is now + the span', () => {
  const now = new RealDate(2026, 11, 11);
  for (let m = 0; m < 600; m++) { const d = C.reachDate(m, now); assert.equal((d.getFullYear() - 2026) * 12 + d.getMonth() - 11, m); }
});
test('moveLabel: sooner, later, same, never', () => {
  assert.equal(C.moveLabel(120, 114), '6 months sooner'); assert.equal(C.moveLabel(120, 135), '1 year 3 months later');
  assert.equal(C.moveLabel(120, 120), 'same month'); assert.equal(C.moveLabel(120, Infinity), 'not within 100 years');
  assert.equal(C.moveLabel(Infinity, 300), 'gets you there');
});

// ---------- Project William, Phase A1 (v141): made-up days ----------
test('proposeThree: a shift day with a school task', () => {
  const rows = [{key: 'study1', type: 'study', time: '9:15 am', what: 'School'}, {key: 'rest', type: 'move', time: '1:30 pm', what: 'Rest or walk · 30 min'}, {key: 'pack', time: '2:15 pm', what: 'Pack'}];
  const c = C.proposeThree(rows, 'shiftPM', 'Late: Lesson 4 response');
  assert.equal(c.length, 3); assert.equal(c[0].text, 'Economics · Lesson 4 response'); assert.equal(c[1].text, 'Rest or walk · 30 min'); assert.equal(c[2].at, '2:15 pm');
  assert.ok(c.every((x) => x.status === null));
});
test('proposeThree: a day off with nothing due', () => {
  const c = C.proposeThree([{key: 'study1', type: 'study', time: '7:30 am'}], 'off', '');
  assert.equal(c[0].text, 'Economics · next lesson'); assert.equal(c[1].text, 'Move · 45 min (gym, run or walk)'); assert.equal(c[2].text, 'Three real meals');
});
test('minimumDay: keeps a check-in, drops study when sick', () => {
  assert.equal(C.minimumDay('exhausted', '10:00 pm')[1].area, 'econ');
  assert.equal(C.minimumDay('sick', '10:00 pm')[1].area, 'rest');
  assert.equal(C.minimumDay('', '10:00 pm')[2].text, 'In bed by 10:00 pm');
});
test('reportGap: nothing reported for 4 days triggers the return protocol', () => {
  const days = [{date: '2026-12-01', debrief_at: 'x'}, {date: '2026-12-02', approved_at: 'x'}, {date: '2026-12-04', commitments: [{status: null}]}];
  const g = C.reportGap(days, '2026-12-07');
  assert.equal(g.last, '2026-12-02'); assert.equal(g.missing, 4); assert.equal(g.from, '2026-12-03'); assert.equal(g.to, '2026-12-06'); assert.equal(g.back, true);
});
test('reportGap: yesterday reported, or never used, means no return protocol', () => {
  assert.equal(C.reportGap([{date: '2026-12-06', commitments: [{status: 'done'}]}], '2026-12-07').back, false);
  assert.equal(C.reportGap([], '2026-12-07').back, false);
  assert.equal(C.reportGap([{date: '2026-12-04', debrief_at: 'x'}], '2026-12-07').missing, 2);
});
test('checkinTarget: after midnight it is still last night', () => {
  assert.deepEqual(C.checkinTarget(0, '2026-12-13'), {date: '2026-12-12', when: 'late'});
  assert.deepEqual(C.checkinTarget(20, '2026-12-13'), {date: '2026-12-13', when: 'evening'});
  assert.deepEqual(C.checkinTarget(8, '2027-01-01'), {date: '2026-12-31', when: 'morning'});
  assert.equal(C.checkinTarget(14, '2026-12-13'), null);
});
test('sleepHours: across midnight, same day, bad input', () => {
  assert.equal(C.sleepHours('01:30', '10:00'), 8.5); assert.equal(C.sleepHours('22:15', '06:00'), 7.8); assert.equal(C.sleepHours('', '06:00'), null);
});
test('hardStats: reasons and short nights come only from entries', () => {
  const days = [{date: '2026-12-01', hard_day: true, hard_reason: 'exhausted', bed: '02:00', wake: '07:00'},
    {date: '2026-12-03', hard_day: true, hard_reason: 'exhausted'}, {date: '2026-12-05', hard_day: true, hard_reason: 'schedule', bed: '23:00', wake: '08:00'},
    {date: '2026-12-06', debrief_at: 'x'}];
  const h = C.hardStats(days, '2026-12-07', 30);
  assert.equal(h.hard, 3); assert.deepEqual(h.reasons, {exhausted: 2, schedule: 1}); assert.equal(h.sleepKnown, 2); assert.equal(h.shortNight, 1); assert.equal(h.reported, 1);
});

// ---------- Reminders (v142): made-up days ----------
const RLATE = [{key: 'wake', time: '8:30 am'}, {key: 'study1', type: 'study', time: '9:15 am'}, {key: 'rest', type: 'move', time: '1:30 pm', what: 'Rest or walk'}, {key: 'pack', time: '2:15 pm', what: 'Pack dinner and water'}, {key: 'review', time: '12:45 am'}];
test('clockMin: am, pm, noon, midnight, words', () => {
  assert.equal(C.clockMin('7:30 am'), 450); assert.equal(C.clockMin('12:45 am'), 45); assert.equal(C.clockMin('12:00 pm'), 720); assert.equal(C.clockMin('1:15 am'), 75);
  assert.equal(C.clockMin('Before bed'), null); assert.equal(C.clockMin(''), null);
});
test('buildReminders: a late shift crosses midnight', () => {
  const now = new RealDate(2026, 11, 12, 6, 0).getTime();
  const r = C.buildReminders({date: '2026-12-12', kind: 'shiftPM', rows: RLATE, bed: '1:15 am', now, task: 'Late: Unit 2 review'});
  const by = (k) => r.find((x) => x.kind === k);
  assert.equal(new RealDate(by('checkin').at).getDate(), 13); assert.equal(new RealDate(by('checkin').at).getHours(), 0);
  assert.equal(new RealDate(by('bedtime').at).getDate(), 13); assert.equal(new RealDate(by('bedtime').at).getMinutes(), 30);
  assert.equal(by('study').body, 'Unit 2 review'); assert.equal(new RealDate(by('study').at).getHours(), 9);
  assert.equal(by('morning').ref, '2026-12-12:morning:three'); assert.equal(by('meals').title, 'Pack dinner and water');
  const refs = r.map((x) => x.ref); assert.equal(new Set(refs).size, refs.length); // no duplicates
});
test('buildReminders: done, moved and work-clash items get no reminder; approved days get no morning nudge', () => {
  const now = new RealDate(2026, 11, 12, 6, 0).getTime();
  const day = {approved_at: 'x', commitments: [{area: 'econ', status: 'done'}, {area: 'body', status: 'conflict'}, {area: 'food', status: 'moved'}]};
  const kinds = C.buildReminders({date: '2026-12-12', kind: 'shiftPM', rows: RLATE, bed: '1:15 am', now, day}).map((x) => x.kind);
  assert.deepEqual(kinds.sort(), ['bedtime', 'checkin']);
});
test('buildReminders: categories off, past times dropped, hard day keeps check-in and bedtime', () => {
  const now = new RealDate(2026, 11, 12, 14, 0).getTime();
  const r = C.buildReminders({date: '2026-12-12', kind: 'shiftPM', rows: RLATE, bed: '1:15 am', now, cats: {bedtime: false}});
  assert.ok(!r.some((x) => x.kind === 'bedtime')); assert.ok(!r.some((x) => x.kind === 'study')); assert.ok(r.some((x) => x.kind === 'meals'));
  const h = C.buildReminders({date: '2026-12-12', kind: 'shiftPM', rows: RLATE, bed: '1:15 am', now, day: {hard_day: true}});
  assert.deepEqual(h.map((x) => x.kind).sort(), ['bedtime', 'checkin']);
});
test('buildReminders: detail off hides the text; Sunday adds the weekly review', () => {
  const now = new RealDate(2026, 11, 13, 6, 0).getTime();
  const r = C.buildReminders({date: '2026-12-13', kind: 'off', rows: [{key: 'wake', time: '7:00 am'}, {key: 'review', time: '9:30 pm'}], bed: '10:00 pm', now, detail: false});
  assert.ok(r.every((x) => x.body === '')); assert.ok(r.some((x) => x.kind === 'weekly' && x.url === './?tab=life&sec=review'));
});

// ---------- Training (v144): made-up sessions ----------
const SEQ = ['Upper A', 'Lower A', 'Upper B', 'Lower B'];
test('nextStep: follows the last session logged, wraps round, ignores cardio', () => {
  assert.equal(C.nextStep([], SEQ), 'Upper A');
  assert.equal(C.nextStep([{date: '2026-12-01', kind: 'strength', step: 'Upper A'}, {date: '2026-12-03', kind: 'strength', step: 'Lower A'}, {date: '2026-12-04', kind: 'cardio'}], SEQ), 'Upper B');
  assert.equal(C.nextStep([{date: '2026-12-05', kind: 'strength', step: 'Lower B'}], SEQ), 'Upper A');
});
test('suggest: add weight when every set hits the top, hold otherwise, 10% off after two short sessions', () => {
  const W = (date, sets) => ({date, kind: 'strength', exercises: [{name: 'Smith bench', sets}]});
  assert.equal(C.suggest('Smith bench', 5, 7, 5, []).lb, null);
  assert.equal(C.suggest('Smith bench', 5, 7, 5, [W('2026-12-01', [{lb: 135, reps: 7}, {lb: 135, reps: 7}])]).lb, 140);
  const hold = C.suggest('Smith bench', 5, 7, 5, [W('2026-12-01', [{lb: 135, reps: 7}, {lb: 135, reps: 6}])]); assert.equal(hold.lb, 135); assert.ok(hold.why.includes('7, 6'));
  assert.equal(C.suggest('Smith bench', 5, 7, 5, [W('2026-12-01', [{lb: 150, reps: 4}]), W('2026-12-03', [{lb: 150, reps: 3}])]).lb, 135);
});
test('weekCounts and bodyPlan: early shifts get a run or mobility, a full week stops adding strength', () => {
  const logs = [{date: '2026-12-07', kind: 'strength'}, {date: '2026-12-08', kind: 'cardio'}, {date: '2026-12-06', kind: 'strength'}];
  const wk = C.weekCounts(logs, '2026-12-09'); assert.equal(wk.strength, 1); assert.equal(wk.cardio, 1); assert.equal(wk.from, '2026-12-07');
  assert.equal(C.bodyPlan('shiftAM', 'Upper A', wk).text, 'Run · 20 min easy');
  assert.equal(C.bodyPlan('off', 'Upper A', wk).kind, 'strength');
  assert.equal(C.bodyPlan('off', 'Upper A', {strength: 4, cardio: 2}).text, 'Mobility · 10 min');
  assert.ok(C.bodyPlan('shiftPM', 'Lower B', wk).text.includes('before work'));
});

// ---------- Scheduling around shifts (v145): made-up shifts ----------
test('nightPlan: a day off before an early shift moves bed earlier', () => {
  const n = C.nightPlan({planBed: '10:00 pm', today: null, tomorrow: {start_time: '05:30', end_time: '15:00'}, commute: 2});
  assert.equal(n.wake, '4:48 am'); assert.equal(n.bed, '8:18 pm'); assert.equal(n.hours, 8.5); assert.equal(n.short, false);
});
test('nightPlan: a late shift into an early one is flagged short; bed never before work is over', () => {
  const n = C.nightPlan({planBed: '1:15 am', today: {start_time: '15:00', end_time: '00:30'}, tomorrow: {start_time: '05:30', end_time: '15:00'}, commute: 2});
  assert.equal(n.bed, '1:02 am'); assert.equal(n.wake, '4:48 am'); assert.ok(n.short); assert.equal(n.hours, 3.8);
});
test('nightPlan: no shift tomorrow keeps the plan, a late shift pushes it after work', () => {
  assert.equal(C.nightPlan({planBed: '10:00 pm', commute: 2}).bed, '10:00 pm');
  assert.equal(C.nightPlan({planBed: '1:15 am', today: {start_time: '15:30', end_time: '01:00'}, commute: 2}).bed, '1:32 am');
});
test('recoveryGaps: late then early is flagged, late then late is not', () => {
  const sh = [{date: '2026-12-12', start_time: '15:00', end_time: '00:30'}, {date: '2026-12-13', start_time: '05:30', end_time: '15:00'}, {date: '2026-12-15', start_time: '15:00', end_time: '00:30'}, {date: '2026-12-16', start_time: '15:00', end_time: '00:30'}];
  const g = C.recoveryGaps(sh, '2026-12-11', 7, 2);
  assert.equal(g.length, 1); assert.equal(g[0].to, '2026-12-13'); assert.ok(g[0].hours < 5);
});

test('nightPlan: a late start tomorrow leaves tonight to the plan', () => {
  const n = C.nightPlan({planBed: '10:00 pm', tomorrow: {start_time: '15:00', end_time: '00:30'}, commute: 2});
  assert.equal(n.bed, '10:00 pm'); assert.equal(n.wake, null);
});


test('weekReview: empty week is "not enough recorded", never failure', () => {
  const r = C.weekReview({from: '2026-03-02', to: '2026-03-08', today: '2026-03-08'});
  const st = Object.fromEntries(r.areas.map((a) => [a.id, a.state]));
  assert.equal(r.areas.length, 12);
  ['econ', 'strength', 'cardio', 'mobility', 'food', 'sleep', 'screen', 'income', 'social', 'wellbeing', 'follow'].forEach((k) => assert.equal(st[k], 'none', k));
  assert.equal(st.work, 'info');
  assert.ok(/starting point/.test(r.summary));
  assert.ok(r.priorities.length <= 3 && r.priorities.some((p) => p.id === 'sleep'));
});
test('weekReview: recorded facts, work clashes are not failures, late Economics leads', () => {
  const day = (date, o) => Object.assign({date, debrief_at: date + 'T22:00:00Z'}, o);
  const r = C.weekReview({from: '2026-03-02', to: '2026-03-08', today: '2026-03-08',
    shifts: [{date: '2026-03-03', pay_hours: 9, gross_cad: 100}, {date: '2026-03-04', pay_hours: 9, gross_cad: 100}],
    tasks: [{unit: 'Econ U1', date: '2026-03-01', done: false}, {unit: 'Econ U1', date: '2026-03-03', done: true, done_at: '2026-03-03T20:00:00Z'}],
    workouts: [{date: '2026-02-20', kind: 'strength', step: 'Upper A'}, {date: '2026-03-02', kind: 'strength', step: 'Lower A'}],
    days: [day('2026-03-02', {bed: '23:00', wake: '07:00', energy: 4, commitments: [{area: 'econ', status: 'done'}]}),
      day('2026-03-03', {bed: '00:30', wake: '06:00', energy: 2, commitments: [{area: 'econ', status: 'conflict'}, {area: 'body', status: 'missed'}]}),
      day('2026-03-04', {bed: '23:00', wake: '06:30', energy: 3, commitments: [{area: 'food', status: 'missed'}]})]});
  const by = Object.fromEntries(r.areas.map((a) => [a.id, a]));
  assert.equal(by.work.n, 2); assert.ok(/18 paid hours/.test(by.work.line));
  assert.equal(by.econ.late, 1); assert.equal(by.econ.state, 'ok');
  assert.equal(by.strength.state, 'ok'); assert.equal(by.sleep.n, 3);
  assert.equal(by.follow.conflict, 1); assert.ok(r.obstacles.some((o) => /work clashes, not failures/.test(o)));
  assert.equal(r.priorities[0].id, 'econ');
  assert.ok(r.priorities.length <= 3);
});


test('briefing: late shift, an hour before start', () => {
  const b = C.briefing({today: '2026-03-04', now: 13 * 60 + 45, approved: true, commute: 2,
    shift: {start_time: '15:00', end_time: '00:30'}, lateEcon: 2, lastStrength: '2026-02-26', everCheckedIn: true, checkedInLast3: true,
    commitments: [{area: 'econ', text: 'Economics · Unit 2', at: '10:00 am', status: null}, {area: 'body', text: 'Upper A', at: '6:00 pm', status: null}, {area: 'food', text: 'Big meal by 2 pm', status: 'done'}],
    night: {bed: '1:30 am', bedMin: 90, short: false}});
  const r = Object.fromEntries(b.rows.map((x) => [x.k, x]));
  assert.ok(/Work 3:00 pm–12:30 am/.test(r.today.text)); assert.ok(/Economics/.test(r.today.text));
  assert.ok(/Get ready for work/.test(r.next.text));
  assert.ok(r.behind.items.some((x) => /2 tasks late/.test(x)) && r.behind.items.some((x) => /6 days/.test(x)));
  assert.ok(r.conflicts.items.some((x) => /Upper A at 6:00 pm falls inside your shift/.test(x)));
  assert.ok(r.not.items.length <= 3);
  assert.ok(b.free >= 0 && b.free < 3);
});
test('briefing: day off, nothing logged yet, nothing invented', () => {
  const b = C.briefing({today: '2026-03-07', now: 9 * 60, approved: false, commitments: [{area: 'econ', text: 'Economics · 20 minutes', status: null}]});
  const r = Object.fromEntries(b.rows.map((x) => [x.k, x]));
  assert.ok(/No shift today/.test(r.today.text)); assert.equal(r.next, undefined, 'the three ask to be approved themselves');
  assert.equal(r.behind, undefined); assert.equal(r.conflicts, undefined);
  assert.ok(/not logged|logged yet/.test(r.neglect.text));
  assert.ok(b.free >= 10);
});
test('briefing: hard day keeps it small', () => {
  const b = C.briefing({today: '2026-03-07', now: 9 * 60, approved: true, hard: true, commitments: []});
  const r = Object.fromEntries(b.rows.map((x) => [x.k, x]));
  assert.ok(/hard day/i.test(r.today.text)); assert.equal(r.neglect, undefined); assert.ok(r.not.items[0].startsWith('Catching up'));
});


test('pickExperiences: shifts block slots, disliked ones drop, social wins when wanted', () => {
  const places = [
    {id: 'run', name: 'Run club', slots: [{dow: [2], at: '17:55', min: 60}], social: 3, rec: true, cost: 0, energy: 2, outdoor: true, tags: ['run']},
    {id: 'quiz', name: 'Quiz', slots: [{dow: [3], at: '21:00', min: 120}], social: 3, rec: true, cost: 0, energy: 1, tags: ['games']},
    {id: 'walk', name: 'Walk', window: {from: 480, to: 1200, min: 60}, social: 1, cost: 0, energy: 1, outdoor: true, tags: ['outdoors']},
    {id: 'gone', name: 'Disliked', window: {from: 480, to: 1200}, social: 3, cost: 0, energy: 1}];
  // 2026-03-02 is a Monday; a Tuesday shift 15:00–00:30 blocks the run club
  const r = C.pickExperiences({today: '2026-03-02', nowMin: 600, days: 7, want: 'social', places, commute: 2,
    shifts: [{date: '2026-03-03', start_time: '15:00', end_time: '00:30'}], log: [{id: 'gone', again: false, enjoyed: 1}]});
  const ids = r.picks.map((x) => x.id);
  assert.ok(!ids.includes('gone'));
  assert.ok(!ids.includes('run'), 'the only run-club slot is during a shift');
  assert.equal(r.picks[0].id, 'quiz'); assert.equal(r.picks[0].at, '9:00 pm'); assert.equal(r.picks[0].date, '2026-03-04');
  const r2 = C.pickExperiences({today: '2026-03-02', nowMin: 600, days: 7, want: 'solo', places, shifts: []});
  assert.equal(r2.picks[0].id, 'walk');
});


test('training records: estimated max, records, new records, trend, rest', () => {
  assert.equal(C.e1rm(100, 10), 133); assert.equal(C.e1rm(100, 0), 0); assert.equal(C.e1rm(100, 20), 0);
  const logs = [
    {kind: 'strength', date: '2026-03-01', exercises: [{name: 'Squat', sets: [{lb: 100, reps: 5}, {lb: 100, reps: 4}]}]},
    {kind: 'strength', date: '2026-03-05', exercises: [{name: 'Squat', sets: [{lb: 110, reps: 5}]}, {name: 'Curl', sets: [{lb: 30, reps: 8}]}]},
    {kind: 'cardio', date: '2026-03-06', minutes: 20}];
  const p = C.prs(logs);
  assert.equal(p.Squat.lb, 110); assert.equal(p.Squat.date, '2026-03-05'); assert.equal(p.Squat.sessions, 2); assert.equal(p.Curl.e1, 38);
  assert.deepEqual(C.newPrs(logs, [{name: 'Squat', sets: [{lb: 115, reps: 5}]}, {name: 'Curl', sets: [{lb: 30, reps: 6}]}]).map((x) => x.name), ['Squat']);
  assert.deepEqual(C.newPrs([], [{name: 'Squat', sets: [{lb: 115, reps: 5}]}]), [], 'a first session sets no record to beat');
  assert.deepEqual(C.liftTrend(logs, 'Squat').map((x) => x.e1), [117, 128]);
  assert.equal(C.restSec('3 min'), 180); assert.equal(C.restSec('2–3 min'), 150); assert.equal(C.restSec('90 s'), 90);
});


test('coach: off below 7 check-ins; adapts to repeated misses; work clashes do not count', () => {
  const day = (date, st, shift) => ({date, debrief_at: date + 'T22:00Z', commitments: [{area: 'econ', status: st}]});
  const few = C.coach({today: '2026-03-15', days: [day('2026-03-10', 'missed'), day('2026-03-11', 'missed')]});
  assert.equal(few.ready, false); assert.equal(few.reported, 2);
  const ds = ['01', '02', '03', '04', '05', '06', '07', '08'].map((d, i) => day('2026-03-' + d, i < 3 ? 'missed' : 'done'));
  const shifts = [{date: '2026-03-01'}, {date: '2026-03-02'}, {date: '2026-03-03'}];
  const c = C.coach({today: '2026-03-10', days: ds, shifts});
  assert.equal(c.ready, true); assert.equal(c.area, 'econ'); assert.ok(/before work/.test(c.text)); assert.equal(c.act, 'study');
  const clash = ds.map((d) => ({...d, commitments: d.commitments.map((x) => (x.status === 'missed' ? {...x, status: 'conflict'} : x))}));
  assert.equal(C.coach({today: '2026-03-10', days: clash, shifts}).text, undefined);
});
test('briefing: work this week, free time, screen target, actions', () => {
  const b = C.briefing({today: '2026-03-07', now: 9 * 60, approved: true, commitments: [{area: 'econ', text: 'Economics · 20 minutes', at: '4:00 pm', status: null}],
    work: {n: 3, gross: 900, next: 'Sun 3:00 pm'}, screenTarget: 60, screenYesterday: 95, night: {bed: '11:00 pm', bedMin: 23 * 60}});
  const r = Object.fromEntries(b.rows.map((x) => [x.k, x]));
  assert.equal(r.work, undefined, 'the shift is in What matters, earnings on Money'); assert.equal(r.capacity, undefined, 'room is said once, in free time');
  assert.ok(/From about 5:00 pm until wind-down at 10:15 pm/.test(r.relax.text));
  assert.ok(r.not.items.some((x) => /35 min over your target/.test(x))); assert.equal(r.not.act, 'instead');
  assert.equal(r.today.act, 'study'); assert.equal(r.next, undefined, 'what matters already says it');
});


test('briefing: free time on a late-shift day is the gap before work', () => {
  const b = C.briefing({today: '2026-03-07', now: 9 * 60, approved: true, commute: 2, shift: {start_time: '15:00', end_time: '00:30'},
    commitments: [{area: 'econ', text: 'Economics', at: '10:00 am', status: null}], night: {bed: '1:15 am', bedMin: 75}});
  const r = Object.fromEntries(b.rows.map((x) => [x.k, x]));
  assert.ok(/Before work: about 11:00 am to 2:28 pm/.test(r.relax.text), r.relax.text);
});


test('independence: profit after costs and tax, not revenue', () => {
  const r = C.independence({today: '2026-03-15', taxRate: 25, jobMonthly: 1200,
    revenue: [{date: '2026-03-02', amount: 1000}, {date: '2026-02-10', amount: 400}], costs: [{date: '2026-03-05', amount: 200}]});
  const mar = r.months[5];
  assert.equal(mar.m, '2026-03'); assert.equal(mar.profit, 800); assert.equal(mar.tax, 200); assert.equal(mar.avail, 600);
  assert.equal(r.avg3, Math.round((600 + 300 + 0) / 3)); assert.equal(r.positive, 2); assert.equal(r.stability, 'irregular'); assert.equal(r.share, 25);
  assert.equal(C.independence({today: '2026-03-15'}).stability, 'none');
});
test('opportunity: demand only from logged evidence; next step targets the weak spot', () => {
  const a = C.opportunity({skills: 'yes', conversations: 0, commitments: 0, cost: 50, remote: 'yes', complexity: 'low', tech: true});
  assert.equal(a.factors.find((x) => x.k === 'demand').v, 0); assert.ok(/Talk to 3 more people/.test(a.next));
  const b = C.opportunity({skills: 'yes', conversations: 5, commitments: 1, cost: 50, remote: 'yes', complexity: 'low', price: 100, customers: 5, jobMonthly: 1200});
  assert.equal(b.monthly, 500); assert.equal(b.factors.find((x) => x.k === 'revenue').v, 1); assert.ok(b.score > a.score);
  assert.ok(b.unknown.includes('Your time'));
});


test('briefing: free time never starts in the past', () => {
  const b = C.briefing({today: '2026-03-07', now: 16 * 60, approved: true, commitments: [{area: 'econ', text: 'Economics', at: '7:30 am', status: null}], night: {bed: '10:00 pm', bedMin: 22 * 60}});
  const r = Object.fromEntries(b.rows.map((x) => [x.k, x]));
  assert.ok(/From about 4:00 pm until wind-down at 9:15 pm/.test(r.relax.text), r.relax.text);
});


test('applyEvidence: an activity completes only what it actually satisfies', () => {
  const ua = {area: 'body', text: 'Upper A · about 75 min', status: null};
  assert.deepEqual(C.applyEvidence(ua, {area: 'body', kind: 'mobility'}), {offer: {kind: 'mobility'}});
  assert.equal(C.applyEvidence(ua, {area: 'body', kind: 'strength'}).status, 'done');
  assert.equal(C.applyEvidence({area: 'body', text: 'Mobility or an easy 20-min run'}, {area: 'body', kind: 'cardio'}).status, 'done');
  assert.equal(C.applyEvidence({area: 'body', text: 'Move · 45 min (gym, run or walk)'}, {area: 'body', kind: 'mobility'}).status, 'done');
  assert.equal(C.applyEvidence({area: 'food', text: 'Three real meals'}, {area: 'food', kind: 'meal'}).status, 'partly');
  assert.equal(C.applyEvidence({area: 'food', text: 'Food: cook once (Sheet-pan chicken)'}, {area: 'food', kind: 'meal'}).status, 'done');
  const e = {area: 'econ', text: 'Economics · Scarcity in Action + Response 4', status: null};
  const one = C.applyEvidence(e, {area: 'econ', kind: 'task'}); assert.deepEqual(one, {prog: 1, status: 'partly'});
  assert.deepEqual(C.applyEvidence({...e, ...one}, {area: 'econ', kind: 'task'}), {prog: 2, status: 'done'});
  assert.equal(C.applyEvidence({area: 'econ', text: 'Economics · 20 minutes, one small step'}, {area: 'econ', kind: 'task'}).status, 'done');
  assert.equal(C.applyEvidence({area: 'econ', text: 'Economics · 2 tasks from Unit 3'}, {area: 'econ', kind: 'task'}).status, 'partly');
  assert.equal(C.applyEvidence({area: 'food', text: 'x', status: 'done'}, {area: 'food', kind: 'meal'}), null);
});
test('recoveryAdjust: sleep first, then training load, energy and shifts', () => {
  const T = '2026-03-10';
  assert.equal(C.recoveryAdjust({today: T, shortAhead: true}).level, 'mobility');
  assert.equal(C.recoveryAdjust({today: T, sleepLast: 5.5}).level, 'mobility');
  assert.equal(C.recoveryAdjust({today: T, shortNights: 3}).level, 'mobility');
  assert.equal(C.recoveryAdjust({today: T, strengthDates: ['2026-03-08', '2026-03-09']}).level, 'rest');
  assert.equal(C.recoveryAdjust({today: T, strengthDates: ['2026-03-06', '2026-03-07', '2026-03-09']}).level, 'lighter');
  assert.equal(C.recoveryAdjust({today: T, energy: 2}).level, 'lighter');
  assert.equal(C.recoveryAdjust({today: T, shiftYesterday: 9}).level, 'lighter');
  assert.equal(C.recoveryAdjust({today: T, sleepLast: 8, energy: 4, strengthDates: ['2026-03-08']}).level, 'normal');
});
test('experimentResult: compares before and during; small samples stay unclear', () => {
  const d = (date, st) => ({date, commitments: [{area: 'econ', status: st}]});
  const days = ['01', '02', '03', '04', '05', '06'].map((x) => d('2026-03-' + x, 'missed')).concat(['15', '16', '17', '18', '19', '20'].map((x) => d('2026-03-' + x, 'done')));
  const r = C.experimentResult({area: 'econ', start: '2026-03-15', days: 14}, days, '2026-03-29');
  assert.equal(r.over, true); assert.equal(r.enough, true); assert.equal(r.change, 'better'); assert.equal(r.before.missed, 6);
  const early = C.experimentResult({area: 'econ', start: '2026-03-15', days: 14}, days, '2026-03-17');
  assert.equal(early.over, false); assert.equal(early.enough, false); assert.equal(early.change, 'unclear'); assert.equal(early.day, 3);
});

test('principle of the day: same all day, next one tomorrow, wraps, empty is null', () => {
  const L = ['a', 'b', 'c'];
  const d1 = C.principleOfDay(L, '2026-12-11'), d2 = C.principleOfDay(L, '2026-12-12'), d4 = C.principleOfDay(L, '2026-12-14');
  assert.equal(C.principleOfDay(L, '2026-12-11'), d1); assert.notEqual(d1, d2); assert.equal(d1, d4);
  assert.equal(C.principleOfDay([], '2026-12-11'), null); assert.equal(C.principleOfDay(null, '2026-12-11'), null);
});
test('owner phase: build until consistent revenue, grow after, systemize once the job is replaced', () => {
  assert.equal(C.ownerPhase(0), 0); assert.equal(C.ownerPhase(4), 0); assert.equal(C.ownerPhase(5), 1); assert.equal(C.ownerPhase(6), 1); assert.equal(C.ownerPhase(6, true), 2);
  assert.deepEqual(C.OWNER, ['Build', 'Grow', 'Systemize', 'Acquire', 'Compound']);
});

test('simulator 2.0: matches the old maths with no extras', () => {
  const o = {start: 5000, add: 400, g: 0.06, r: 0};
  assert.ok(Math.abs(C.simAt(o, 240) - C.grow(5000, 400, 0.06, 240)) < 0.01);
  assert.equal(C.simReach(o, 200000), C.monthsTo(5000, 400, 0.06, 200000));
  const o2 = Object.assign({}, o, {r: 0.05});
  assert.ok(Math.abs(C.simAt(o2, 120) - C.grow(5000, 400, 0.06, 120, 0.05)) < 0.01);
});
test('simulator 2.0: business profit, lump sum and today\'s dollars', () => {
  const base = {start: 0, add: 500, g: 0.06};
  const biz = Object.assign({}, base, {biz: 2000, bizAt: 36});
  assert.equal(C.simAt(biz, 36), C.simAt(base, 36), 'business adds nothing before it starts');
  assert.ok(C.simReach(biz, 500000) < C.simReach(base, 500000));
  const lump = Object.assign({}, base, {lump: 100000, lumpAt: 60});
  assert.ok(C.simAt(lump, 61) - C.simAt(base, 61) > 100000, 'the lump sum lands and grows');
  assert.equal(C.simAt(lump, 59), C.simAt(base, 59));
  const real = Object.assign({}, base, {real: true, infl: 0.025});
  assert.ok(C.simAt(real, 240) < C.simAt(base, 240), "today's dollars are smaller");
  assert.ok(Math.abs(C.simRate(real) - (1.06 / 1.025 - 1)) < 1e-12);
  assert.equal(C.simReach({start: 10, add: 0, g: 0}, 5), 0);
  assert.equal(C.simReach({start: 0, add: 0, g: 0}, 5), Infinity);
});
test('simulator 2.0: what it takes, range, what it pays', () => {
  const o = {start: 1000, add: 0, g: 0.05};
  const need = C.simNeed(o, 100000, 120);
  assert.ok(C.simAt(Object.assign({}, o, {add: need}), 120) >= 100000);
  assert.ok(C.simAt(Object.assign({}, o, {add: need - 20}), 120) < 100000, 'rounded up by at most $10');
  assert.equal(C.simNeed({start: 200000, add: 0, g: 0.05}, 100000, 12), 0);
  const r = C.simRange({start: 0, add: 500, g: 0.06}, 300000);
  assert.ok(r.high < r.mid && r.mid < r.low);
  assert.equal(Math.round(C.simPays(1200000)), 4000);
});

test('lab: simRun equals simPath with nothing added, events and pauses work', () => {
  const o = {start: 2000, add: 300, g: 0.06, r: 0.03, biz: 500, bizAt: 24};
  assert.ok(Math.abs(C.simRun(o, 240).slice(-1)[0][1] - C.simAt(o, 240)) < 0.01);
  assert.equal(C.runReach(o, 200000), C.simReach(o, 200000));
  const buy = Object.assign({}, o, {events: [{at: 60, lump: -20000}]});
  assert.ok(C.runReach(buy, 200000) > C.runReach(o, 200000), 'a purchase pushes the date out');
  const short = C.simRun({start: 0, add: 0, g: 0.06, events: [{at: 1, lump: -1000}]}, 120); assert.equal(short.slice(-1)[0][1], -1000, 'a shortfall does not compound'); assert.equal(short.low, -1000);
  const off = Object.assign({}, o, {events: [{at: 12, months: 12, pause: true}]});
  assert.ok(C.simRun(off, 24).slice(-1)[0][1] < C.simRun(o, 24).slice(-1)[0][1]);
  const flat = Object.assign({}, o, {r: 0}), more = Object.assign({}, flat, {events: [{at: 0, add: 200}]});
  assert.ok(Math.abs(C.simRun(more, 120).slice(-1)[0][1] - C.simAt(Object.assign({}, flat, {add: 500}), 120)) < 0.01);
});
test('lab: a crash drops the value, then the trend returns; money added in the dip comes out ahead', () => {
  const o = {start: 100000, add: 0, g: 0.06};
  const c = Object.assign({}, o, {crash: {at: 12, drop: 0.4, rec: 48}});
  const a = C.simRun(o, 120), b = C.simRun(c, 120);
  assert.ok(Math.abs(b[12][1] - a[12][1] * 0.6) < 1);
  assert.ok(Math.abs(b[120][1] - a[120][1]) < 1, 'with nothing added, back on trend after recovery');
  const a2 = C.simRun(Object.assign({}, o, {add: 1000}), 120), b2 = C.simRun(Object.assign({}, c, {add: 1000}), 120);
  assert.ok(b2[120][1] > a2[120][1], 'buying during the dip ends higher');
  assert.ok(b.low < 70000);
});
test('lab: company settles at new ÷ churn, profit after costs', () => {
  const co = {price: 300, cust0: 0, perMonth: 4, churn: 0.04, fixed: 2000, varPct: 0.1};
  assert.equal(C.companyCap(co), 100);
  const r = C.company(co, 600); const last = r[r.length - 1];
  assert.ok(Math.abs(last.cust - 100) < 0.5);
  assert.ok(Math.abs(last.profit - (100 * 300 * 0.9 - 2000)) < 200);
  assert.ok(r[0].profit < 0, 'starts at a loss');
});
test('lab: owner path buys companies once the down payment is saved, and pays the notes', () => {
  const co = {price: 300, cust0: 50, perMonth: 4, churn: 0.04, fixed: 1000, varPct: 0.1};
  const o = {co, keep: 0.5, acqProfit: 60000, mult: 3, down: 0.3, noteRate: 0.08, noteYears: 5, maxCos: 4};
  const r = C.owner(o, 240);
  assert.equal(r.price, 180000); assert.equal(r.down, 54000);
  assert.ok(r.buys.length >= 1 && r.buys.length <= 3);
  assert.ok(r.rows[239].cos <= 4);
  assert.ok(Math.abs(C.loanPay(126000, 0.08, 60) - 2554.8) < 1);
  const none = C.owner(Object.assign({}, o, {acqProfit: 0}), 120); assert.equal(none.buys.length, 0);
  assert.equal(C.firstAt(r.rows, 'cos', 2), r.buys[0]);
});

test('life game: seeded, replayable, four different moves plus steady, ends at freedom or the last year', () => {
  const o = {seed: 42, age: 20, cash: 5000, pay: 2400, costs: 700, job: 300, target: 300000, mean: 0.045, buys: [{name: 'test car', cost: 30000}]};
  const play = () => { let st = C.gameStart(C.gameNew(o)); const picks = []; while (!st.done) { const h = st.hand; picks.push(h[0].id); assert.equal(new Set(h.map((x) => x.id)).size, h.length); assert.equal(h[h.length - 1].id, 'steady'); assert.ok(h.length <= 5); st = C.gameStep(st, h[0].id); } return {st, picks}; };
  const a = play(), b = play();
  assert.deepEqual(a.picks, b.picks); assert.equal(a.st.cash, b.st.cash, 'same seed, same run');
  assert.ok(a.st.done && (a.st.freeAt != null || a.st.year === 30));
  if (a.st.freeAt != null) assert.ok(a.st.cash + a.st.reserve >= 300000);
  const st0 = C.gameStart(C.gameNew(o)); const st1 = C.gameStep(st0, 'trip'); assert.equal(st0.year, 0, 'steps never change the old state'); assert.equal(st1.year, 1);
  assert.ok(st1.log[0].ret >= -0.45 && st1.log[0].ret <= 0.45);
  const [v] = C.rng(1); assert.ok(v >= 0 && v < 1);
});

test('life game 3: real money flow, careers, businesses, setbacks, score and summary', () => {
  const o = {seed: 99, age: 19, cash: 20000, pay: 2400, costs: 600, target: 2000000, mean: 0.045};
  const st = C.gameStart(C.gameNew(o));
  assert.equal(st.v, 3); assert.equal(st.pay, 2400); assert.equal(st.costs, 600);
  // A quiet year saves pay − costs (give or take setbacks and markets)
  const q = C.gameStep(st, 'steady'); assert.ok(Number.isFinite(q.log[0].net));
  // Safety net: three months of costs set aside, setbacks hit it first
  const n1 = C.gameStep(st, 'net'); assert.ok(n1.reserve <= 1800 && n1.reserve >= 0);
  // Apprenticeship: four levels, then the Red Seal pay
  let ap = C.gameStep(st, 'appr'); assert.ok(['apprentice', 'trade'].includes(ap.career.kind)); for (let i = 0; i < 8 && ap.career.kind === 'apprentice'; i++) ap = C.gameStep(Object.assign(ap, {done: false}), 'steady');
  assert.equal(ap.career.kind, 'trade'); assert.ok(ap.path.some((p) => /Red Seal/.test(p)));
  // Burnout when energy runs out
  const b = C.gameStep(Object.assign(JSON.parse(JSON.stringify(st)), {energy: 22}), 'shifts'); assert.ok(b.burnouts >= 1);
  // Buying a company: price from the down payment, a loan, you run it
  const rich = Object.assign(JSON.parse(JSON.stringify(st)), {cash: 100000, skill: 5});
  const bo = C.gameStep(rich, 'buy'); assert.ok(bo.cos === 1); assert.ok(bo.path.some((p) => /Bought a company/.test(p)));
  // Whole runs with every policy: never NaN, meters in range, score adds up, summary tells the story
  for (const pick of [(h) => h[0].id, (h) => h[h.length - 2].id, () => 'steady']) {
    let run = C.gameStart(C.gameNew(o)); while (!run.done) run = C.gameStep(run, pick(run.hand));
    assert.ok(Number.isFinite(run.cash) && Number.isFinite(run.costs) && run.energy >= 0 && run.energy <= 100 && run.people >= 0 && run.skill <= 10);
    const sc = C.gameScore(run); assert.equal(sc.total, sc.parts.reduce((x, p) => x + p[1], 0));
    const sm = C.gameSummary(run); assert.ok(sm.story.length >= 2); assert.equal(sm.moves.reduce((x, m) => x + m[1], 0), run.log.length);
  }
  // Setbacks happen in every run
  for (let s = 1; s <= 10; s++) { let r = C.gameStart(C.gameNew(Object.assign({}, o, {seed: s}))); while (!r.done) r = C.gameStep(r, 'steady'); assert.ok(r.setbacks >= 3); }
});

test('life game v199: student loans at 0%, a way out when money goes backwards, monthly previews, the year in money', () => {
  const o = {seed: 7, age: 19, cash: 1000, reserve: 1500, pay: 2400, costs: 600, target: 2000000, mean: 0.045};
  let st = C.gameStart(C.gameNew(o));
  assert.equal(st.reserve, 1500, 'savings start as the safety net');
  let u = C.gameStep(st, 'uni'); assert.equal(u.career.kind, 'school');
  for (let i = 0; i < 3; i++) u = C.gameStep(Object.assign(u, {done: false}), 'steady');
  assert.ok(u.sloan > 0 && u.debtRate === 0.1, 'tuition goes on the student loan, not 10% debt');
  // In trouble: one card in the hand is a way out
  const broke = C.gameStart(Object.assign(C.gameNew(o), {cash: -8000, home: 'rent', costs: 2600}));
  assert.ok(broke.hand.some((c) => c.rescue || c.id === 'lean' || c.id === 'shifts'), 'a way out is offered');
  // Previews: cutting costs shows the monthly change
  const pv = C.gameStart(C.gameNew(o)); const any = pv.hand.find((c) => c.kept); if (any) assert.equal(any.kept.length, 2);
  assert.equal(C.monthlyKept(C.gameNew(o)), 1800);
  // Consolidating needs a job; the rate drops to 6%
  const cs = Object.assign(C.gameNew(o), {cash: -5000}); const c2 = C.gameStep(cs, 'consol'); assert.equal(c2.debtRate, 0.06);
  // The year's money adds up to what was kept (before markets)
  const y = C.gameStep(C.gameStart(C.gameNew(o)), 'steady'), f = y.log[0].flow; assert.ok(f && f.pay > 0 && f.living === Math.round(y.log[0].costs * 12) || f.living > 0);
});

test('life game v200: entrepreneurship first, a portfolio, offers and exits, burnout rarer', () => {
  const o = {seed: 11, age: 19, cash: 30000, reserve: 2000, pay: 3000, costs: 900, target: 1e12, mean: 0.045};
  // Without a business, one way to start something is always offered
  for (let s = 1; s <= 20; s++) { const h = C.gameStart(C.gameNew(Object.assign({}, o, {seed: s}))).hand; assert.ok(h.some((c) => ['validate', 'bizService', 'bizOnline', 'bizSoftware', 'buy'].includes(c.id))); }
  // Validated businesses start stronger on average
  let a = 0, b = 0; for (let s = 1; s <= 200; s++) { const base = C.gameNew(Object.assign({}, o, {seed: s})); const v = C.gameStep(Object.assign(JSON.parse(JSON.stringify(base)), {validated: true}), 'bizService'); const n = C.gameStep(base, 'bizService'); a += v.biz ? v.biz.profit : 0; b += n.biz ? n.biz.profit : 0; }
  assert.ok(a > b, 'finding customers first helps');
  // With a business, two of the four moves are business moves
  const withBiz = C.gameStart(Object.assign(C.gameNew(o), {biz: {type: 'service', profit: 2500, age: 3, full: false, staff: 0, loan: 0, loanYrs: 0, share: 1}}));
  assert.ok(withBiz.hand.filter((c) => c.biz).length >= 2);
  // Hire a manager: the business becomes a company you own, and you can start the next one
  const big = Object.assign(C.gameNew(o), {biz: {type: 'service', profit: 6000, age: 5, full: true, staff: 2, loan: 0, loanYrs: 0, share: 1, n: 1}, career: {kind: 'none'}, pay: 0});
  const pf = C.gameStep(big, 'portfolio'); assert.equal(pf.biz == null || pf.biz.fresh === true, true); assert.ok(pf.holdings.length >= 0 && pf.path.some((p) => /manager/.test(p)));
  // An offer to buy shows up as a move the next year, and selling counts as an exit
  const off = C.gameStart(Object.assign(C.gameNew(o), {year: 4, offer: {price: 200000, at: 4}, biz: {type: 'service', profit: 4000, age: 4, full: false, staff: 1, loan: 0, loanYrs: 0, share: 1}}));
  assert.ok(off.hand.some((c) => c.id === 'offer'), 'the offer is always shown');
  const ex = C.gameStep(off, 'offer'); assert.equal(ex.exits, 1); assert.ok(ex.cash > 200000);
  // Score and summary count companies and exits
  const sc = C.gameScore(Object.assign(ex, {holdings: [{name: 'x', profit: 3000}]})); assert.ok(sc.parts.some((p) => /Companies/.test(p[0])) && sc.parts.some((p) => /sold/.test(p[0])));
  // Burnout is a risk, not a constant: a steady life rarely burns out
  let burn = 0; for (let s = 1; s <= 50; s++) { let r = C.gameStart(C.gameNew(Object.assign({}, o, {seed: s}))); while (!r.done) r = C.gameStep(r, 'steady'); burn += r.burnouts; }
  assert.ok(burn / 50 < 0.5, 'quiet lives burn out less than once in two runs');
});

test('school pace: weekly need to a target, against the last two weeks', () => {
  const p = C.studyPace(46, ['2026-12-05T10:00:00Z', '2026-11-20', '2026-11-21'], '2027-01-31', '2026-12-14');
  assert.equal(p.days, 48); assert.equal(p.need, Math.ceil(46 / (48 / 7))); assert.equal(p.recent, 1); assert.equal(p.perWeek, 0.5); assert.equal(p.ok, false);
  const q = C.studyPace(6, ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'], '2027-01-31', '2026-12-14');
  assert.equal(q.perWeek, 2); assert.equal(q.ok, true); assert.equal(q.finish, '2027-01-04');
  assert.equal(C.studyPace(0, [], '2027-01-31', '2026-12-14').ok, true);
  assert.equal(C.studyPace(5, [], '2026-12-14', '2026-12-14').need, Infinity);
});
test('company economics: the $20M example', () => {
  const b = C.bizEcon({revenue: 20e6, margin: 0.2, own: 1, dist: 0.5, multiple: 5});
  assert.equal(b.profit, 4e6); assert.equal(b.toYou, 2e6); assert.equal(b.keptCo, 2e6); assert.equal(b.value, 20e6);
  const h = C.bizEcon({revenue: 1e6, margin: 0.1, own: 0.5, dist: 1});
  assert.equal(h.yours, 50000); assert.equal(h.toYou, 50000); assert.equal(h.keptYours, 0);
  assert.equal(C.bizEcon({revenue: 1e6, margin: -0.1, own: 1, dist: 1, multiple: 5}).value, 0, 'a loss is worth nothing here, never negative');
});
test('freedoms: income, capital and operational are separate', () => {
  const f = C.freedoms({lifestyle: 100000, incomeAfterTax: 120000, portfolio: 1e6, wr: 0.04, opsFree: false});
  assert.equal(f.income.ok, true); assert.equal(f.capital.have, 40000); assert.equal(f.capital.need, 2.5e6); assert.equal(f.capital.ok, false); assert.equal(f.operational.ok, false);
  assert.ok(Math.abs(f.income.cover - 1.2) < 1e-9);
});
test('worth: retained profit is not double-counted, liquid kept apart', () => {
  const w = C.worth({equity: 500000, portfolio: 200000, cash: 10000, realEstate: 0, liabilities: 50000});
  assert.equal(w.liquid, 210000); assert.equal(w.locked, 500000); assert.equal(w.total, 660000);
});

// ---------- Level Up (v179) ----------
test('levels: thresholds, ranks and progress', () => {
  assert.equal(C.levelOf(0).level, 1); assert.equal(C.levelOf(149).level, 1); assert.equal(C.levelOf(150).level, 2); assert.equal(C.levelOf(450).level, 3);
  assert.equal(C.levelOf(0).rank, 'Rookie'); assert.equal(C.levelOf(C.lvStart(5)).rank, 'Contender');
  near(C.levelOf(300).pct, 0.5);
});
test('xpEvents: real things earn XP, misses and phone over limit cost a little', () => {
  const E = C.xpEvents({today: '2026-01-07', target: 60,
    workouts: [{date: '2026-01-05', kind: 'strength', step: 'Upper A'}, {date: '2026-01-06', kind: 'cardio', minutes: 20}],
    tasks: [{unit: 'Econ 12', done: true, done_at: '2026-01-05T10:00', title: 'Unit 1'}, {unit: 'Econ 12', done: false}],
    cooked: [{date: '2026-01-05'}], french: [{d: '2026-01-05', m: 30}, {d: '2026-01-05', m: 30}],
    days: [{date: '2026-01-05', debrief_at: 'x', commitments: [{status: 'done'}, {status: 'missed'}, {status: 'conflict'}], bed: '23:00', wake: '07:00', screen_social_min: 40},
           {date: '2026-01-06', screen_social_min: 200}, {date: '2026-01-09', debrief_at: 'x'}]});
  const sum = (d) => E.filter((e) => e.date === d).reduce((t, e) => t + e.xp, 0);
  assert.equal(sum('2026-01-05'), 50 + 30 + 20 + 40 + 10 + 10 - 5 + 15 + 15 + 30 + 100, 'French capped at 40, conflict costs nothing, daily quests + weekly French challenge');
  assert.ok(E.some((e) => e.text === 'Daily quests cleared') && E.some((e) => e.text === 'Weekly challenge: 60 min of French'));
  assert.equal(sum('2026-01-06'), 30 - 10);
  assert.ok(!E.some((e) => e.date > '2026-01-07'), 'nothing from the future');
});
test('xpRun: never drops below the highest level reached', () => {
  const g = (d) => [{date: d, xp: 0, kind: 'body', skill: 'strength', text: 'Lifted'}, {date: d, xp: 0, kind: 'body', text: 'Ran 20 min'}, {date: d, xp: 0, kind: 'brain', text: 'French'}, {date: d, xp: 0, text: 'Checked in'}];
  const ev = [...g('2025-12-30'), ...g('2025-12-31'), {date: '2026-01-01', xp: 160}, {date: '2026-01-02', xp: -50}, {date: '2026-01-03', xp: 20}];
  const r = C.xpRun(ev);
  assert.equal(r.lv.level, 2); assert.equal(r.total, 170, 'the -50 day stops at the level 2 floor (150), then +20');
  assert.deepEqual(r.ups, [{date: '2026-01-01', level: 2}]);
});
test('lifeStats: five bars from 14 days, 0 to 100', () => {
  const S = C.lifeStats({today: '2026-01-14', workouts: [{date: '2026-01-10', kind: 'strength'}, {date: '2025-12-01', kind: 'strength'}], days: [], tasks: [], french: [], cooked: [], explore: []});
  assert.equal(S.length, 5); assert.equal(S[0].v, 12, 'old sessions do not count'); assert.ok(S.every((x) => x.v >= 0 && x.v <= 100));
});
test('liftRanks: tier from estimated max ÷ bodyweight, next tier in pounds', () => {
  const logs = [{date: '2026-01-01', kind: 'strength', exercises: [{name: 'Smith machine bench press', sets: [{lb: 135, reps: 1}]}]}];
  const R = C.liftRanks(logs, 150), b = R.find((x) => x.label === 'Bench');
  assert.equal(b.rank, 'Silver'); assert.equal(b.next.rank, 'Gold'); assert.equal(b.next.lb, 150);
  assert.equal(C.liftRanks(logs, null)[0].rank, 'Unranked');
  assert.equal(R.find((x) => x.label === 'Squat').rank, 'Not lifted yet');
});

test('boss fights: beating a record pays, the first record does not', () => {
  const w = (date, lb) => ({date, kind: 'strength', exercises: [{name: 'Smith machine bench press', sets: [{lb, reps: 5}]}]});
  const o = {workouts: [w('2026-01-01', 100), w('2026-01-03', 100), w('2026-01-05', 110), {date: '2026-01-02', kind: 'cardio', minutes: 20}, {date: '2026-01-04', kind: 'cardio', minutes: 25}], boxing: [{d: '2026-01-01', min: 10}, {d: '2026-01-06', min: 15}]};
  const W = C.bossWins(o);
  assert.deepEqual(W.map((x) => x.date), ['2026-01-04', '2026-01-05', '2026-01-06']);
  assert.equal(C.bosses(o).length, 3);
  assert.equal(C.xpEvents(Object.assign({today: '2026-01-07'}, o)).filter((e) => e.kind === 'boss').length, 3);
});
test('coins and day-off passes: a pass removes that day\'s losses', () => {
  const o = {today: '2026-01-07', target: 60, days: [{date: '2026-01-05', commitments: [{status: 'missed'}], screen_social_min: 200}]};
  assert.equal(C.xpEvents(o).filter((e) => e.xp < 0).length, 2);
  assert.equal(C.xpEvents(Object.assign({passes: ['2026-01-05']}, o)).filter((e) => e.xp < 0).length, 0);
  const c = C.coins([{xp: 55, kind: 'brain', text: 'French 20 min'}, {xp: -10, kind: 'loss', text: 'x'}, {xp: 50, kind: 'body', text: 'Lifted: Upper A', date: '2026-01-01'}, {xp: 30, kind: 'bonus', text: 'Daily quests cleared'}, {xp: 24, kind: 'bonus', text: 'Combo ×1.2'}], [{coins: 3}]);
  assert.equal(c.earned - c.loot, 1 + 2 + 3, '1 a thing, 2 a session, 3 a big one, nothing for losses or combos'); assert.equal(c.left, c.earned - 3);
});
test('skills and boxing rank', () => {
  assert.equal(C.skillOf(49).level, 1); assert.equal(C.skillOf(50).level, 2);
  assert.equal(C.boxRank(0).rank, 'Rookie'); assert.equal(C.boxRank(300).rank, 'Golden Gloves'); assert.equal(C.boxRank(300).next.rank, 'Contender');
  const S = C.skillLevels([{skill: 'boxing', xp: 60}, {skill: 'boxing', xp: -100}]); assert.equal(S.length, 10); assert.equal(S.find((x) => x.id === 'boxing').xp, 0);
});
test('seasons: Season 1 ends 1 February 2027, then one per month; finished seasons pay coins', () => {
  assert.equal(C.seasonOf('2026-12-20').n, 1); assert.equal(C.seasonOf('2027-01-31').to, '2027-02-01');
  assert.equal(C.seasonOf('2027-02-01').n, 2); assert.equal(C.seasonOf('2027-03-15').n, 3); assert.equal(C.seasonOf('2027-03-15').to, '2027-04-01');
  assert.equal(C.seasonTier(600, 30).rank, 'Bronze'); assert.equal(C.seasonTier(400, 30).rank, 'Unranked'); assert.equal(C.seasonTier(1000, 60).rank, 'Bronze');
  const S = C.seasons([{date: '2026-12-15', xp: 600}, {date: '2027-02-03', xp: 100}], '2027-02-10');
  assert.equal(S.current.name.startsWith('Season 2'), true); assert.equal(S.current.xp, 100); assert.equal(S.past.length, 1); assert.equal(S.past[0].rank, 'Unranked', 'S1 is ~48 days, so Bronze needs 800'); assert.equal(S.coins, 0);
});
test('wrap: a month in numbers, levels gained, best day', () => {
  const ev = [{date: '2026-11-30', xp: 100, text: 'Lifted'}, {date: '2026-12-02', xp: 50, text: 'Lifted: Upper A', skill: 'strength', kind: 'body'}, {date: '2026-12-02', xp: 20, text: 'French 20 min', skill: 'french', kind: 'brain'}, {date: '2026-12-05', xp: 150, text: 'Boss defeated: Bench record', skill: 'strength', kind: 'boss'}, {date: '2027-01-01', xp: 10, text: 'Checked in'}];
  const w = C.wrap(ev, '2026-12-01', '2027-01-01', {});
  assert.equal(w.xp, 220); assert.equal(w.lifts, 1); assert.equal(w.frenchMin, 20); assert.deepEqual(w.bosses, ['Bench record']);
  assert.equal(w.levelFrom, 1); assert.equal(w.levelTo, 1, 'XP alone does not pass a level trial'); assert.equal(w.bestDay.date, '2026-12-05'); assert.equal(w.topSkill, 'Strength'); assert.equal(w.activeDays, 2);
});
test('personal goals: pace, lift, weight; reached only on or after the day set; +200 XP', () => {
  const o = {today: '2026-02-01', workouts: [{date: '2026-01-02', kind: 'cardio', minutes: 30, km: 5}, {date: '2026-01-10', kind: 'cardio', minutes: 26, km: 5.2},
    {date: '2026-01-12', kind: 'strength', exercises: [{name: 'Smith machine bench press', sets: [{lb: 150, reps: 6}]}]}], days: [{date: '2026-01-01', weight_kg: 62}, {date: '2026-01-20', weight_kg: 66}]};
  const pace = C.targetStatus({type: 'pace', sec: 300, km: 5, created: '2026-01-01'}, o); assert.equal(pace.date, '2026-01-10'); assert.equal(pace.have, '5:00 /km');
  const lift = C.targetStatus({type: 'lift', lift: 'Bench', lb: 175, created: '2026-01-01'}, o); assert.equal(lift.date, '2026-01-12');
  assert.equal(C.targetStatus({type: 'lift', lift: 'Bench', lb: 175, created: '2026-01-15'}, o).date, null, 'an old record does not count');
  const wt = C.targetStatus({type: 'weight', lb: 145, created: '2026-01-01'}, o); assert.equal(wt.date, '2026-01-20');
  const E = C.xpEvents(Object.assign({targets: [{type: 'pace', sec: 300, km: 5, created: '2026-01-01'}]}, o));
  assert.ok(E.some((e) => e.kind === 'goal' && e.xp === 200)); assert.ok(E.some((e) => /Fastest pace/.test(e.text)));
});
test('run rank by best pace', () => {
  assert.equal(C.runRank([]).rank, 'Not run yet');
  const r = C.runRank([{kind: 'cardio', minutes: 30, km: 5}, {kind: 'cardio', minutes: 10, km: 0.5}]);
  assert.equal(r.rank, 'Silver'); assert.equal(r.have, '6:00 /km'); assert.equal(r.next.rank, 'Gold');
});
test('quick log: one sentence into entries', () => {
  const Q = C.parseQuick('I ran 5k in 28 minutes, boxed 20 min on the bag and I had 3 eggs and a shake. Weighed 141.5 lb. Whoop strain 12.4 recovery 66%');
  const k = (x) => Q.find((q) => q.kind === x);
  assert.deepEqual(k('run'), {kind: 'run', km: 5, min: 28}); assert.equal(k('boxing').min, 20); assert.equal(k('boxing').type, 'Bag');
  assert.equal(k('meal').what, '3 eggs and a shake');
  assert.equal(k('weight').lb, 141.5); assert.equal(k('whoop').strain, 12.4); assert.equal(k('whoop').recovery, 66);
  assert.deepEqual(C.parseQuick('did french for 15 minutes speaking'), [{kind: 'french', min: 15, skill: 'speak'}]);
  assert.equal(C.parseQuick('went to the gym for an hour')[0].min, 60);
  assert.equal(C.parseQuick('hello there').length, 0);
});
test('v183 layers: combo, comeback, whoop sleep score, skin, rope, streak with shield', () => {
  const day = (d) => ({date: d, kind: 'strength', step: 'Upper A'});
  const o = {today: '2026-03-10', workouts: [day('2026-03-01'), day('2026-03-02'), day('2026-03-06')], days: ['2026-03-01', '2026-03-02', '2026-03-06'].map((d) => ({date: d, debrief_at: 'x', commitments: [{status: 'done'}, {status: 'done'}, {status: 'done'}, {status: 'done'}]})),
    whoop: [{d: '2026-03-06', sleep: 85, recovery: 70}], skin: [{d: '2026-03-06'}, {d: '2026-03-06'}], quick: [{d: '2026-03-06', kind: 'rope', min: 15}]};
  const E = C.xpEvents(o), has = (re, d) => E.some((e) => re.test(e.text) && (!d || e.date === d));
  assert.ok(has(/^Combo ×1\.1/, '2026-03-02')); assert.ok(has(/^Comeback/, '2026-03-06')); assert.ok(has(/sleep score 85/)); assert.ok(has(/Skincare \(morning and night\)/));
  assert.ok(E.find((e) => /^Skipping rope/.test(e.text)).xp === 30);
  const st = C.streak({today: '2026-03-04', days: [{date: '2026-03-02', debrief_at: 'x'}, {date: '2026-03-04', debrief_at: 'x'}]});
  assert.equal(st.n, 1); assert.equal(st.shieldable, '2026-03-03', 'a shield can bridge yesterday');
  const st2 = C.streak({today: '2026-03-04', days: [{date: '2026-03-02', debrief_at: 'x'}]}); assert.equal(st2.shieldable, '2026-03-03');
  assert.equal(C.streak({today: '2026-03-04', days: [{date: '2026-03-02', debrief_at: 'x'}], shields: ['2026-03-03']}).n, 2);
  assert.deepEqual(C.parseQuick('did skincare tonight, skipping rope 15 min')[0].kind, 'skin');
  assert.equal(C.parseQuick('skipping rope 15 min')[0].min, 15);
  assert.equal(C.parseQuick('rhr 52, hrv 80, sleep score 88')[0].rhr, 52);
});
test('v183 events are fixed by the date, loot is 25 to 100', () => {
  assert.deepEqual(C.dayEvent('2026-05-05'), C.dayEvent('2026-05-05'));
  let n = 0; for (let i = 1; i <= 28; i++) if (C.dayEvent('2026-02-' + String(i).padStart(2, '0'))) n++; assert.ok(n >= 1 && n <= 10, 'about one day in seven: ' + n);
  const l = C.lootFor({date: '2026-01-01', text: 'x'}); assert.ok(l >= 2 && l <= 5);
});
test('v184: sleep boss, gain pounds, walks, chests', () => {
  const days = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'].map((d, i) => ({date: d, bed: '22:30', wake: '06:45', weight_kg: i === 0 ? 62 : i === 4 ? 63.6 : null}));
  const E = C.xpEvents({today: '2026-03-10', days, quick: [{d: '2026-03-07', kind: 'walk', min: 30}]});
  assert.ok(E.some((e) => /Sleep boss/.test(e.text) && e.xp === 150));
  const g = E.find((e) => /lb on the scale/.test(e.text)); assert.equal(g.xp, 4 * 25, '136.7 → 140.2 lb: 137, 138, 139, 140');
  assert.ok(E.some((e) => e.text === 'Walk 30 min outside'));
  let chests = 0; for (let i = 0; i < 200; i++) if (C.chestFor({kind: 'body', date: '2026-01-01', text: 'x' + i})) chests++; assert.ok(chests > 20 && chests < 70, 'about one in five: ' + chests);
  assert.equal(C.parseQuick('walked 40 minutes')[0].kind, 'walk');
});
test('mind: reading, meditation, journaling', () => {
  const Q = C.parseQuick('read 20 pages of atomic habits, meditated 10 min. journaled');
  assert.deepEqual(Q[0], {kind: 'read', min: null, pages: 20, book: 'atomic habits'}); assert.equal(Q[1].kind, 'meditate'); assert.equal(Q[2].kind, 'journal');
  assert.equal(C.parseQuick('read for 30 minutes')[0].min, 30);
  assert.equal(C.parseQuick('did french reading 15 min')[0].kind, 'french', 'French reading stays French');
  const E = C.xpEvents({today: '2026-01-05', reads: [{d: '2026-01-04', pages: 30, book: 'X'}], mind: [{d: '2026-01-04', kind: 'journal'}]});
  assert.equal(E.find((e) => /^Read/.test(e.text)).xp, 40, 'capped at 40'); assert.ok(E.some((e) => e.text === 'Journaled' && e.skill === 'mind'));
  assert.equal(C.skillLevels(E).find((x) => x.id === 'mind').xp, 50);
});
test('sauna: +15 once a day, 4 a week is a weekly challenge', () => {
  assert.deepEqual(C.parseQuick('sauna 20 min and hot tub').map((q) => q.kind), ['sauna', 'hottub']);
  const q = ['2026-03-02', '2026-03-03', '2026-03-03', '2026-03-05', '2026-03-06'].map((d) => ({d, kind: 'sauna'}));
  const E = C.xpEvents({today: '2026-03-08', quick: q});
  assert.equal(E.filter((e) => e.text === 'Sauna').length, 4, 'one a day'); assert.ok(E.some((e) => e.text === 'Weekly challenge: 4 saunas' && e.date === '2026-03-06'));
});
test('private goal: +15 a kept day, a slip is the biggest loss (-30), a level is never lost', () => {
  const E = C.xpEvents({today: '2026-03-08', privateDays: ['2026-03-02', '2026-03-02', '2026-03-03'], privateSlips: ['2026-03-03']});
  assert.equal(E.filter((e) => e.text === 'Private goal kept').length, 1); assert.equal(E.find((e) => /slipped/.test(e.text)).xp, -30);
  assert.equal(C.coins(E, []).earned - C.coins(E, []).loot, 1, 'a slip takes no coins');
});
test('outside and the quest jackpot', () => {
  assert.equal(C.parseQuick('skied 3 hours')[0].kind, 'outdoor'); assert.equal(C.parseQuick('skied 3 hours')[0].min, 180);
  assert.equal(C.coinFor({xp: 10, kind: 'outside', text: 'Walk 20 min outside'}), 2);
  const days = []; for (let i = 2; i <= 8; i++) days.push('2026-03-0' + i);
  const o = {today: '2026-03-10', days: days.map((d) => ({date: d, debrief_at: 'x'})), quick: days.map((d) => ({d, kind: 'walk'})), french: days.map((d) => ({d, m: 10}))};
  const E = C.xpEvents(o); assert.ok(E.some((e) => /^Quest jackpot/.test(e.text) && e.date === '2026-03-08'));
  assert.equal(C.coinFor(E.find((e) => /^Quest jackpot/.test(e.text))), 15);
});
test('phone-free hours: 5 XP and 1 coin a full hour, up to 6 a day', () => {
  assert.deepEqual(C.parseQuick('phone in another room for 2 hours'), [{kind: 'phonefree', min: 120}]);
  const E = C.xpEvents({today: '2026-03-10', phonefree: [{d: '2026-03-02', min: 90}, {d: '2026-03-02', min: 50}, {d: '2026-03-03', min: 600}]});
  const a = E.find((e) => e.date === '2026-03-02' && e.kind === 'phone'), b = E.find((e) => e.date === '2026-03-03' && e.kind === 'phone');
  assert.equal(a.xp, 10); assert.equal(C.coinFor(a), 2); assert.equal(b.xp, 30); assert.equal(C.coinFor(b), 6);
});
test('level trials: XP alone cannot level up; the trial unlocks it and extra XP banks', () => {
  const sauna = []; for (let i = 1; i <= 28; i++) sauna.push({date: '2026-02-' + String(i).padStart(2, '0'), xp: 50, kind: 'health', text: 'Sauna'});
  const r = C.xpRun(sauna); assert.equal(r.lv.level, 1, 'only saunas: stuck at level 1'); assert.ok(r.lv.ready); assert.equal(r.lv.banked, 1400 - 150);
  const mix = sauna.concat([{date: '2026-03-01', xp: 0, kind: 'body', skill: 'strength', text: 'Lifted'}, {date: '2026-03-02', xp: 0, kind: 'body', skill: 'strength', text: 'Lifted'}, {date: '2026-03-02', xp: 0, kind: 'body', text: 'Boxed 20 min'}, {date: '2026-03-03', xp: 0, kind: 'brain', text: 'French 10 min'}, {date: '2026-03-04', xp: 0, kind: 'brain', text: 'Read 10 min'}, {date: '2026-03-04', xp: 0, text: 'Checked in'}, {date: '2026-03-05', xp: 0, text: 'Checked in'}]);
  const m = C.xpRun(mix); assert.equal(m.lv.level, 2, 'one level per finished trial'); assert.equal(m.ups[0].date, '2026-03-05');
  assert.equal(C.trialFor(5).find((x) => x.id === 'lift').need, 3);
});
test('level trials ease on work weeks: 3 shifts take 1 off each target, never below 1', () => {
  const ev = [{date: '2026-04-01', xp: 900, text: 'x'}];
  for (let i = 1; i <= 6; i++) ev.push({date: '2026-04-0' + i, xp: 0, kind: 'work', text: 'Worked a shift'});
  ev.push({date: '2026-04-07', xp: 0, kind: 'body', skill: 'strength', text: 'Lifted'}, {date: '2026-04-07', xp: 0, kind: 'body', text: 'Ran 20 min'}, {date: '2026-04-07', xp: 0, kind: 'brain', text: 'French 10 min'}, {date: '2026-04-07', xp: 0, text: 'Checked in'});
  const r = C.xpRun(ev); assert.equal(r.lv.level, 2, 'a heavy work week: one of each is enough');
});
console.log('\n' + (ran - failed) + ' of ' + ran + ' passed');
process.exit(failed ? 1 : 0);
