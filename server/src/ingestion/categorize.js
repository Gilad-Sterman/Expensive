import { supabase } from '../db.js';

// Keyword fallbacks for well-known merchants (EN + HE). User-learned rules and
// merchant defaults always win over this list.
const KEYWORD_RULES = [
  [/netflix|spotify|hbo|disney\+?|youtube|apple\s?(music|tv|com\/bill)|openai|chatgpt/i, 'Subscriptions & Media'],
  [/uber|lyft|gett|taxi|moovit|רav.?kav|רב.?קו/i, 'Transport'],
  [/amazon|amzn|aliexpress|ebay|ikea|ebay/i, 'Shopping'],
  [/wolt|10bis|cibus|mcdonald'?s|burger|pizza|restaurant|cafe|coffee|בית קפה|קפה|מסעדה|פיצה|וולט/i, 'Restaurants'],
  [/rami.?levy|shufersal|osher.?ad|yohananof|super.?pharm|market|grocer|רמי לוי|שופרסל|יוחננוף|אושר עד|סופר/i, 'Groceries'],
  [/fuel|gas station|paz|delek|sonol|dor.?alon|דלק|סונול|פז/i, 'Fuel'],
  [/fee|commission|late charge|interest|עמלה|ריבית/i, 'Fees & Charges'],
  [/pharm|clalit|maccabi|meuhedet|dentist|doctor|קופת חולים|בית מרקחת/i, 'Health'],
  [/el.?al|airbnb|booking\.com|hotels?|airline|flight|israir|arkia/i, 'Travel'],
  [/cellcom|partner|pelephone|hot\b|bezeq|yes\b|019|סלקום|פרטנר|פלאפון|בזק|הוט/i, 'Utilities'],
  [/salary|payroll|משכורת|הכנסה/i, 'Income'],
];

let catCache = null;
async function categoryByName(name) {
  if (!catCache) {
    const { data } = await supabase.from('categories').select('id, name').is('user_id', null);
    catCache = new Map((data || []).map((c) => [c.name, c.id]));
  }
  return catCache.get(name) ?? catCache.get('Other') ?? null;
}

// Order: user's learned rule → merchant default → keywords → Other.
export async function categorize({ userId, merchantId, description }) {
  if (merchantId) {
    const { data: rule } = await supabase
      .from('user_category_rules')
      .select('category_id')
      .eq('user_id', userId)
      .eq('merchant_id', merchantId)
      .maybeSingle();
    if (rule) return rule.category_id;

    const { data: m } = await supabase
      .from('merchants')
      .select('default_category_id')
      .eq('id', merchantId)
      .maybeSingle();
    if (m?.default_category_id) return m.default_category_id;
  }

  for (const [re, cat] of KEYWORD_RULES) {
    if (re.test(description || '')) return categoryByName(cat);
  }
  return categoryByName('Other');
}
