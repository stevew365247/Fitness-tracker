// Test-only seeding. Writes sample records straight into IndexedDB so the UI
// can be reviewed with data. NEVER shipped in the app bundle.
export const seedScript = (daysAgo = 90) => `
(async () => {
  const DB = 'atlas';
  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const db = await open();
  const iso = (d) => d.toISOString();
  const key = (d) => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  const now = new Date();
  const back = (n) => { const d = new Date(now); d.setDate(d.getDate() - n); return d; };

  const put = (store, values) => new Promise((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    values.forEach(v => tx.objectStore(store).put(v));
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });

  // Settings
  await put('settings', [{
    id: 'settings', units: 'kg', targetWeightKg: 82, weeklyWorkoutGoal: 4,
    createdAt: iso(back(${daysAgo})), onboarded: true, lastBackupAt: null, lastBackupPromptAt: null,
  }]);

  // Weight: 95.2 → 87.4 over the period, with realistic noise
  const weights = [];
  for (let i = ${daysAgo}; i >= 0; i -= 3) {
    const t = (${daysAgo} - i) / ${daysAgo};
    const kg = 95.2 - 7.8 * t + (Math.sin(i * 1.7) * 0.45);
    const d = back(i);
    weights.push({ id: 'w_' + i, date: key(d), kg: Math.round(kg * 10) / 10, createdAt: iso(d) });
  }
  await put('weights', weights);

  // Quit trackers
  const smokeStart = back(47); smokeStart.setHours(7, 20, 0, 0);
  const drinkStart = back(16); drinkStart.setHours(21, 5, 0, 0);
  await put('quits', [
    { id: 'smoking', enabled: true, quitAt: iso(smokeStart), costPerDay: 14.5, cigsPerDay: 18,
      history: [], createdAt: iso(smokeStart) },
    { id: 'alcohol', enabled: true, quitAt: iso(drinkStart), costPerDay: 9, cigsPerDay: null,
      history: [{ from: iso(back(120)), to: iso(back(60)) }], createdAt: iso(back(120)) },
  ]);

  // Workouts — roughly 3–4 a week
  const workouts = [], sets = [];
  const plan = [['Push','Bench Press','Overhead Press','Triceps Pushdown'],
                ['Pull','Deadlift','Barbell Row','Lat Pulldown'],
                ['Legs','Back Squat','Romanian Deadlift','Leg Press'],
                ['Upper','Incline Press','Pull Up','Lateral Raise']];
  let wi = 0;
  for (let i = ${daysAgo}; i >= 0; i--) {
    const d = back(i);
    const dow = d.getDay();
    if (![1,3,5,6].includes(dow)) continue;
    if (i < 2) continue;
    const p = plan[wi % plan.length];
    const id = 'wo_' + i;
    workouts.push({ id, date: key(d), name: p[0], durationMin: 48 + (wi % 5) * 4,
      createdAt: iso(d) });
    let order = 0;
    for (let e = 1; e < p.length; e++) {
      const baseKg = 40 + e * 18 + Math.floor((${daysAgo} - i) / 14) * 2.5;
      for (let s = 0; s < 3; s++) {
        sets.push({ id: 's_' + i + '_' + e + '_' + s, workoutId: id, exercise: p[e],
          order: order++, reps: 8 - s, kg: baseKg + s * 2.5 });
      }
    }
    wi++;
  }
  await put('workouts', workouts);
  await put('sets', sets);

  // Templates
  await put('templates', [
    { id: 't_push', name: 'Push', createdAt: iso(back(${daysAgo})), exercises: [
      { name: 'Bench Press', sets: 3, reps: 8, kg: 80 },
      { name: 'Overhead Press', sets: 3, reps: 8, kg: 45 },
      { name: 'Triceps Pushdown', sets: 3, reps: 12, kg: 30 } ] },
    { id: 't_legs', name: 'Legs', createdAt: iso(back(${daysAgo})), exercises: [
      { name: 'Back Squat', sets: 4, reps: 6, kg: 110 },
      { name: 'Romanian Deadlift', sets: 3, reps: 8, kg: 90 },
      { name: 'Leg Press', sets: 3, reps: 10, kg: 160 } ] },
  ]);

  // Habits
  const habits = [
    { id: 'h_gym', name: 'Gym', icon: 'dumbbell', type: 'check', target: null, unit: null, order: 0 },
    { id: 'h_water', name: 'Water', icon: 'droplet', type: 'count', target: 8, unit: 'glasses', order: 1 },
    { id: 'h_steps', name: 'Steps', icon: 'footprints', type: 'count', target: 8000, unit: 'steps', order: 2 },
    { id: 'h_read', name: 'Read', icon: 'book', type: 'check', target: null, unit: null, order: 3 },
    { id: 'h_sleep', name: 'Sleep 7h+', icon: 'moon', type: 'check', target: null, unit: null, order: 4 },
    { id: 'h_eat', name: 'Ate well', icon: 'apple', type: 'check', target: null, unit: null, order: 5 },
  ].map(h => ({ ...h, archived: false, createdAt: iso(back(${daysAgo})) }));
  await put('habits', habits);

  const logs = [];
  for (let i = ${daysAgo}; i >= 0; i--) {
    const d = back(i); const k = key(d);
    const seed = (n) => Math.abs(Math.sin(i * 12.9898 + n * 78.233)) % 1;
    habits.forEach((h, n) => {
      const r = seed(n);
      if (r > 0.28) {
        const value = h.type === 'count' ? Math.round(h.target * (0.7 + r * 0.45)) : 1;
        logs.push({ id: h.id + '|' + k, habitId: h.id, date: k, value });
      }
    });
  }
  await put('habitLogs', logs);
  db.close();
  return { weights: weights.length, workouts: workouts.length, sets: sets.length, logs: logs.length };
})()
`;
