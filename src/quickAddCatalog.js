// quickAddCatalog.js — the cart's quick-add vocabulary: everyday products a
// shopper writes on a list, grouped under the Browse departments (same ids,
// names and icons as the Browse page). Pure data — like the Browse taxonomy,
// these are OUR bilingual names, not retailer content, so each node carries
// its own `en` / `ar` and the UI picks by language.
//
// A quick-add item is a plain list line: no store, no price. Adding the same
// item again (from a chip or by typing its name) is one more of it.

export const QUICK_DEPARTMENTS = [
  { id: 'fresh', icon: '🥬', en: 'Fresh Food', ar: 'الطازج', items: [
    ['tomatoes', 'Tomatoes', 'طماطم', '🍅'], ['cucumbers', 'Cucumbers', 'خيار', '🥒'], ['onions', 'Onions', 'بصل', '🧅'],
    ['potatoes', 'Potatoes', 'بطاطس', '🥔'], ['garlic', 'Garlic', 'ثوم', '🧄'], ['lemons', 'Lemons', 'ليمون', '🍋'],
    ['lettuce', 'Lettuce', 'خس', '🥬'], ['carrots', 'Carrots', 'جزر', '🥕'],
    ['whole-chicken', 'Whole chicken', 'دجاج كامل', 'svg:whole-chicken'],
    ['chicken-breast', 'Chicken breast', 'صدور دجاج', 'svg:chicken-breast'], ['minced-meat', 'Minced meat', 'لحم مفروم', 'svg:minced-meat'],
    ['lamb', 'Lamb', 'لحم غنم', '🍖'], ['fish', 'Fish', 'سمك', '🐟'], ['shrimp', 'Shrimp', 'روبيان', '🦐'],
  ] },
  // Fruits get their own tab (owner, 2026-11-21); ids kept from Fresh Food.
  { id: 'fruits', icon: '🍎', en: 'Fruits', ar: 'الفواكه', items: [
    ['bananas', 'Bananas', 'موز', '🍌'], ['apples', 'Apples', 'تفاح', '🍎'], ['oranges', 'Oranges', 'برتقال', '🍊'],
    ['mandarins', 'Mandarins', 'يوسفي', 'svg:mandarin'], ['grapes', 'Grapes', 'عنب', '🍇'],
    ['watermelon', 'Watermelon', 'بطيخ', '🍉'], ['melon', 'Melon', 'شمام', '🍈'],
    ['strawberries', 'Strawberries', 'فراولة', '🍓'], ['mangoes', 'Mangoes', 'مانجو', '🥭'],
    ['pomegranates', 'Pomegranates', 'رمان', 'svg:pomegranate'], ['pears', 'Pears', 'كمثرى', '🍐'],
    ['peaches', 'Peaches', 'خوخ', '🍑'], ['apricots', 'Apricots', 'مشمش', 'svg:apricot'],
    ['plums', 'Plums', 'برقوق', 'svg:plum'], ['kiwi', 'Kiwi', 'كيوي', '🥝'], ['pineapple', 'Pineapple', 'أناناس', '🍍'],
    ['guava', 'Guava', 'جوافة', 'svg:guava'], ['figs', 'Figs', 'تين', 'svg:fig'], ['cherries', 'Cherries', 'كرز', '🍒'],
    ['avocado', 'Avocado', 'أفوكادو', '🥑'], ['rutab', 'Rutab (fresh dates)', 'رطب', 'svg:rutab'],
  ] },
  { id: 'dairy-eggs', icon: '🥛', en: 'Dairy & Eggs', ar: 'الألبان والبيض', items: [
    ['fresh-milk', 'Fresh milk', 'حليب طازج', '🥛'], ['long-life-milk', 'Long-life milk', 'حليب طويل الأجل', 'svg:long-life-milk'],
    ['laban', 'Laban', 'لبن', 'svg:laban'], ['yogurt', 'Yogurt', 'زبادي', 'svg:yogurt'], ['labneh', 'Labneh', 'لبنة', 'svg:labneh'],
    ['cheese', 'Cheese', 'جبن', '🧀'], ['cream-cheese', 'Cream cheese', 'جبن كريمي', 'svg:cream-cheese'], ['cream', 'Cream', 'قشطة', 'svg:cream'],
    ['butter', 'Butter', 'زبدة', '🧈'], ['eggs', 'Eggs', 'بيض', '🥚'], ['milk-powder', 'Milk powder', 'حليب بودرة', 'svg:milk-powder'],
  ] },
  { id: 'beverages', icon: '🧃', en: 'Beverages', ar: 'المشروبات', items: [
    ['water', 'Water', 'مياه', 'svg:water'], ['juice', 'Juice', 'عصير', '🧃'], ['soft-drinks', 'Soft drinks', 'مشروبات غازية', '🥤'],
    ['tea', 'Tea', 'شاي', '🍵'], ['coffee', 'Coffee', 'قهوة', '☕'], ['arabic-coffee', 'Arabic coffee', 'قهوة عربية', 'svg:arabic-coffee'],
    ['malt-drink', 'Malt drink', 'مشروب شعير', 'svg:malt-drink'],
  ] },
  { id: 'pantry', icon: '🍚', en: 'Food Cupboard', ar: 'البقالة', items: [
    ['rice', 'Rice', 'أرز', '🍚'], ['sugar', 'Sugar', 'سكر', 'svg:sugar'], ['flour', 'Flour', 'دقيق', 'svg:flour'],
    ['cooking-oil', 'Cooking oil', 'زيت طبخ', 'svg:cooking-oil'], ['olive-oil', 'Olive oil', 'زيت زيتون', 'svg:olive-oil'], ['ghee', 'Ghee', 'سمن', 'svg:ghee'],
    ['pasta', 'Pasta', 'معكرونة', '🍝'], ['tuna', 'Tuna', 'تونة', 'svg:tuna'], ['tomato-paste', 'Tomato paste', 'معجون طماطم', 'svg:tomato-paste'],
    ['salt', 'Salt', 'ملح', '🧂'], ['spices', 'Spices', 'بهارات', '🌶️'], ['lentils', 'Lentils', 'عدس', 'svg:lentils'],
    ['fava-beans', 'Fava beans', 'فول', 'svg:fava-beans'], ['honey', 'Honey', 'عسل', '🍯'], ['jam', 'Jam', 'مربى', 'svg:jam'],
    ['ketchup', 'Ketchup', 'كاتشب', 'svg:ketchup'], ['mayonnaise', 'Mayonnaise', 'مايونيز', 'svg:mayonnaise'],
  ] },
  { id: 'snacks-sweets', icon: '🍫', en: 'Snacks & Sweets', ar: 'الحلويات والتسالي', items: [
    ['chocolate', 'Chocolate', 'شوكولاتة', '🍫'], ['biscuits', 'Biscuits', 'بسكويت', '🍪'], ['chips', 'Chips', 'شيبس', 'svg:chips'],
    ['dates', 'Dates', 'تمر', 'svg:dates'], ['nuts', 'Nuts', 'مكسرات', '🥜'], ['cereal', 'Breakfast cereal', 'حبوب إفطار', '🥣'],
    ['ice-cream', 'Ice cream', 'آيس كريم', '🍨'],
  ] },
  { id: 'bakery', icon: '🥖', en: 'Bakery', ar: 'المخبوزات', items: [
    ['bread', 'Bread', 'خبز', 'svg:bread'], ['toast-bread', 'Toast bread', 'خبز توست', '🍞'], ['samoli', 'Samoli', 'صامولي', '🥖'],
    ['croissant', 'Croissant', 'كرواسون', '🥐'], ['cake', 'Cake', 'كيك', '🍰'], ['tortilla', 'Tortilla', 'تورتيلا', 'svg:tortilla'],
  ] },
  { id: 'frozen', icon: '🧊', en: 'Frozen', ar: 'المجمدات', items: [
    ['frozen-vegetables', 'Frozen vegetables', 'خضار مجمدة', 'svg:frozen-vegetables'], ['frozen-fries', 'Frozen fries', 'بطاطس مجمدة', '🍟'],
    ['nuggets', 'Chicken nuggets', 'ناجتس دجاج', 'svg:nuggets'], ['burgers', 'Burgers', 'برجر', '🍔'],
    ['frozen-chicken', 'Frozen chicken', 'دجاج مجمد', 'svg:frozen-chicken'], ['paratha', 'Paratha', 'براتا', 'svg:paratha'],
  ] },
  { id: 'baby', icon: '🍼', en: 'Baby', ar: 'الطفل', items: [
    ['diapers', 'Diapers', 'حفاضات', 'svg:diapers'], ['baby-wipes', 'Baby wipes', 'مناديل مبللة', 'svg:baby-wipes'],
    ['baby-formula', 'Baby formula', 'حليب أطفال', '🍼'], ['baby-food', 'Baby food', 'أغذية أطفال', 'svg:baby-food'],
  ] },
  { id: 'beauty-health', icon: '🧴', en: 'Beauty & Health', ar: 'الجمال والصحة', items: [
    ['shampoo', 'Shampoo', 'شامبو', 'svg:shampoo'], ['soap', 'Soap', 'صابون', '🧼'], ['body-wash', 'Body wash', 'غسول الجسم', '🧴'],
    ['toothpaste', 'Toothpaste', 'معجون أسنان', 'svg:toothpaste'], ['toothbrush', 'Toothbrush', 'فرشاة أسنان', 'svg:toothbrush'],
    ['deodorant', 'Deodorant', 'مزيل عرق', 'svg:deodorant'], ['sanitary-pads', 'Sanitary pads', 'فوط صحية', 'svg:sanitary-pads'],
    ['razors', 'Razors', 'شفرات حلاقة', '🪒'],
  ] },
  { id: 'household', icon: '🧺', en: 'Household', ar: 'المنزل والتنظيف', items: [
    ['tissues', 'Tissues', 'مناديل', 'svg:tissues'], ['toilet-paper', 'Toilet paper', 'ورق تواليت', '🧻'],
    ['kitchen-towels', 'Kitchen towels', 'مناديل مطبخ', 'svg:kitchen-towels'], ['dish-soap', 'Dish soap', 'سائل غسيل الصحون', 'svg:dish-soap'],
    ['laundry-detergent', 'Laundry detergent', 'مسحوق غسيل', 'svg:laundry-detergent'], ['fabric-softener', 'Fabric softener', 'منعم ملابس', 'svg:fabric-softener'],
    ['bleach', 'Bleach', 'مبيض', 'svg:bleach'], ['floor-cleaner', 'Floor cleaner', 'منظف أرضيات', '🧹'],
    ['trash-bags', 'Trash bags', 'أكياس قمامة', 'svg:trash-bags'], ['aluminium-foil', 'Aluminium foil', 'ورق قصدير', 'svg:aluminium-foil'],
  ] },
// Every item has its OWN icon (owner, 2026-11-21/22): its emoji, or a drawing
// ("svg:<name>", quickIcons.js) where no emoji fits or the fitting one is
// taken. Emoji are kept to those phones have shown since 2019 (Unicode 12);
// newer ones (flatbread, olive, beans, toothbrush …) are drawn instead.
// An item without one would show its department's; `ownIcon` marks the rest.
].map((d) => ({
  ...d,
  items: d.items.map(([id, en, ar, icon]) => ({ id, en, ar, icon: icon || d.icon, ownIcon: Boolean(icon) })),
}));

export const QUICK_ITEMS = QUICK_DEPARTMENTS.flatMap((d) => d.items);
