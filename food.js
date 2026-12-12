// Food (Project William Phase B, v146): learn to cook and eat enough, not count calories.
// A beginner recipe library (quantities, steps, times, estimates per serving, storage, cheaper swaps, the skill each one
// teaches), what to eat by the shape of the day, a week of cooking with one grocery list, "cook with what I have",
// a skills ladder, and recipes of his own. Protein target 110–135 g a day (provisional). No calorie target is set:
// kcal figures are estimates to learn portion sizes, not a goal. Kept out on purpose: honey, bread, Greek or plain yogurt.
// State lives in settings.food: {pantry: [ids], cooked: [{id, date}], saved: [ids], custom: [recipes], week: [ids]}.
(function () {
  'use strict';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el('button', cls || 'btn', label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const K = () => window.HQ_CALC;
  let ctx = null, view = 'today', filter = 'all';

  // Ingredients: id → [name, shop section]
  const ING = {
    oats: ['Rolled oats', 'Pantry'], milk: ['Milk (2%)', 'Dairy'], whey: ['Protein powder', 'Pantry'], banana: ['Bananas', 'Produce'], pb: ['Peanut butter', 'Pantry'],
    eggs: ['Eggs', 'Dairy'], cheddar: ['Cheddar cheese', 'Dairy'], bagel: ['Bagels', 'Bakery'], creamch: ['Cream cheese', 'Dairy'], fyog: ['Flavoured yogurt cups', 'Dairy'],
    thighs: ['Chicken thighs, boneless', 'Meat'], breast: ['Chicken breasts', 'Meat'], beef: ['Lean ground beef', 'Meat'], turkey: ['Ground turkey', 'Meat'], ham: ['Cooked ham, diced', 'Meat'],
    salmon: ['Salmon fillets (frozen is fine)', 'Frozen'], tuna: ['Canned tuna', 'Pantry'], potatoes: ['Potatoes', 'Produce'], broccoli: ['Broccoli', 'Produce'], onion: ['Onions', 'Produce'],
    garlic: ['Garlic powder', 'Spices'], paprika: ['Paprika', 'Spices'], chili: ['Chili powder', 'Spices'], cumin: ['Ground cumin', 'Spices'], salt: ['Salt and pepper', 'Spices'],
    oil: ['Olive or vegetable oil', 'Pantry'], rice: ['Rice (white)', 'Pantry'], pasta: ['Pasta', 'Pantry'], soy: ['Soy sauce', 'Pantry'], salsa: ['Salsa', 'Pantry'],
    kidney: ['Canned kidney beans', 'Pantry'], black: ['Canned black beans', 'Pantry'], tomatoes: ['Canned diced tomatoes', 'Pantry'], tsauce: ['Tomato pasta sauce', 'Pantry'],
    frozveg: ['Frozen mixed vegetables', 'Frozen'], peas: ['Frozen peas', 'Frozen'], greenbeans: ['Frozen green beans', 'Frozen'], spinach: ['Spinach', 'Produce'], pepper: ['Bell peppers', 'Produce'], lemon: ['Lemons', 'Produce']
  };
  const SECTIONS = ['Produce', 'Meat', 'Dairy', 'Bakery', 'Frozen', 'Pantry', 'Spices'];

  // Recipes: per-serving estimates (±15%), times in minutes. level 1 = first week, 2 = once level 1 feels easy.
  const R = [
    {id: 'oats', name: 'Protein overnight oats', level: 1, tags: ['breakfast', 'prep-night', 'quick'], serves: 1, prep: 5, cook: 0, protein: 45, kcal: 750,
      ing: [['oats', 80, 'g'], ['milk', 250, 'ml'], ['whey', 1, 'scoop'], ['banana', 1, ''], ['pb', 1, 'tbsp']],
      steps: ['In a jar or container, stir the oats, protein powder and milk until there are no dry lumps.', 'Slice half the banana on top; save the rest for the morning.', 'Lid on, into the fridge overnight (at least 4 hours).', 'In the morning: stir, add the peanut butter and the rest of the banana. Eat cold, or 90 seconds in the microwave.'],
      store: 'Fridge up to 2 days. Make two at once before back-to-back early shifts.', swaps: ['No protein powder: add 2 hard-boiled eggs on the side.', 'Frozen berries instead of banana.'], skill: 'Prepping the night before'},
    {id: 'eggbagel', name: 'Cheesy scrambled eggs on a bagel', level: 1, tags: ['breakfast', 'quick'], serves: 1, prep: 2, cook: 6, protein: 41, kcal: 690,
      ing: [['eggs', 4, ''], ['cheddar', 30, 'g'], ['bagel', 1, ''], ['oil', 1, 'tsp'], ['salt', 1, 'pinch']],
      steps: ['Crack the eggs into a bowl, add a pinch of salt and pepper, beat with a fork until one colour.', 'Toast the bagel.', 'Non-stick pan on medium-low with the oil. Pour in the eggs.', 'Wait 20 seconds, then push the eggs slowly from the edges to the middle with a spatula. Repeat.', 'When they are still a little wet, take the pan off the heat, add the grated cheese and stir: they finish cooking in the pan.', 'Pile onto the bagel.'],
      store: 'Eat fresh.', swaps: ['Add a handful of spinach in the last minute.', 'Cream cheese on the bagel instead of cheddar in the eggs.'], skill: 'Low heat: soft eggs, never rubbery'},
    {id: 'boiledbagel', name: 'Grab-and-go: bagel, cream cheese, 2 boiled eggs, yogurt', level: 1, tags: ['breakfast', 'quick', 'portable'], serves: 1, prep: 3, cook: 0, protein: 28, kcal: 620,
      ing: [['bagel', 1, ''], ['creamch', 2, 'tbsp'], ['eggs', 2, ''], ['fyog', 1, 'cup']],
      steps: ['Boil eggs ahead (see Hard-boiled eggs below): keep 6–8 in the fridge.', 'Toast the bagel and spread the cream cheese.', 'Peel 2 eggs. Bag everything with the yogurt cup.'],
      store: 'Boiled eggs: fridge up to 7 days in their shells.', swaps: ['Cheese string instead of the yogurt.'], skill: 'Batch hard-boiled eggs: 9 minutes in boiling water, then cold water'},
    {id: 'sheetpan', name: 'Sheet-pan chicken thighs, potatoes and broccoli', level: 1, tags: ['batch', 'dinner'], serves: 4, prep: 15, cook: 35, protein: 52, kcal: 670,
      ing: [['thighs', 1000, 'g'], ['potatoes', 1000, 'g'], ['broccoli', 2, 'heads'], ['oil', 3, 'tbsp'], ['garlic', 2, 'tsp'], ['paprika', 2, 'tsp'], ['salt', 1, 'tsp']],
      steps: ['Oven to 220 °C (425 °F). Line two trays with foil or parchment.', 'Cut the potatoes into 2–3 cm chunks. Toss with 1½ tbsp oil, salt and half the spices on one tray. Into the oven for 10 minutes.', 'Toss the chicken with the rest of the oil and spices on the second tray.', 'Add the chicken tray to the oven. Cut the broccoli into small trees.', 'After 15 more minutes, add the broccoli to the potato tray.', 'Cook 10–15 minutes more, until the chicken reaches 74 °C (165 °F) inside, or the juices run clear when cut at the thickest part.', 'Split into 4 containers.'],
      store: 'Fridge 3–4 days. Reheat 2 minutes in the microwave until steaming.', swaps: ['Thighs are cheaper and harder to dry out than breasts.', 'Frozen broccoli works: add it straight from frozen for the last 15 minutes.', 'Sweet potatoes instead of potatoes.'], skill: 'Using the oven, cooking chicken safely'},
    {id: 'bowls', name: 'Chicken, rice and veg bowls', level: 1, tags: ['batch', 'portable', 'dinner'], serves: 4, prep: 10, cook: 25, protein: 57, kcal: 710,
      ing: [['breast', 800, 'g'], ['rice', 370, 'g'], ['frozveg', 600, 'g'], ['soy', 4, 'tbsp'], ['oil', 1, 'tbsp'], ['garlic', 1, 'tsp']],
      steps: ['Rinse the rice in a sieve until the water runs clearer. Into a pot with 1.5 times as much water (about 560 ml). Bring to a boil, lid on, lowest heat, 15 minutes. Off the heat, 5 minutes with the lid still on. Don’t lift it.', 'Meanwhile cut the chicken into bite-size pieces. Season with garlic powder, salt and pepper.', 'Large pan, medium-high, oil. Cook the chicken 6–8 minutes, turning, until no pink is left inside.', 'Add the frozen vegetables and soy sauce, 4–5 minutes until hot.', 'Fluff the rice with a fork and split everything into 4 containers.'],
      store: 'Fridge 3–4 days. Cool rice within an hour of cooking and keep it cold: reheat until steaming.', swaps: ['Thighs instead of breasts.', 'Salsa instead of soy sauce for a different taste.'], skill: 'Cooking rice without a rice cooker'},
    {id: 'chili', name: 'Beef and bean chili', level: 2, tags: ['batch', 'dinner', 'freezer'], serves: 5, prep: 10, cook: 35, protein: 45, kcal: 540,
      ing: [['beef', 900, 'g'], ['kidney', 2, 'cans'], ['tomatoes', 2, 'cans'], ['onion', 1, ''], ['chili', 2, 'tbsp'], ['cumin', 1, 'tsp'], ['oil', 1, 'tbsp'], ['salt', 1, 'tsp']],
      steps: ['Dice the onion. Large pot, medium heat, oil, onion for 5 minutes until soft.', 'Add the beef. Break it up with a spoon and cook 8 minutes until no pink is left. Pour off most of the fat if there is a lot.', 'Add the spices and stir 1 minute.', 'Add the tomatoes and the drained, rinsed beans. Bring to a bubble, then low heat, lid half on, 20 minutes, stirring now and then.', 'Taste: more salt or chili if you want. Split into 5 containers.'],
      store: 'Fridge 4 days, freezer 3 months. Thaw in the fridge overnight.', swaps: ['Ground turkey instead of beef.', 'Black beans instead of kidney beans.', 'Serve over rice or a baked potato.'], skill: 'One-pot cooking, browning meat'},
    {id: 'tunapasta', name: 'Tuna, pea and tomato pasta', level: 1, tags: ['quick', 'dinner'], serves: 2, prep: 3, cook: 12, protein: 47, kcal: 630,
      ing: [['pasta', 200, 'g'], ['tuna', 2, 'cans'], ['peas', 150, 'g'], ['tsauce', 1, 'cup'], ['salt', 1, 'pinch']],
      steps: ['Big pot of water with a good pinch of salt. When it boils, add the pasta and cook for the time on the box.', 'For the last 2 minutes, add the frozen peas to the same pot.', 'Drain. Back into the pot with the drained tuna and the sauce. Stir over low heat for 1–2 minutes.'],
      store: 'Second serving: fridge 2 days.', swaps: ['Canned salmon or chicken instead of tuna.', 'Any shape of pasta.'], skill: 'Boiling pasta'},
    {id: 'muffins', name: 'Egg muffins (12)', level: 1, tags: ['batch', 'portable', 'breakfast', 'freezer'], serves: 4, prep: 10, cook: 22, protein: 31, kcal: 380,
      ing: [['eggs', 12, ''], ['ham', 150, 'g'], ['cheddar', 100, 'g'], ['spinach', 2, 'handfuls'], ['pepper', 1, ''], ['oil', 1, 'tsp'], ['salt', 1, 'pinch']],
      steps: ['Oven to 180 °C (350 °F). Grease a 12-cup muffin tin with oil.', 'Dice the pepper, chop the spinach, grate the cheese.', 'Beat the eggs with salt and pepper in a big bowl. Stir in everything else.', 'Fill the 12 cups about three-quarters full.', 'Bake 20–22 minutes, until set in the middle. Cool 5 minutes before lifting out.'],
      store: 'Fridge 4 days, freezer 2 months. Microwave 40–60 seconds. Three is one serving.', swaps: ['Leftover cooked chicken instead of ham.', 'Any vegetables you have.'], skill: 'Baking, batch breakfasts'},
    {id: 'shake', name: 'Peanut butter banana shake', level: 1, tags: ['snack', 'quick', 'portable'], serves: 1, prep: 3, cook: 0, protein: 42, kcal: 520,
      ing: [['milk', 400, 'ml'], ['whey', 1, 'scoop'], ['banana', 1, ''], ['pb', 1, 'tbsp']],
      steps: ['Everything into a blender, 30 seconds. No blender: a shaker bottle with a mashed banana works.'],
      store: 'Drink within a few hours; keep cold.', swaps: ['Oats (40 g) in the blender for a meal.'], skill: 'Easy calories after work'},
    {id: 'taco', name: 'Turkey taco rice bowls', level: 2, tags: ['batch', 'portable', 'dinner'], serves: 4, prep: 10, cook: 25, protein: 58, kcal: 820,
      ing: [['turkey', 900, 'g'], ['rice', 300, 'g'], ['black', 1, 'can'], ['salsa', 1, 'cup'], ['cheddar', 80, 'g'], ['chili', 1, 'tbsp'], ['cumin', 1, 'tsp'], ['oil', 1, 'tbsp']],
      steps: ['Cook the rice as in the chicken bowls.', 'Pan, medium-high, oil. Cook the turkey 8 minutes, breaking it up, until no pink.', 'Add the spices and the drained beans, 2 minutes.', 'Split rice and turkey into 4 containers. Salsa and cheese on top.'],
      store: 'Fridge 4 days.', swaps: ['Beef instead of turkey.', 'Frozen corn in with the beans.'], skill: 'Seasoning with spices'},
    {id: 'salmon', name: 'Oven salmon, rice and green beans', level: 2, tags: ['dinner'], serves: 2, prep: 5, cook: 20, protein: 37, kcal: 670,
      ing: [['salmon', 2, 'fillets'], ['rice', 150, 'g'], ['greenbeans', 300, 'g'], ['lemon', 1, ''], ['oil', 1, 'tbsp'], ['salt', 1, 'pinch']],
      steps: ['Start the rice (as in the chicken bowls, with 225 ml water).', 'Oven to 200 °C (400 °F). Salmon on a lined tray, skin down, oil, salt, pepper, lemon slices on top.', 'Green beans on the same tray around the fish.', 'Bake 12–15 minutes (from frozen: 20–25) until the salmon flakes easily with a fork.'],
      store: 'Fridge 2 days. Good cold on rice.', swaps: ['Any white fish fillet, often cheaper.', 'Frozen broccoli instead of beans.'], skill: 'Cooking fish so it isn’t dry'}
  ];
  const SKILLS = [
    [1, 'Hard-boiled eggs in a batch', ['boiledbagel']], [1, 'Soft scrambled eggs', ['eggbagel']], [1, 'Prepping breakfast the night before', ['oats']], [1, 'Boiling pasta', ['tunapasta']],
    [1, 'Cooking rice in a pot', ['bowls']], [1, 'The oven and safe chicken', ['sheetpan']], [1, 'A batch breakfast', ['muffins']],
    [2, 'One-pot cooking', ['chili']], [2, 'Seasoning with spices', ['taco']], [2, 'Fish that isn’t dry', ['salmon']]
  ];
  // What to eat by the shape of the day: [slot, when, recipe ids to choose from, note]
  const DAYS = {
    shiftAM: [['Breakfast', 'Before you leave (4:50)', ['oats', 'boiledbagel'], 'Made last night: grab it from the fridge.'], ['Work lunch', 'Break', ['bowls', 'muffins', 'sheetpan'], 'Packed last night.'], ['After work', 'Around 3:30', ['shake'], 'Easy protein before anything else.'], ['Dinner', 'Early evening', ['tunapasta', 'sheetpan', 'chili'], 'Then pack tomorrow’s food if you work again.']],
    shiftPM: [['Breakfast', 'When you get up', ['eggbagel', 'oats'], ''], ['Big meal', 'By 2:00, before work', ['chili', 'sheetpan', 'bowls', 'taco'], 'The day’s main meal: eat a full portion.'], ['At work', 'Dinner break', ['bowls', 'muffins', 'taco'], 'Packed. Bring water.'], ['After work', 'Small, before bed', ['shake'], 'Only if hungry.']],
    shift: [['Breakfast', 'Before work', ['oats', 'boiledbagel'], ''], ['At work', 'Break', ['bowls', 'muffins'], 'Packed.'], ['Dinner', 'After work', ['sheetpan', 'chili', 'tunapasta'], '']],
    off: [['Breakfast', 'Morning', ['eggbagel', 'oats'], ''], ['Lunch', 'Midday', ['bowls', 'tunapasta', 'chili'], 'Leftovers count.'], ['Cook once', '45–60 minutes', ['sheetpan', 'chili', 'bowls', 'muffins', 'taco'], 'One batch feeds 3–4 meals this week. That’s the whole job today.'], ['Dinner', 'Evening', ['sheetpan', 'salmon', 'tunapasta'], '']]
  };
  DAYS.late = DAYS.off;

  const today = () => K().ymd(new Date());
  const state = () => { const s = ((ctx && ctx.D.settings) || []).find((x) => x.key === 'food'); return Object.assign({pantry: [], cooked: [], saved: [], custom: [], week: []}, (s && s.value) || {}); };
  const all = () => R.concat(state().custom || []);
  const byId = (id) => all().find((r) => r.id === id);
  async function save(patch, msg) {
    const D = ctx.D, v = Object.assign(state(), patch), s = D.settings.find((x) => x.key === 'food'), before = s ? s.value : null;
    if (s) s.value = v; else D.settings.push({key: 'food', value: v});
    draw();
    const {error} = await ctx.sb.from('settings').upsert({user_id: ctx.user.id, key: 'food', value: v}, {onConflict: 'user_id,key'});
    if (error) { if (s) s.value = before; ctx.toast('Not saved: ' + error.message); draw(); return; }
    if (msg) ctx.toast(msg);
  }
  const cookedN = (id) => state().cooked.filter((c) => c.id === id).length;
  const level = () => { const l1 = R.filter((r) => r.level === 1 && cookedN(r.id)).length; return l1 >= 3 ? 2 : 1; };
  const PLURAL = {scoop: 'scoops', can: 'cans', fillet: 'fillets', cup: 'cups', handful: 'handfuls', head: 'heads'};
  const qtyFmt = (q, u, mult) => { const v = Math.round(q * mult * 10) / 10; const unit = v > 1 && PLURAL[u] ? PLURAL[u] : u; return (v % 1 ? v.toFixed(1) : v) + (unit ? ' ' + unit : ''); };
  const STAPLES = ['oil', 'salt', 'garlic', 'paprika', 'chili', 'cumin', 'soy'];

  // ---------- a recipe ----------

  // ---------- Cook along (v159): one step at a time, full screen, timers from the step's own words ----------
  let cookUI = null, cookTick = null, cookWake = null;
  const stepTime = (t) => { const m = /(\d+)(?:\s*[–-]\s*(\d+))?\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/i.exec(t || ''); if (!m) return null; const n = m[2] ? +m[2] : +m[1]; return /^s/i.test(m[3]) ? n : /^h/i.test(m[3]) ? n * 3600 : n * 60; };
  function cookMode(r, mult) {
    if (cookUI) cookUI.remove();
    const st = {i: -1, end: null}, steps = r.steps || [];
    cookUI = el('div', 'wk-mode ck'); cookUI.setAttribute('role', 'dialog'); cookUI.setAttribute('aria-label', 'Cooking: ' + r.name);
    document.body.append(cookUI); document.body.classList.add('wk-on');
    try { if ('wakeLock' in navigator) navigator.wakeLock.request('screen').then((l) => { cookWake = l; }).catch(() => {}); } catch (e) { /* no wake lock */ }
    const close = () => { clearInterval(cookTick); try { if (cookWake) cookWake.release(); } catch (e) { /* none */ } cookWake = null; cookUI.remove(); cookUI = null; document.body.classList.remove('wk-on'); };
    const paint = () => {
      const top = el('header', 'wk-top'); top.append(btn('Close', 'wk-x', close));
      const pr = el('div', 'wk-pr'); pr.append(el('span', '', st.i < 0 ? 'Get ready' : 'Step ' + (st.i + 1) + ' of ' + steps.length)); const bar = el('i', 'wk-bar'), fill = el('b'); fill.style.width = Math.round((st.i + 1) / steps.length * 100) + '%'; bar.append(fill); pr.append(bar); top.append(pr, el('span'));
      const main = el('main', 'wk-main');
      if (st.i < 0) {
        main.append(el('div', 'wk-name', r.name), el('p', 'wk-target', (r.prep + r.cook) + ' minutes · makes ' + Math.round(r.serves * mult)));
        main.append(el('p', 'wk-last', 'Get these out first. Tap each one as it’s on the counter.'));
        const ul = el('ul', 'ck-ing'); (r.ing || []).forEach(([i, q, u]) => { const b = btn('', 'ck-i', () => b.classList.toggle('is-on')); b.append(el('span', '', ING[i] ? ING[i][0] : i), el('span', 'fd-q', qtyFmt(q, u, mult))); const li = el('li'); li.append(b); ul.append(li); }); main.append(ul);
      } else {
        main.append(el('p', 'lo-k', 'Step ' + (st.i + 1)), el('p', 'ck-step', steps[st.i]));
        const secs = stepTime(steps[st.i]);
        if (secs) { const tb = btn(st.end ? 'Restart timer' : 'Start a ' + (secs >= 60 ? Math.round(secs / 60) + '-minute' : secs + '-second') + ' timer', 'btn', () => { st.end = Date.now() + secs * 1000; paint(); }); main.append(tb); }
      }
      const foot = el('footer', 'wk-foot'), rest = el('div', 'wk-rest'); rest.id = 'ck-rest'; foot.append(rest);
      const nav = el('div', 'wk-nav'), prev = btn('← Back', 'wk-nb', () => { st.i = Math.max(-1, st.i - 1); st.end = null; paint(); }); prev.disabled = st.i < 0;
      const last = st.i === steps.length - 1;
      const nx = btn(st.i < 0 ? 'Start cooking' : last ? 'I cooked it' : 'Next step', 'wk-nb wk-nb-next is-ready', () => {
        if (!last) { st.i++; st.end = null; paint(); return; }
        close(); const n = cookedN(r.id) + 1; save({cooked: state().cooked.concat([{id: r.id, date: today()}])}, n === 1 ? 'First time cooking it. Nice.' : 'Cooked ' + n + ' times.');
        if (window.HQ_LIFE && window.HQ_LIFE.markArea) window.HQ_LIFE.markArea(today(), 'food', {kind: 'meal'});
      });
      nav.append(prev, nx); foot.append(nav);
      cookUI.replaceChildren(top, main, foot); tick();
    };
    const tick = () => {
      const r2 = document.getElementById('ck-rest'); if (!r2) return;
      if (!st.end) { r2.className = 'wk-rest'; r2.replaceChildren(); return; }
      const left = Math.round((st.end - Date.now()) / 1000);
      if (left <= 0) { if (!r2.classList.contains('is-over')) { try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch (e) { /* none */ } } r2.className = 'wk-rest is-over'; r2.replaceChildren(el('span', '', 'Time’s up'), btn('Dismiss', 'wk-link', () => { st.end = null; tick(); })); return; }
      r2.className = 'wk-rest is-on'; r2.replaceChildren(el('span', '', 'Timer'), el('b', 'wk-clock', Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')), btn('Stop', 'wk-link', () => { st.end = null; tick(); }));
    };
    clearInterval(cookTick); cookTick = setInterval(tick, 500);
    paint();
  }
  function recipeSheet(id, mult0) {
    const r = byId(id); if (!r) return;
    const U = window.HQ_UI; let mult = mult0 || 1;
    const w = el('div', 'fd-r');
    const paint = () => {
      w.replaceChildren();
      w.append(el('p', 'pw-sub', (r.prep + r.cook) + ' min (' + r.prep + ' prep, ' + r.cook + ' cooking) · makes ' + Math.round(r.serves * mult) + (r.serves * mult === 1 ? ' serving' : ' servings') + (r.protein ? ' · per serving about ' + r.protein + ' g protein, ' + r.kcal + ' kcal (estimates)' : '')));
      const sc = el('div', 'pw-chips'); [0.5, 1, 2].forEach((m) => { const b = btn(m === 1 ? 'As written' : m === 2 ? 'Double' : 'Half', 'pw-chip', () => { mult = m; paint(); }); b.setAttribute('aria-pressed', String(mult === m)); sc.append(b); }); w.append(sc);
      w.append(el('h4', 'fd-h', 'You need'));
      const ul = el('ul', 'fd-ing'); (r.ing || []).forEach(([i, q, u]) => { const have = state().pantry.includes(i); const li = el('li', have ? 'is-have' : ''); li.append(el('span', '', ING[i] ? ING[i][0] : i), el('span', 'fd-q', qtyFmt(q, u, mult))); ul.append(li); }); w.append(ul);
      if (r.text) w.append(el('p', 'pw-p fd-pre', r.text));
      w.append(el('h4', 'fd-h', 'Steps'));
      const ol = el('ol', 'fd-steps'); (r.steps || []).forEach((s) => ol.append(el('li', '', s))); w.append(ol);
      if (r.store) { w.append(el('h4', 'fd-h', 'Keeping it')); w.append(el('p', 'pw-p', r.store)); }
      if (r.swaps && r.swaps.length) { w.append(el('h4', 'fd-h', 'Swaps')); const sl = el('ul', 'fd-sw'); r.swaps.forEach((s) => sl.append(el('li', '', s))); w.append(sl); }
      if (r.skill) w.append(el('p', 'pw-sub', 'What this teaches: ' + r.skill + '. Cooked ' + cookedN(r.id) + (cookedN(r.id) === 1 ? ' time.' : ' times.')));
    };
    paint();
    const saved = state().saved.includes(id);
    let sh;
    sh = U.sheet(r.name, w, {noFocus: true, actions: [
      btn(saved ? 'Unsave' : 'Save to my recipes', 'btn', () => { sh.close(); save({saved: saved ? state().saved.filter((x) => x !== id) : state().saved.concat([id])}, saved ? 'Removed from your recipes.' : 'Saved to your recipes.'); }),
      btn('Cook along', 'btn', () => { sh.close(); cookMode(r, mult); }),
      btn('I cooked it', 'btn primary', () => { sh.close(); const n = cookedN(id) + 1; save({cooked: state().cooked.concat([{id, date: today()}])}, n === 1 ? 'First time cooking it. Nice.' : 'Cooked ' + n + ' times.'); if (window.HQ_LIFE && window.HQ_LIFE.markArea) window.HQ_LIFE.markArea(today(), 'food', {kind: 'meal'}); })
    ]});
  }
  function customSheet() {
    const U = window.HQ_UI, w = el('div');
    w.append(U.field('Name', 'name', 'text', ''), U.field('Ingredients (one per line, with amounts)', 'ing', 'textarea', '', {rows: 5}), U.field('Steps (one per line)', 'steps', 'textarea', '', {rows: 6}), U.field('Minutes, start to finish', 'min', 'number', ''), U.field('Servings', 'serves', 'number', 1));
    let sh; sh = U.sheet('Add your own recipe', w, {actions: [btn('Save', 'btn primary', () => {
      const v = U.values(w); if (!v.name) return; sh.close();
      const r = {id: 'my' + Date.now(), name: v.name, level: 0, tags: ['mine'], serves: +v.serves || 1, prep: +v.min || 0, cook: 0, protein: 0, kcal: 0, ing: [], text: v.ing, steps: String(v.steps || '').split('\n').map((x) => x.trim()).filter(Boolean)};
      save({custom: (state().custom || []).concat([r]), saved: state().saved.concat([r.id])}, 'Added to your recipes.');
    })]});
  }

  // ---------- views ----------
  const card = (r, extra) => { const b = btn('', 'fd-card', () => recipeSheet(r.id)); b.append(el('span', 'fd-cn', r.name), el('span', 'fd-cm', (r.prep + r.cook) + ' min' + (r.protein ? ' · ' + r.protein + ' g protein' : '') + (r.serves > 1 ? ' · ' + r.serves + ' servings' : '') + (extra ? ' · ' + extra : ''))); return b; };
  function vToday() {
    const w = el('div', 'fd-v'), P = (() => { try { return window.HQ_PLAN.build(); } catch (e) { return {kind: 'off'}; } })();
    const slots = DAYS[P.kind] || DAYS.off, lvl = level();
    w.append(el('p', 'pw-p', ({shiftAM: 'Early shift: breakfast and lunch come from last night.', shiftPM: 'Late shift: eat a real meal before you go, and pack dinner.', off: 'Day off: one batch cook covers 3–4 meals this week. That’s enough.', late: 'Day after a late shift: start slow, cook once.', shift: 'Shift day: breakfast and lunch packed.'})[P.kind] || ''));
    let prot = 0;
    slots.forEach(([slot, when, ids, note]) => {
      const opts = ids.map(byId).filter((r) => r && r.level <= lvl);
      const pick = opts.find((r) => state().week.includes(r.id)) || opts[0] || byId(ids[0]);
      if (pick && pick.protein) prot += pick.protein;
      const row = el('div', 'fd-slot'); row.append(el('div', 'fd-sl', slot), el('div', 'fd-sw2', when));
      row.append(card(pick, note));
      const alt = opts.filter((r) => r !== pick).slice(0, 2);
      if (alt.length) { const a = el('div', 'fd-alt'); a.append(el('span', 'pw-sub', 'Or: ')); alt.forEach((r) => a.append(btn(r.name, 'link', () => recipeSheet(r.id)))); row.append(a); }
      w.append(row);
    });
    w.append(el('p', 'pw-sub', 'About ' + prot + ' g protein if you eat all of it (target 110–135 g). Water: 2.25–2.5 L. Estimates, to learn portions, not to count.'));
    return w;
  }
  function vRecipes() {
    const w = el('div', 'fd-v'), S = state();
    const fs = el('div', 'pw-chips'); [['all', 'All'], ['quick', 'Quick'], ['batch', 'Batch'], ['portable', 'Portable'], ['breakfast', 'Breakfast'], ['mine', 'My recipes']].forEach(([k, l]) => { const b = btn(l, 'pw-chip', () => { filter = k; draw(); }); b.setAttribute('aria-pressed', String(filter === k)); fs.append(b); });
    w.append(fs);
    const list = all().filter((r) => filter === 'all' || (filter === 'mine' ? S.saved.includes(r.id) : (r.tags || []).includes(filter))).sort((a, b) => a.level - b.level);
    const g = el('div', 'fd-grid'); list.forEach((r) => g.append(card(r, r.level === 2 && level() < 2 ? 'next level' : cookedN(r.id) ? 'cooked ' + cookedN(r.id) + '×' : ''))); w.append(g);
    if (!list.length) w.append(el('p', 'pw-sub', 'Nothing here yet. Save recipes with “Save to my recipes”, or add your own.'));
    const f = el('div', 'pw-f'); f.append(btn('Add your own recipe', 'btn', customSheet)); w.append(f);
    return w;
  }
  function vWeek() {
    const w = el('div', 'fd-v'), S = state();
    w.append(el('p', 'pw-p', 'Pick what to cook this week. The list adds up what the recipes need and leaves out what you’ve marked as in the house.'));
    const g = el('div', 'pw-chips');
    R.filter((r) => r.level <= level() || S.week.includes(r.id)).forEach((r) => { const on = S.week.includes(r.id); const b = btn(r.name, 'pw-chip', () => save({week: on ? S.week.filter((x) => x !== r.id) : S.week.concat([r.id])})); b.setAttribute('aria-pressed', String(on)); g.append(b); });
    w.append(g);
    if (!S.week.length) {
      const sug = ['sheetpan', 'bowls', 'oats', 'muffins'];
      const f = el('div', 'pw-f'); f.append(btn('Start with a simple week (sheet-pan chicken, rice bowls, overnight oats, egg muffins)', 'btn', () => save({week: sug}, 'Week picked. Here is the list.'))); w.append(f);
      return w;
    }
    // Grocery list: each picked recipe once as written; overnight oats ×5 for a working week
    const need = {};
    // One line per ingredient; staples (oil, salt, spices, soy sauce) are a "check you have", not an amount
    S.week.forEach((id) => { const r = byId(id); if (!r) return; const m = id === 'oats' ? 5 : id === 'shake' ? 5 : 1; (r.ing || []).forEach(([i, q, u]) => { const x = need[i] = need[i] || {i, u, q: 0}; if (x.u !== u) x.mixed = true; x.q += q * m; }); });
    const items = Object.values(need).filter((x) => !S.pantry.includes(x.i) && !STAPLES.includes(x.i));
    const staples = Object.values(need).filter((x) => !S.pantry.includes(x.i) && STAPLES.includes(x.i));
    const have = Object.values(need).filter((x) => S.pantry.includes(x.i));
    const gl = el('div', 'fd-list'); gl.append(el('h4', 'fd-h', 'What the recipes need'));
    SECTIONS.forEach((sec) => { const xs = items.filter((x) => (ING[x.i] || ['', 'Pantry'])[1] === sec); if (!xs.length) return; gl.append(el('div', 'fd-sec', sec)); const ul = el('ul', 'fd-ing'); xs.forEach((x) => { const li = el('li'); const cb = el('input'); cb.type = 'checkbox'; cb.setAttribute('aria-label', ING[x.i][0]); li.append(cb, el('span', '', ING[x.i][0]), el('span', 'fd-q', x.mixed ? 'enough for the week' : qtyFmt(x.q, x.u, 1))); ul.append(li); }); gl.append(ul); });
    if (staples.length) gl.append(el('p', 'pw-sub', 'Check you have: ' + staples.map((x) => ING[x.i][0].toLowerCase()).join(', ') + '.'));
    if (have.length) gl.append(el('p', 'pw-sub', 'Already have: ' + have.map((x) => ING[x.i][0]).join(', ') + '.'));
    gl.append(el('p', 'pw-sub', 'Food is provided at home: check the kitchen first, then ask for what’s missing (screenshot this list). Easy swaps if something isn’t there are on each recipe.'));
    w.append(gl);
    const prep = el('div', 'fd-list'); prep.append(el('h4', 'fd-h', 'Prep plan'));
    const batch = S.week.map(byId).filter((r) => r && (r.tags || []).includes('batch'));
    const ol = el('ol', 'fd-steps');
    batch.forEach((r, i) => ol.append(el('li', '', (i === 0 ? 'First day off: ' : 'Next day off, or the same session if you have time: ') + r.name + ' (' + (r.prep + r.cook) + ' min) → ' + r.serves + ' containers.')));
    if (S.week.includes('oats')) ol.append(el('li', '', 'Night before each early shift: one jar of overnight oats (5 minutes).'));
    ol.append(el('li', '', 'Label containers with the day you cooked. Fridge food is good 3–4 days; freeze what you won’t eat by then.'));
    prep.append(ol); w.append(prep);
    return w;
  }
  function vPantry() {
    const w = el('div', 'fd-v'), S = state();
    w.append(el('p', 'pw-p', 'Tick what you have at home. Then see what you can cook with it.'));
    SECTIONS.forEach((sec) => {
      const ids = Object.keys(ING).filter((i) => ING[i][1] === sec); if (!ids.length) return;
      w.append(el('div', 'fd-sec', sec));
      const c = el('div', 'pw-chips'); ids.forEach((i) => { const on = S.pantry.includes(i); const b = btn(ING[i][0], 'pw-chip', () => save({pantry: on ? S.pantry.filter((x) => x !== i) : S.pantry.concat([i])})); b.setAttribute('aria-pressed', String(on)); c.append(b); }); w.append(c);
    });
    const rank = R.map((r) => { const ing = (r.ing || []).filter(([i]) => !['salt', 'oil'].includes(i)); const miss = ing.filter(([i]) => !S.pantry.includes(i)); return {r, miss}; }).sort((a, b) => a.miss.length - b.miss.length);
    const can = el('div', 'fd-list'); can.append(el('h4', 'fd-h', 'You can cook'));
    rank.slice(0, 6).forEach(({r, miss}) => can.append(card(r, miss.length ? 'missing ' + miss.map(([i]) => ING[i][0].toLowerCase()).slice(0, 3).join(', ') + (miss.length > 3 ? '…' : '') : 'you have everything')));
    w.append(can);
    return w;
  }
  function vSkills() {
    const w = el('div', 'fd-v'), lvl = level();
    w.append(el('p', 'pw-p', 'Level ' + lvl + '. ' + (lvl === 1 ? 'Cook any 3 different level-1 recipes and level 2 opens.' : 'Level 2 is open: one-pot meals, spices, fish.')));
    const ul = el('ul', 'fd-skills');
    SKILLS.forEach(([lv, name, ids]) => { const n = ids.reduce((s, id) => s + cookedN(id), 0); const li = el('li', n ? 'is-done' : lv > lvl ? 'is-later' : ''); li.append(el('i', 'pw-dot'), el('span', 'fd-cn', name)); li.append(btn(byId(ids[0]).name, 'link', () => recipeSheet(ids[0]))); ul.append(li); });
    w.append(ul);
    const recent = state().cooked.slice(-6).reverse();
    if (recent.length) { w.append(el('h4', 'fd-h', 'Cooked lately')); const rl = el('ul', 'fd-sw'); recent.forEach((c) => { const r = byId(c.id); if (r) rl.append(el('li', '', r.name + ' · ' + K().parse(c.date).toLocaleDateString('en-CA', {weekday: 'short', month: 'short', day: 'numeric'}))); }); w.append(rl); }
    return w;
  }

  // Since v154 Food lives in Life › Nutrition: lifeos.js mounts it with HQ_FOOD.mount(element)
  let mountEl = null;
  function render() {
    const root = mountEl; if (!root || !ctx || !root.isConnected) return;
    const lead = el('p', 'lo-intro', 'Food is made at home and the kitchen has everything. The aim: eat well on shift days, learn a few good meals, about 110–135 g of protein a day (for now).');
    const tabs = el('div', 'pw-chips fd-tabs'); [['today', 'Today'], ['week', 'This week'], ['recipes', 'Recipes'], ['pantry', 'What I have'], ['skills', 'Skills']].forEach(([k, l]) => { const b = btn(l, 'pw-chip', () => { view = k; render(); }); b.setAttribute('aria-pressed', String(view === k)); tabs.append(b); });
    const body = ({today: vToday, week: vWeek, recipes: vRecipes, pantry: vPantry, skills: vSkills})[view]();
    root.replaceChildren(lead, tabs, body);
  }
  function draw() { try { render(); } catch (e) { console.error(e); } }

  window.HQ_FOOD = {
    render(c) { ctx = c; draw(); },
    mount(e) { mountEl = e; draw(); },
    view: () => view, setView(v) { view = v; },
    // The food commitment for Today's three, by the shape of the day
    today(kind) { return ({shiftAM: 'Food: breakfast and lunch from last night, real dinner', shiftPM: 'Food: big meal by 2 pm, pack dinner for the break', shift: 'Food: breakfast, packed lunch, dinner'})[kind] || ('Food: cook once (' + ((byId((state().week || []).find((id) => (byId(id) || {}).tags && byId(id).tags.includes('batch'))) || byId('sheetpan')).name) + ')'); },
    recipes: R, ING
  };
})();
