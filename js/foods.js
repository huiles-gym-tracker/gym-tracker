// Everyday foods that work offline. Per 100 g (or ml): kcal, protein, carbs, fat, then a typical serving.
// Rounded reference values for generic foods; branded products come from Open Food Facts.
const RAW = `
Chicken breast, cooked|165|31|0|3.6|breast|150
Chicken breast, raw|120|22.5|0|2.6|breast|200
Chicken thigh, cooked|209|26|0|10.9|thigh|100
Turkey breast, cooked|147|30|0|2.1|serving|120
Beef mince 5% fat, cooked|174|27|0|7|serving|120
Beef mince 20% fat, cooked|254|26|0|17|serving|120
Beef steak, sirloin, cooked|206|29|0|9.5|steak|200
Pork loin, cooked|196|28|0|8.5|serving|150
Pork tenderloin, cooked|143|26|0|3.5|serving|150
Bacon, cooked|541|37|1.4|42|slice|8
Ham, sliced|113|18|2|3.6|slice|20
Sausage, pork, cooked|325|18|1.4|27|sausage|75
Salami|378|22|1.5|32|slice|10
Lamb, cooked|258|25.5|0|16.5|serving|150
Salmon, cooked|206|22|0|12.4|fillet|150
Salmon, smoked|117|18.3|0|4.3|serving|50
Tuna, canned in water|116|25.5|0|0.8|can, drained|110
Cod, cooked|105|23|0|0.9|fillet|150
Prawns, cooked|99|24|0.2|0.3|serving|100
Sardines, canned in oil|208|24.6|0|11.5|can, drained|90
Egg, whole|143|12.6|0.7|9.5|large egg|50
Egg white|52|10.9|0.7|0.2|large white|33
Tofu, firm|144|15.5|3|8.7|serving|120
Tempeh|192|20|7.6|10.8|serving|100
Seitan|141|25|6|2|serving|100
Whey protein powder|400|80|8|6|scoop|30
Vegan protein powder|385|75|9|7|scoop|30
Protein bar|360|33|36|11|bar|60
Greek yogurt, 0% fat|59|10.2|3.6|0.4|pot|170
Greek yogurt, 2% fat|73|9.9|3.9|1.9|pot|170
Greek yogurt, full fat|97|9|4|5|pot|170
Yogurt, plain|61|3.5|4.7|3.3|pot|150
Skyr, plain|63|11|4|0.2|pot|170
Cottage cheese, low fat|82|11|4.3|2.3|serving|150
Cottage cheese, full fat|98|11.1|3.4|4.3|serving|150
Quark, low fat|67|12|4|0.2|serving|150
Milk, skimmed|34|3.4|5|0.1|glass|250|ml
Milk, semi-skimmed|50|3.4|4.8|2|glass|250|ml
Milk, whole|61|3.2|4.8|3.3|glass|250|ml
Oat milk|46|1|6.7|1.5|glass|250|ml
Soy milk, unsweetened|33|3.3|0.6|1.8|glass|250|ml
Almond milk, unsweetened|15|0.5|0.3|1.2|glass|250|ml
Cheddar cheese|403|24.9|1.3|33.1|slice|28
Mozzarella|280|28|3.1|17|serving|30
Feta|264|14.2|4.1|21.3|serving|30
Parmesan|431|38|4.1|29|tablespoon|5
Cream cheese|342|6|4|34|tablespoon|15
Butter|717|0.9|0.1|81|teaspoon|5
Sour cream|198|2.4|4.6|19|tablespoon|15
White rice, cooked|130|2.7|28.2|0.3|cup|160
White rice, dry|365|7.1|80|0.7|serving|75
Brown rice, cooked|123|2.7|25.6|1|cup|195
Basmati rice, cooked|121|3.5|25.2|0.4|cup|160
Pasta, cooked|158|5.8|30.9|0.9|serving|200
Pasta, dry|371|13|74.7|1.5|serving|80
Wholewheat pasta, cooked|149|6|30|1.7|serving|200
Oats, dry|379|13.2|67.7|6.5|serving|50
Granola|471|10|64|20|serving|50
Muesli|363|10|66|6|serving|50
Cornflakes|357|7.5|84|0.4|bowl|30
Quinoa, cooked|120|4.4|21.3|1.9|cup|185
Couscous, cooked|112|3.8|23.2|0.2|cup|157
Bulgur, cooked|83|3.1|18.6|0.2|cup|182
Polenta, cooked|70|1.7|15|0.4|serving|200
Potato, boiled|87|1.9|20.1|0.1|medium potato|150
Potato, baked|93|2.5|21.2|0.1|medium potato|170
Sweet potato, baked|90|2|20.7|0.2|medium potato|130
Mashed potato|113|1.9|16.9|4.2|serving|200
French fries|312|3.4|41.4|14.7|medium portion|115
White bread|265|9|49|3.2|slice|30
Wholemeal bread|247|13|41.3|3.4|slice|35
Sourdough bread|260|8.5|51|1.8|slice|45
Bagel|264|10.6|52.4|1.3|bagel|95
Tortilla wrap|304|8.2|50|7.6|wrap|60
Pitta bread|275|9.1|55.7|1.2|pitta|60
Croissant|406|8.2|45.8|21|croissant|60
Rice cake|387|8.2|81.5|2.8|cake|9
Pancake|227|6.4|28.3|9.7|pancake|40
Banana|89|1.1|22.8|0.3|medium banana|118
Apple|52|0.3|13.8|0.2|medium apple|180
Orange|47|0.9|11.8|0.1|medium orange|140
Grapes|69|0.7|18.1|0.2|handful|80
Strawberries|32|0.7|7.7|0.3|serving|150
Blueberries|57|0.7|14.5|0.3|handful|75
Raspberries|52|1.2|11.9|0.7|handful|75
Mango|60|0.8|15|0.4|half mango|165
Pineapple|50|0.5|13.1|0.1|slice|85
Watermelon|30|0.6|7.6|0.2|wedge|280
Pear|57|0.4|15.2|0.1|medium pear|178
Peach|39|0.9|9.5|0.3|medium peach|150
Kiwi|61|1.1|14.7|0.5|kiwi|70
Avocado|160|2|8.5|14.7|half avocado|75
Dates, dried|282|2.5|75|0.4|date|8
Raisins|299|3.1|79.2|0.5|small handful|30
Broccoli, cooked|35|2.4|7.2|0.4|serving|100
Spinach, raw|23|2.9|3.6|0.4|handful|30
Carrot, raw|41|0.9|9.6|0.2|medium carrot|60
Tomato|18|0.9|3.9|0.2|medium tomato|120
Cucumber|15|0.7|3.6|0.1|serving|100
Bell pepper|26|1|6|0.3|pepper|150
Onion|40|1.1|9.3|0.1|medium onion|110
Mushrooms|22|3.1|3.3|0.3|serving|80
Courgette|17|1.2|3.1|0.3|serving|150
Cauliflower, cooked|23|1.8|4.1|0.5|serving|120
Green beans, cooked|35|1.9|7.9|0.3|serving|100
Peas, cooked|84|5.4|15.6|0.2|serving|80
Sweetcorn|86|3.3|18.7|1.4|serving|80
Lettuce|15|1.4|2.9|0.2|serving|50
Asparagus, cooked|22|2.4|4.1|0.2|serving|100
Cabbage, raw|25|1.3|5.8|0.1|serving|90
Lentils, cooked|116|9|20.1|0.4|cup|198
Chickpeas, cooked|164|8.9|27.4|2.6|cup|164
Black beans, cooked|132|8.9|23.7|0.5|cup|172
Kidney beans, cooked|127|8.7|22.8|0.5|cup|177
Baked beans|94|5|15|0.4|half can|200
Hummus|237|7.4|15|17|tablespoon|30
Edamame|121|11.9|8.9|5.2|serving|80
Peanut butter|597|22.5|22.3|51.1|tablespoon|16
Almond butter|614|21|18.8|55.5|tablespoon|16
Almonds|579|21.2|21.6|49.9|handful|28
Walnuts|654|15.2|13.7|65.2|handful|28
Cashews|553|18.2|30.2|43.9|handful|28
Peanuts, roasted|587|24.4|21.3|49.7|handful|28
Chia seeds|486|16.5|42.1|30.7|tablespoon|12
Sunflower seeds|584|20.8|20|51.5|tablespoon|10
Olive oil|884|0|0|100|tablespoon|13.5
Sunflower oil|884|0|0|100|tablespoon|13.5
Coconut oil|892|0|0|99|tablespoon|13.5
Mayonnaise|680|1|0.6|75|tablespoon|14
Ketchup|101|1|27.4|0.1|tablespoon|17
Mustard|60|3.7|5.8|3.3|teaspoon|5
Soy sauce|53|8.1|4.9|0.6|tablespoon|16|ml
Pesto|458|5|6|46|tablespoon|15
Tomato pasta sauce|50|1.4|8|1.5|serving|125
Honey|304|0.3|82.4|0|tablespoon|21
Jam|278|0.4|69|0.1|tablespoon|20
Sugar|387|0|100|0|teaspoon|4
Dark chocolate, 70%|598|7.8|45.9|42.6|square|10
Milk chocolate|535|7.7|59.4|29.7|square|8
Ice cream, vanilla|207|3.5|23.6|11|scoop|66
Biscuit, digestive|480|7|66|20|biscuit|15
Crisps|536|7|53|34.6|small bag|25
Popcorn, air-popped|387|13|78|4.5|serving|25
Pizza, margherita|266|11.4|33|10|slice|107
Cheeseburger|263|14.5|23.8|12|burger|120
Doner kebab in bread|215|12|20|9.5|kebab|350
Sushi roll|143|4.5|25|2.5|piece|30
Vegetable soup|40|1.5|6.5|1|bowl|300
Orange juice|45|0.7|10.4|0.2|glass|250|ml
Cola|42|0|10.6|0|can|330|ml
Energy drink|45|0|11|0|can|250|ml
Black coffee|1|0.1|0|0|cup|240|ml
Cappuccino, whole milk|40|2.1|3.2|2.1|cup|240|ml
Beer, 5%|43|0.5|3.6|0|glass|500|ml
Red wine|85|0.1|2.6|0|glass|150|ml
White wine|82|0.1|2.6|0|glass|150|ml
`;
export const FOODS = RAW.trim().split('\n').map((line) => {
  const [name, kcal, p, c, f, label, g, base = 'g'] = line.split('|');
  return { id: 'b:' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, per100: { kcal: +kcal, p: +p, c: +c, f: +f }, servings: [{ label, g: +g }], base, source: 'builtin' };
});

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Every typed word must appear; matches at the start of the name rank first, then shorter names.
export function searchFoods(list, query) {
  const words = norm(query).split(/[\s,]+/).filter(Boolean);
  if (!words.length) return [];
  return list.map((food) => {
    const hay = norm(`${food.name} ${food.brand ?? ''}`);
    if (!words.every((w) => hay.includes(w))) return null;
    const starts = words.filter((w) => (' ' + hay).includes(' ' + w)).length;
    return { food, score: (hay.startsWith(words[0]) ? 10 : 0) + starts * 3 - hay.length / 50 };
  }).filter(Boolean).sort((a, b) => b.score - a.score).map((x) => x.food);
}

