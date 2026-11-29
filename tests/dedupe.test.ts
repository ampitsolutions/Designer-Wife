import { buildDupIndex, findSimilar, mergeFields } from '../src/lib/dedupe';
const mk = (id: string, name: string, type: string, colours: string[], brand: string | null = null): any => ({
  id, owner_id: 'u', name, type, colours, tags: [], occasions: [], seasons: [], formality: null, notes: null,
  status: 'active', keep_until: null, brand, size: null, retailer: null, purchased_on: null, source: 'app', photo_key: null, created_at: '',
});
const closet = [
  mk('1', 'Navy linen shirt', 'Top', ['Navy']),
  mk('2', 'White cotton t-shirt', 'Top', ['White']),
  mk('3', 'Black slim jeans', 'Bottom', ['Black'], 'Levis'),
  mk('4', 'Navy chinos', 'Bottom', ['Navy']),
];
for (let i = 0; i < 2000; i++) closet.push(mk('x' + i, `Item ${i} random words ${i % 50}`, ['Top', 'Bottom', 'Shoes'][i % 3], ['Red']));
const t0 = performance.now();
const idx = buildDupIndex(closet);
const cases: [string, any, string | null][] = [
  ['near-identical shirt', { name: 'Navy blue linen shirts', type: 'Top', colours: ['Navy'] }, '1'],
  ['different colour tee', { name: 'Black cotton t-shirt', type: 'Top', colours: ['Black'] }, null],
  ['same jeans', { name: "Men's black slim jean", type: 'Bottom', colours: ['Black'], brand: 'Levis' }, '3'],
  ['other brand jeans', { name: 'Black slim jeans', type: 'Bottom', colours: ['Black'], brand: 'Gap' }, '3'],
  ['different type same words', { name: 'Navy linen shirt', type: 'Shoes', colours: ['Navy'] }, null],
  ['no name', { name: '', type: 'Top', colours: ['Navy'] }, null],
];
let ok = true;
for (const [label, c, want] of cases) {
  const got = findSimilar(idx, c)[0]?.item.id ?? null;
  const pass = got === want;
  ok &&= pass;
  console.log(pass ? 'PASS' : 'FAIL', label, '→', got, findSimilar(idx, c).map((m) => m.score.toFixed(2)).join(','));
}
const t1 = performance.now();
let n = 0; for (let i = 0; i < 1000; i++) n += findSimilar(idx, { name: 'Navy linen shirt', type: 'Top', colours: ['Navy'] }).length;
console.log('index+cases ms', (t1 - t0).toFixed(1), '| 1000 checks on 2004 items ms', (performance.now() - t1).toFixed(1));
const m = mergeFields(closet[0], { name: null, type: 'Top', colours: ['Blue'], tags: ['linen'], occasions: [], seasons: ['Summer'], formality: null, notes: null, brand: 'Uniqlo' });
console.log(JSON.stringify(m));
if (!ok) process.exit(1);
