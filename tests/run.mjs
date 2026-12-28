// node tests/run.mjs：用假資料檢查每個平台讀出來的欄位
globalThis.localStorage = { getItem: k => /lang$/.test(k) ? 'zh' : null, setItem() {} };
const { guess } = await import('../read.js'), { SAMPLES } = await import('./samples.js');
let bad = 0, all = 0; const by = {};
for (const { n, t, want } of SAMPLES) {
  const g = guess(t), miss = Object.entries(want).filter(([k, v]) => { all++; const ok = (g[k] ?? '') === v; (by[k] ||= [0, 0])[1]++; if (ok) by[k][0]++; return !ok; });
  bad += miss.length; console.log(miss.length ? '✗' : '✓', n, miss.map(([k, v]) => `${k} 要「${v}」讀到「${g[k] ?? ''}」`).join('；'));
}
console.log(Object.entries(by).map(([k, [a, b]]) => `${k} ${a}/${b}`).join('  ')); console.log(`${all - bad}/${all}`); process.exit(bad ? 1 : 0);