/* ---------- Open Food Facts: free, open product database ---------- */
const FIELDS = 'code,product_name,brands,nutriments,serving_quantity,serving_quantity_unit,product_quantity_unit';
export function fromOFF(hit) {
  const n = hit?.nutriments ?? {};
  const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
  const kj = num(n['energy-kj_100g']);
  const kcal = num(n['energy-kcal_100g']) ?? (kj == null ? null : kj / 4.184);
  const rawName = hit?.product_name;
  const name = (typeof rawName === 'string' ? rawName : rawName?.main ?? '').trim();
  const p = num(n.proteins_100g) ?? 0, c = num(n.carbohydrates_100g) ?? 0, f = num(n.fat_100g) ?? 0;
  // The database is crowd-sourced: drop entries that cannot be real.
  if (!name || kcal == null || kcal < 0 || kcal > 950 || p < 0 || c < 0 || f < 0 || p + c + f > 105) return null;
  if (kcal === 0 && p + c + f > 5) return null;
  const brands = Array.isArray(hit.brands) ? hit.brands : String(hit.brands ?? '').split(',');
  const g = num(hit.serving_quantity);
  const unit = hit.serving_quantity_unit ?? hit.product_quantity_unit;
  return {
    id: 'off:' + hit.code, barcode: String(hit.code), name, brand: (brands[0] ?? '').replace(/^[a-z]{2}:/, '').trim(),
    per100: { kcal, p, c, f }, servings: g > 0 && g < 2000 ? [{ label: 'serving', g }] : [], base: unit === 'ml' ? 'ml' : 'g', source: 'off',
  };
}
export async function searchOnline(query, signal) {
  const url = `https://search.openfoodfacts.org/search?${new URLSearchParams({ q: query, page_size: 30, fields: FIELDS })}`;
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`Food search returned ${r.status}`);
  const seen = new Set();
  return (await r.json()).hits.map(fromOFF).filter((f) => {
    if (!f) return false;
    const k = norm(f.name + '|' + f.brand + '|' + Math.round(f.per100.kcal));
    return !seen.has(k) && seen.add(k);
  });
}
// Resolves to a food, or null when the product is unknown or has no nutrition facts.
export async function lookupBarcode(code) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Barcode lookup returned ${r.status}`);
  const j = await r.json();
  return j.product ? fromOFF({ ...j.product, code }) : null;
}
