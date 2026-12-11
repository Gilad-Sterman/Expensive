import { supabase } from '../db.js';

// Keyword fallbacks for well-known merchants (EN + HE). User-learned rules and
// merchant defaults always win over this list.
const KEYWORD_RULES = [
  [/uber\s*\*?eats|doordash|grubhub|deliveroo/i, 'Restaurants'],
  [/netflix|spotify|hbo|disney\+?|youtube|apple\s?(music|tv|com\/bill)|openai|chatgpt|windsurf|render\.com|aws\s|google\*cloud/i, 'Subscriptions & Media'],
  [/uber|lyft|gett|taxi|moovit|payrange|holo\s?card|rav.?kav|רב.?קו/i, 'Transport'],
  [/amazon|amzn|aliexpress|ebay|ikea|wal-?mart|target\b|target t-?\d/i, 'Shopping'],
  [/wolt|10bis|cibus|mcdonald'?s|burger|pizza|restaurant|poke|philly|cafe|coffee|cbtl|בית קפה|קפה|מסעדה|פיצה|וולט/i, 'Restaurants'],
  [/rami.?levy|shufersal|osher.?ad|yohananof|super.?pharm|safeway|walgreens|grocer|רמי לוי|שופרסל|יוחננוף|אושר עד|סופר/i, 'Groceries'],
  [/fuel|gas station|petroleum|paz|delek|sonol|dor.?alon|דלק|סונול|פז/i, 'Fuel'],
  [/fee|commission|late charge|interest|עמלה|עמלת|ריבית|דמי כרטיס|משיכת/i, 'Fees & Charges'],
  [/pharm|clalit|maccabi|meuhedet|dentist|doctor|קופת חולים|בית מרקחת|ביטוח לאומי/i, 'Health'],
  [/el.?al|airbnb|booking\.com|hotels?|airline|flight|israir|arkia/i, 'Travel'],
  [/cellcom|partner|pelephone|spectrum|hot\b|bezeq|yes\b|019|סלקום|פרטנר|פלאפון|בזק|הוט/i, 'Utilities'],
  [/paypal/i, 'Transfers'],
  [/salary|payroll|משכורת|הכנסה/i, 'Income'],
];

let catCache = null;
export async function categoryIdByName(name) {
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
    if (re.test(description || '')) return categoryIdByName(cat);
  }
  return categoryIdByName('Other');
}
