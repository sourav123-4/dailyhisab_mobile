/**
 * Nutrition for everyday Indian food, Bengali and Hindi dishes included, per 100 g as eaten
 * (cooked dishes include typical home cooking oil). Values follow IFCT 2017 / standard Indian food
 * tables, rounded. Each food has the words people type for it (English, Romanised Bengali/Hindi,
 * Bengali script, Devanagari) and its usual serving sizes in grams.
 */
export type ServingUnit =
  | 'piece' | 'bowl' | 'katori' | 'plate' | 'cup' | 'glass' | 'tbsp' | 'tsp' | 'slice' | 'scoop' | 'handful' | 'packet';

export interface FoodEntry {
  id: string;
  name: string;
  /** Lowercase words and phrases that mean this food. */
  aliases: string[];
  /** Per 100 g (or 100 ml for drinks): kcal, protein g, carbs g, fat g. */
  per100: { kcal: number; protein: number; carbs: number; fats: number };
  /** The usual serving when no amount is given. */
  serving: { unit: ServingUnit; grams: number; label: string };
  /** Grams in one of each unit for this food, when it differs from the general sizes. */
  units?: Partial<Record<ServingUnit, number>>;
}

type Per = [kcal: number, protein: number, carbs: number, fats: number];

const food = (
  id: string,
  name: string,
  aliases: string[],
  [kcal, protein, carbs, fats]: Per,
  serving: [ServingUnit, number, string],
  units?: Partial<Record<ServingUnit, number>>,
): FoodEntry => ({
  id,
  name,
  aliases,
  per100: { kcal, protein, carbs, fats },
  serving: { unit: serving[0], grams: serving[1], label: serving[2] },
  units: { ...units, [serving[0]]: serving[1] },
});

/** Bowl and katori sizes for cooked dishes like dal and sabzi. */
const CURRY = { katori: 150, bowl: 200, cup: 150, plate: 250, tbsp: 15 };
const RICE = { katori: 150, bowl: 180, cup: 160, plate: 250, tbsp: 15, handful: 50 };

export const INDIAN_FOODS: FoodEntry[] = [
  // ---------- Rice, breads and grains ----------
  food('rice', 'Steamed rice', ['rice', 'white rice', 'plain rice', 'steamed rice', 'boiled rice', 'bhaat', 'bhat', 'bhath', 'chawal', 'chaawal', 'ভাত', 'चावल', 'भात'], [130, 2.7, 28, 0.3], ['plate', 250, '1 plate (250 g)'], RICE),
  food('brown_rice', 'Brown rice', ['brown rice', 'lal chawal'], [112, 2.6, 23, 0.9], ['bowl', 180, '1 bowl (180 g)'], RICE),
  food('jeera_rice', 'Jeera rice', ['jeera rice', 'zeera rice', 'जीरा राइस'], [160, 3, 28, 4], ['bowl', 180, '1 bowl (180 g)'], RICE),
  food('pulao', 'Veg pulao', ['pulao', 'pulav', 'polao', 'pulao rice', 'veg pulao', 'basanti polao', 'mishti polao', 'পোলাও', 'पुलाव'], [160, 3.2, 26, 5], ['plate', 250, '1 plate (250 g)'], RICE),
  food('khichdi', 'Khichdi', ['khichdi', 'khichri', 'khichadi', 'खिचड़ी'], [120, 4.5, 19, 3], ['bowl', 250, '1 bowl (250 g)'], RICE),
  food('khichuri', 'Bengali khichuri', ['khichuri', 'bhuna khichuri', 'bhoger khichuri', 'খিচুড়ি'], [150, 4.5, 20, 5.5], ['plate', 300, '1 plate (300 g)'], RICE),
  food('fried_rice', 'Veg fried rice', ['fried rice', 'veg fried rice'], [165, 3.5, 25, 5.5], ['plate', 300, '1 plate (300 g)'], RICE),
  food('egg_fried_rice', 'Egg fried rice', ['egg fried rice'], [170, 5.5, 24, 6], ['plate', 300, '1 plate (300 g)'], RICE),
  food('chicken_fried_rice', 'Chicken fried rice', ['chicken fried rice'], [175, 7, 22, 6.5], ['plate', 300, '1 plate (300 g)'], RICE),
  food('chicken_biryani', 'Chicken biryani', ['biryani', 'biriyani', 'chicken biryani', 'chicken biriyani', 'kolkata biryani', 'বিরিয়ানি', 'বিরিয়ানী', 'बिरयानी'], [170, 8, 20, 6.5], ['plate', 350, '1 plate (350 g)'], RICE),
  food('mutton_biryani', 'Mutton biryani', ['mutton biryani', 'mutton biriyani', 'gosht biryani'], [185, 8.5, 19, 8.5], ['plate', 350, '1 plate (350 g)'], RICE),
  food('veg_biryani', 'Veg biryani', ['veg biryani', 'veg biriyani', 'vegetable biryani'], [145, 3.5, 22, 4.5], ['plate', 350, '1 plate (350 g)'], RICE),
  food('egg_biryani', 'Egg biryani', ['egg biryani', 'egg biriyani', 'anda biryani'], [160, 6, 21, 6], ['plate', 350, '1 plate (350 g)'], RICE),
  food('curd_rice', 'Curd rice', ['curd rice', 'dahi chawal'], [120, 3, 18, 4], ['bowl', 200, '1 bowl (200 g)'], RICE),
  food('lemon_rice', 'Lemon rice', ['lemon rice'], [165, 3, 27, 5], ['bowl', 200, '1 bowl (200 g)'], RICE),
  food('panta_bhaat', 'Panta bhaat', ['panta bhaat', 'panta bhat', 'pantabhat', 'পান্তা ভাত'], [95, 2, 21, 0.3], ['plate', 300, '1 plate (300 g)'], RICE),

  food('roti', 'Roti / chapati', ['roti', 'chapati', 'chapatti', 'phulka', 'fulka', 'ruti', 'rooti', 'রুটি', 'रोटी', 'चपाती', 'फुलका'], [264, 8.5, 47, 4.5], ['piece', 40, '1 roti (40 g)']),
  food('butter_roti', 'Butter / ghee roti', ['butter roti', 'ghee roti', 'butter chapati', 'ghee chapati', 'butter phulka', 'makhan roti', 'ঘি রুটি', 'बटर रोटी', 'घी रोटी'], [305, 8, 43, 11], ['piece', 45, '1 roti with butter/ghee (45 g)']),
  food('tandoori_roti', 'Tandoori roti', ['tandoori roti', 'तंदूरी रोटी'], [290, 9, 52, 4.5], ['piece', 50, '1 roti (50 g)']),
  food('naan', 'Naan', ['naan', 'nan', 'plain naan', 'नान'], [290, 9, 50, 6], ['piece', 90, '1 naan (90 g)']),
  food('butter_naan', 'Butter / garlic naan', ['butter naan', 'garlic naan', 'garlic butter naan'], [320, 8.5, 49, 10], ['piece', 95, '1 naan (95 g)']),
  food('paratha', 'Plain paratha', ['paratha', 'parantha', 'porota', 'parota', 'plain paratha', 'tawa paratha', 'পরোটা', 'पराठा', 'परांठा'], [326, 7, 45, 13], ['piece', 60, '1 paratha (60 g)']),
  food('lachha_paratha', 'Lachha paratha', ['lachha paratha', 'laccha paratha', 'lachcha paratha'], [350, 7, 45, 16], ['piece', 70, '1 paratha (70 g)']),
  food('aloo_paratha', 'Aloo paratha', ['aloo paratha', 'alu paratha', 'aloo parantha', 'alur porota', 'आलू पराठा'], [230, 5, 32, 9], ['piece', 120, '1 paratha (120 g)']),
  food('paneer_paratha', 'Paneer paratha', ['paneer paratha', 'पनीर पराठा'], [260, 9, 30, 11.5], ['piece', 120, '1 paratha (120 g)']),
  food('gobi_paratha', 'Gobi paratha', ['gobi paratha', 'gobhi paratha', 'mooli paratha', 'methi paratha'], [220, 5, 31, 8.5], ['piece', 120, '1 paratha (120 g)']),
  food('puri', 'Puri / luchi', ['puri', 'poori', 'luchi', 'luchis', 'লুচি', 'পুরি', 'पूरी', 'पुरी'], [340, 6.5, 42, 16.5], ['piece', 22, '1 puri (22 g)']),
  food('bhatura', 'Bhatura', ['bhatura', 'bhature', 'भटूरा'], [330, 7, 45, 13], ['piece', 80, '1 bhatura (80 g)']),
  food('kachori', 'Kachori', ['kachori', 'kochuri', 'khasta kachori', 'কচুরি', 'कचौरी'], [400, 7.5, 45, 21], ['piece', 50, '1 kachori (50 g)']),
  food('radhaballavi', 'Radhaballavi', ['radhaballavi', 'radhaballabhi', 'radhaballobhi', 'রাধাবল্লভী'], [380, 8, 44, 19], ['piece', 45, '1 piece (45 g)']),
  food('bread', 'White bread', ['bread', 'white bread', 'toast', 'pauruti', 'pau ruti', 'pav', 'pao', 'bun', 'পাউরুটি', 'ब्रेड'], [265, 9, 49, 3.2], ['slice', 25, '1 slice (25 g)'], { piece: 25 }),
  food('brown_bread', 'Brown bread', ['brown bread', 'whole wheat bread', 'multigrain bread', 'atta bread'], [250, 10, 43, 3.5], ['slice', 28, '1 slice (28 g)'], { piece: 28 }),
  food('dosa', 'Plain dosa', ['dosa', 'plain dosa', 'dosai', 'डोसा'], [170, 4, 28, 4.5], ['piece', 90, '1 dosa (90 g)']),
  food('masala_dosa', 'Masala dosa', ['masala dosa', 'मसाला डोसा'], [165, 3.5, 24, 6], ['piece', 220, '1 dosa (220 g)']),
  food('idli', 'Idli', ['idli', 'idly', 'इडली'], [132, 4, 28, 0.5], ['piece', 40, '1 idli (40 g)']),
  food('vada', 'Medu vada', ['vada', 'medu vada', 'wada', 'वड़ा'], [300, 9, 30, 16], ['piece', 50, '1 vada (50 g)']),
  food('uttapam', 'Uttapam', ['uttapam', 'uthappam'], [160, 4.5, 26, 4.5], ['piece', 130, '1 uttapam (130 g)']),
  food('chilka_roti', 'Chilka roti (rice & dal pancake)', ['chilka', 'chilka roti', 'chilkha', 'chhilka', 'chilka pitha', 'চিলকা', 'चिलका', 'चिलका रोटी'], [180, 5, 33, 3], ['piece', 60, '1 chilka (60 g)']),
  food('besan_chilla', 'Besan chilla / cheela', ['chilla', 'cheela', 'chila', 'chilla besan', 'besan chilla', 'besan cheela', 'besan ka chilla', 'pudla', 'puda', 'omelette besan', 'बेसन चीला', 'चीला', 'चिल्ला'], [200, 9, 22, 8.5], ['piece', 70, '1 chilla (70 g)']),
  food('moong_chilla', 'Moong dal chilla / pesarattu', ['moong chilla', 'moong dal chilla', 'moong cheela', 'moong dal cheela', 'pesarattu', 'मूंग दाल चीला'], [170, 9.5, 20, 5.5], ['piece', 70, '1 chilla (70 g)']),
  food('suji_chilla', 'Suji / oats chilla', ['suji chilla', 'sooji chilla', 'rava chilla', 'oats chilla', 'suji cheela', 'rava dosa'], [180, 4.5, 26, 6.5], ['piece', 70, '1 chilla (70 g)']),
  food('thepla', 'Thepla', ['thepla', 'methi thepla', 'थेपला'], [300, 8, 42, 11], ['piece', 40, '1 thepla (40 g)']),
  food('kulcha', 'Kulcha', ['kulcha', 'amritsari kulcha', 'kulche', 'कुलचा'], [290, 8, 50, 6], ['piece', 90, '1 kulcha (90 g)']),
  food('bhakri', 'Jowar / bajra roti (bhakri)', ['bhakri', 'jowar roti', 'bajra roti', 'jowar bhakri', 'bajre ki roti', 'ragi roti', 'nachni roti', 'बाजरे की रोटी', 'ज्वार की रोटी'], [290, 9, 55, 4], ['piece', 50, '1 roti (50 g)']),
  food('makki_roti', 'Makki di roti', ['makki roti', 'makki di roti', 'makki ki roti', 'corn roti', 'मक्की की रोटी'], [300, 6, 52, 7.5], ['piece', 60, '1 roti (60 g)']),
  food('appam', 'Appam', ['appam', 'appams', 'aapam', 'hoppers'], [140, 2.5, 27, 2.5], ['piece', 60, '1 appam (60 g)']),
  food('pongal', 'Pongal', ['pongal', 'ven pongal', 'khara pongal'], [150, 4.5, 20, 5.5], ['bowl', 200, '1 bowl (200 g)'], CURRY),
  food('sabudana_khichdi', 'Sabudana khichdi', ['sabudana', 'sabudana khichdi', 'sago khichdi', 'sabu dana', 'साबूदाना खिचड़ी'], [200, 2.5, 33, 6.5], ['bowl', 180, '1 bowl (180 g)'], CURRY),
  food('misal_pav', 'Misal pav', ['misal', 'misal pav', 'मिसल पाव'], [160, 6, 20, 6.5], ['plate', 350, '1 plate (350 g)']),
  food('litti', 'Litti (with chokha)', ['litti', 'litti chokha', 'litti chokha', 'baati', 'bati chokha', 'dal baati', 'लिट्टी', 'लिट्टी चोखा'], [280, 8, 40, 10], ['piece', 80, '1 litti (80 g)']),
  food('sattu', 'Sattu drink (sharbat)', ['sattu drink', 'sattu sharbat', 'sattu ka sharbat', 'sattu pani'], [50, 2.8, 8.5, 0.6], ['glass', 250, '1 glass (250 ml)'], { cup: 200 }),
  food('sattu_powder', 'Sattu (roasted chana powder)', ['sattu', 'sattu powder', 'chana sattu', 'roasted chana powder', 'sattu flour', 'ছাতু', 'সাতু', 'सत्तू'], [390, 21, 63, 5.5], ['tbsp', 15, '1 tbsp (15 g)'], { scoop: 30, katori: 50, bowl: 60 }),
  food('bread_omelette', 'Bread omelette', ['bread omelette', 'bread omlet', 'bread amlet', 'bread egg', 'egg toast', 'french toast', 'anda bread'], [230, 10, 20, 12], ['piece', 150, '1 bread omelette (150 g)']),
  food('pitha', 'Pitha / patishapta', ['pitha', 'pithe', 'patishapta', 'puli pitha', 'bhapa pitha', 'পিঠে', 'পাটিসাপটা'], [250, 4.5, 40, 8], ['piece', 60, '1 pitha (60 g)']),
  food('nimki', 'Nimki / mathri', ['nimki', 'mathri', 'mathi', 'namak para', 'namakpara', 'নিমকি', 'मठरी'], [480, 8, 55, 25], ['handful', 30, '1 handful (30 g)'], { piece: 10, katori: 50 }),
  food('dalpuri', 'Dal puri / dal paratha', ['dalpuri', 'dal puri', 'dal paratha', 'daal puri', 'ডালপুরি'], [300, 8, 42, 11], ['piece', 70, '1 piece (70 g)']),
  food('ragi_mudde', 'Ragi mudde / ragi ball', ['ragi mudde', 'ragi ball', 'ragi', 'nachni', 'finger millet'], [110, 3, 23, 0.6], ['piece', 150, '1 ball (150 g)']),
  food('khakhra', 'Khakhra', ['khakhra', 'khakra', 'खाखरा'], [420, 11, 62, 14], ['piece', 15, '1 khakhra (15 g)']),
  food('chikki', 'Peanut chikki', ['chikki', 'gajak', 'til chikki', 'peanut chikki', 'चिक्की', 'গজক'], [500, 13, 55, 25], ['piece', 20, '1 piece (20 g)']),
  food('upma', 'Upma', ['upma', 'uppma', 'उपमा'], [140, 3.5, 20, 5], ['bowl', 200, '1 bowl (200 g)'], CURRY),
  food('poha', 'Poha', ['poha', 'pohe', 'चिवड़ा पोहा', 'पोहा'], [150, 3, 25, 4.5], ['bowl', 180, '1 bowl (180 g)'], { ...CURRY, plate: 180 }),
  food('oats', 'Oats (dry)', ['oats', 'oatmeal', 'rolled oats', 'porridge', 'daliya oats', 'ওটস', 'ओट्स'], [389, 13, 67, 7], ['bowl', 40, '1 bowl (40 g dry)'], { cup: 80, tbsp: 8 }),
  food('masala_oats', 'Masala oats (cooked)', ['masala oats', 'saffola masala oats', 'cooked oats'], [115, 3.5, 19, 2.5], ['bowl', 200, '1 bowl (200 g)'], CURRY),
  food('daliya', 'Daliya (cooked)', ['daliya', 'dalia', 'broken wheat', 'दलिया'], [110, 3.5, 21, 1.5], ['bowl', 200, '1 bowl (200 g)'], CURRY),
  food('cornflakes', 'Cornflakes / muesli', ['cornflakes', 'corn flakes', 'muesli', 'cereal', 'chocos'], [380, 7.5, 84, 1.5], ['bowl', 30, '1 bowl (30 g)']),
  food('muri', 'Puffed rice (muri)', ['muri', 'moori', 'murmura', 'puffed rice', 'kurmura', 'মুড়ি', 'मुरमुरा'], [390, 6.3, 89, 0.5], ['bowl', 30, '1 bowl (30 g)'], { cup: 15, handful: 10, katori: 25, plate: 50 }),
  food('jhalmuri', 'Jhal muri', ['jhalmuri', 'jhal muri', 'jhaal muri', 'masala muri', 'ঝালমুড়ি', 'ঝাল মুড়ি'], [330, 7, 55, 9.5], ['bowl', 70, '1 bowl (70 g)'], { packet: 70, plate: 100 }),
  food('chire', 'Flattened rice (chire, dry)', ['chire', 'chira', 'chida', 'chura', 'flattened rice', 'চিড়ে', 'চিঁড়া'], [350, 6.5, 77, 1.2], ['bowl', 50, '1 bowl (50 g dry)']),
  food('doi_chire', 'Doi chire (curd & flattened rice)', ['doi chire', 'doi chira', 'dahi chura', 'দই চিড়ে'], [120, 3.5, 22, 2], ['bowl', 250, '1 bowl (250 g)']),
  food('maggi', 'Instant noodles (Maggi)', ['maggi', 'instant noodles', 'noodles packet', 'yippee', 'ম্যাগি', 'मैगी'], [445, 10, 61, 17.5], ['packet', 70, '1 packet (70 g)'], { plate: 70, bowl: 70, piece: 70 }),
  food('chowmein', 'Veg chowmein', ['chowmein', 'chow mein', 'chaumin', 'choumin', 'chowmin', 'noodles', 'hakka noodles', 'veg chowmein', 'veg noodles', 'চাউমিন', 'चाउमीन'], [155, 4, 22, 5.5], ['plate', 250, '1 plate (250 g)'], RICE),
  food('egg_chowmein', 'Egg chowmein', ['egg chowmein', 'egg chaumin', 'egg noodles', 'egg hakka noodles'], [165, 6, 21, 6], ['plate', 250, '1 plate (250 g)'], RICE),
  food('chicken_chowmein', 'Chicken chowmein', ['chicken chowmein', 'chicken chaumin', 'chicken noodles', 'chicken hakka noodles'], [170, 7.5, 20, 6.5], ['plate', 250, '1 plate (250 g)'], RICE),
  food('pasta', 'Pasta (cooked)', ['pasta', 'macaroni', 'spaghetti', 'penne'], [158, 5.8, 31, 0.9], ['bowl', 180, '1 bowl (180 g)'], RICE),
  food('sauce_pasta', 'Pasta in sauce', ['white sauce pasta', 'red sauce pasta', 'cheese pasta', 'masala pasta'], [175, 5.5, 20, 8], ['plate', 250, '1 plate (250 g)'], RICE),

  // ---------- Dal and legumes ----------
  food('dal', 'Dal (toor / masoor)', ['dal', 'daal', 'dhal', 'dāl', 'toor dal', 'arhar dal', 'tur dal', 'masoor dal', 'musur dal', 'mushur dal', 'lentils', 'lentil soup', 'yellow dal', 'ডাল', 'মুসুর ডাল', 'दाल', 'अरहर दाल', 'मसूर दाल'], [104, 5.5, 13, 3.3], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('moong_dal', 'Moong dal', ['moong dal', 'mung dal', 'moog dal', 'muger dal', 'mug dal', 'মুগ ডাল', 'মুগের ডাল', 'मूंग दाल'], [95, 6, 12.5, 2.5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('dal_tadka', 'Dal tadka / dal fry', ['dal tadka', 'dal fry', 'tadka dal', 'dal fri', 'दाल तड़का', 'दाल फ्राई'], [120, 6, 14, 4.5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('dal_makhani', 'Dal makhani', ['dal makhani', 'dal makhni', 'maa ki dal', 'kali dal', 'दाल मखनी'], [140, 5.5, 13, 7.5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('cholar_dal', 'Cholar dal', ['cholar dal', 'chholar dal', 'chana dal', 'channa dal', 'ছোলার ডাল', 'चना दाल'], [150, 7, 19, 5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('rajma', 'Rajma curry', ['rajma', 'rajmah', 'kidney beans', 'rajma masala', 'राजमा'], [125, 6, 17, 3.8], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('chole', 'Chole / chana masala', ['chole', 'chhole', 'chana masala', 'chickpea curry', 'kabuli chana', 'chana', 'chickpeas', 'छोले', 'चना मसाला'], [150, 7, 19, 5.5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('ghugni', 'Ghugni', ['ghugni', 'ghughni', 'ঘুগনি'], [130, 6.5, 18, 3.5], ['bowl', 150, '1 bowl (150 g)'], CURRY),
  food('kadhi', 'Kadhi', ['kadhi', 'kadi', 'kadhi pakora', 'कढ़ी'], [90, 3, 9, 4.5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('sambar', 'Sambar', ['sambar', 'sambhar', 'सांभर'], [65, 3, 9, 2], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('sprouts', 'Sprouts chaat', ['sprouts', 'moong sprouts', 'sprout salad', 'ankurit moong'], [100, 7, 15, 1.5], ['bowl', 100, '1 bowl (100 g)']),
  food('soya_chunks', 'Soya chunks (dry)', ['soya chunks', 'soy chunks', 'soya', 'nutrela', 'meal maker', 'soyabean chunks', 'সয়াবিন', 'सोया चंक्स'], [345, 52, 33, 0.5], ['katori', 30, '1 katori (30 g dry)'], { bowl: 50, handful: 20 }),
  food('soya_curry', 'Soya chunks curry', ['soya curry', 'soya bean curry', 'soyabean curry', 'soyabean sabzi', 'soya sabzi', 'nutrela curry', 'সয়াবিনের তরকারি', 'सोयाबीन की सब्जी'], [130, 12, 11, 4], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('kala_chana', 'Kala chana (boiled)', ['kala chana', 'boiled chana', 'black chana', 'chana boiled', 'kala chola', 'সেদ্ধ ছোলা', 'काला चना'], [164, 8.9, 27, 2.6], ['katori', 100, '1 katori (100 g)'], CURRY),

  // ---------- Vegetables and paneer ----------
  food('mixed_veg', 'Mixed veg sabzi', ['sabzi', 'sabji', 'subzi', 'tarkari', 'torkari', 'mixed veg', 'mix veg', 'vegetable curry', 'veg curry', 'tarkari', 'তরকারি', 'सब्जी', 'सब्ज़ी'], [100, 2.5, 10, 5.5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('aloo_bhaja', 'Aloo bhaja (fried potato)', ['aloo bhaja', 'alu bhaja', 'aloo fry', 'alu fry', 'potato fry', 'আলু ভাজা', 'आलू फ्राई'], [270, 3.5, 32, 14.5], ['katori', 80, '1 katori (80 g)']),
  food('aloo_posto', 'Aloo posto', ['aloo posto', 'alu posto', 'posto', 'আলু পোস্ত', 'পোস্ত'], [160, 3.5, 17, 9], ['katori', 120, '1 katori (120 g)'], CURRY),
  food('aloo_sabzi', 'Aloo sabzi', ['aloo sabzi', 'aloo ki sabzi', 'aloo curry', 'alur torkari', 'aloo', 'alu', 'potato curry', 'potato', 'potatoes', 'আলু', 'आलू', 'आलू की सब्जी'], [110, 2, 15, 4.8], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('dum_aloo', 'Dum aloo', ['dum aloo', 'dum alu', 'aloor dom', 'alur dom', 'আলুর দম', 'दम आलू'], [140, 2.5, 15, 8], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('aloo_gobi', 'Aloo gobi', ['aloo gobi', 'aloo gobhi', 'alu gobi', 'phulkopir torkari', 'phulkopi', 'gobi', 'gobhi', 'cauliflower', 'ফুলকপি', 'आलू गोभी', 'गोभी'], [110, 2.5, 11, 6.5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('aloo_matar', 'Aloo matar', ['aloo matar', 'aloo mutter', 'matar', 'peas curry', 'आलू मटर'], [120, 3.5, 14, 6], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('bhindi', 'Bhindi sabzi', ['bhindi', 'okra', 'bhindi masala', 'bhindi fry', 'dherosh', 'dherosh bhaja', 'ভেন্ডি', 'ঢেঁড়স', 'भिंडी'], [120, 2.5, 9, 8.5], ['katori', 120, '1 katori (120 g)'], CURRY),
  food('baingan_bharta', 'Baingan bharta', ['baingan bharta', 'baingan', 'begun pora', 'begun bharta', 'brinjal', 'eggplant', 'बैंगन भर्ता', 'बैंगन', 'বেগুন পোড়া'], [100, 2, 8, 7], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('begun_bhaja', 'Begun bhaja (fried brinjal)', ['begun bhaja', 'baingan fry', 'brinjal fry', 'বেগুন ভাজা'], [200, 1.5, 9, 18], ['piece', 40, '1 slice (40 g)']),
  food('potol', 'Potol (pointed gourd) curry / fry', ['potol', 'parwal', 'potol bhaja', 'potoler dalna', 'পটল', 'পটল ভাজা', 'परवल'], [140, 2, 9, 11], ['katori', 120, '1 katori (120 g)'], CURRY),
  food('lau', 'Lau / lauki sabzi', ['lau', 'lauki', 'lau ghonto', 'louki', 'bottle gourd', 'ghiya', 'doodhi', 'লাউ', 'লাউ ঘন্ট', 'लौकी'], [70, 1.5, 7, 4], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('shukto', 'Shukto', ['shukto', 'sukto', 'শুক্তো'], [90, 2.5, 9, 5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('labra', 'Labra / chorchori', ['labra', 'labda', 'chorchori', 'chochori', 'charchari', 'লাবড়া', 'চচ্চড়ি'], [90, 2.3, 10, 4.5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('ghonto', 'Ghonto (mochar / bandhakopi)', ['ghonto', 'mochar ghonto', 'mocha', 'bandhakopi', 'badhakopi', 'cabbage', 'patta gobhi', 'বাঁধাকপি', 'মোচার ঘন্ট', 'पत्ता गोभी'], [100, 2.5, 10, 5.5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('shaak', 'Shaak / saag', ['shaak', 'shak', 'saak', 'saag', 'shak bhaja', 'palong shaak', 'lal shak', 'greens', 'spinach', 'palak', 'methi', 'শাক', 'পালং শাক', 'साग', 'पालक'], [80, 3, 5, 5.5], ['katori', 100, '1 katori (100 g)'], CURRY),
  food('sarson_saag', 'Sarson ka saag', ['sarson ka saag', 'sarson saag', 'सरसों का साग'], [110, 3.5, 7, 7.5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('dhokar_dalna', 'Dhokar dalna', ['dhokar dalna', 'dhoka', 'ধোকার ডালনা'], [170, 7, 17, 8.5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('jhinge_posto', 'Jhinge posto', ['jhinge posto', 'jhinge', 'ridge gourd', 'tori', 'ঝিঙে পোস্ত'], [120, 3.5, 7, 9], ['katori', 120, '1 katori (120 g)'], CURRY),
  food('paneer', 'Paneer (raw)', ['paneer', 'cottage cheese', 'chhena', 'ছানা', 'পনির', 'पनीर'], [265, 18, 3.5, 20], ['piece', 100, '100 g'], { katori: 100, bowl: 150, cup: 120 }),
  food('chanar_dalna', 'Chanar dalna (paneer curry)', ['chanar dalna', 'chhanar dalna', 'paneer curry', 'paneer sabzi', 'ছানার ডালনা'], [170, 8, 8, 12], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('palak_paneer', 'Palak paneer', ['palak paneer', 'saag paneer', 'पालक पनीर'], [160, 8, 6, 12], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('paneer_butter_masala', 'Paneer butter masala', ['paneer butter masala', 'paneer makhani', 'shahi paneer', 'butter paneer', 'पनीर बटर मसाला', 'शाही पनीर'], [235, 9, 9, 18], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('matar_paneer', 'Matar paneer', ['matar paneer', 'mutter paneer', 'मटर पनीर'], [170, 8, 9, 11.5], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('kadai_paneer', 'Kadai paneer', ['kadai paneer', 'karahi paneer', 'chilli paneer', 'कड़ाही पनीर'], [200, 10, 7, 15], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('paneer_bhurji', 'Paneer bhurji', ['paneer bhurji', 'पनीर भुर्जी'], [230, 13, 5, 18], ['katori', 120, '1 katori (120 g)'], CURRY),
  food('paneer_tikka', 'Paneer tikka', ['paneer tikka', 'पनीर टिक्का'], [220, 15, 5, 16], ['piece', 30, '1 piece (30 g)'], { plate: 180 }),
  food('tofu', 'Tofu', ['tofu', 'soya paneer', 'टोफू'], [120, 13, 3, 7], ['piece', 100, '100 g'], { katori: 100 }),
  food('salad', 'Green salad', ['salad', 'green salad', 'cucumber', 'kheera', 'sosa', 'shosha', 'tomato', 'onion', 'veggies', 'vegetables', 'broccoli', 'carrot', 'gajar', 'সালাদ', 'শসা', 'सलाद', 'खीरा'], [25, 1, 5, 0.2], ['bowl', 150, '1 bowl (150 g)'], CURRY),
  food('raita', 'Raita', ['raita', 'boondi raita', 'रायता'], [75, 3, 6, 4], ['katori', 100, '1 katori (100 g)'], CURRY),

  // ---------- Eggs ----------
  food('egg', 'Boiled egg', ['egg', 'boiled egg', 'egg boiled', 'anda', 'ubla anda', 'dim', 'deem', 'dim sheddho', 'dim seddho', 'dim siddho', 'ডিম', 'ডিম সেদ্ধ', 'অন্ডা', 'अंडा', 'उबला अंडा'], [150, 12.6, 1.1, 10.6], ['piece', 50, '1 egg (50 g)']),
  food('omelette', 'Omelette / fried egg', ['egg omelette', 'egg omelet', 'egg omlet', 'omelette', 'omelet', 'omlet', 'amlet', 'fried egg', 'egg fry', 'half fry', 'full fry', 'bullseye', 'dim bhaja', 'dimer omlet', 'mamlet', 'ডিম ভাজা', 'অমলেট', 'आमलेट', 'ऑमलेट'], [190, 11, 1.5, 15.5], ['piece', 60, '1 egg omelette (60 g)']),
  food('egg_bhurji', 'Egg bhurji / scrambled', ['egg bhurji', 'anda bhurji', 'scrambled egg', 'scrambled eggs', 'dim bhurji', 'अंडा भुर्जी'], [200, 11.5, 3, 15.5], ['katori', 100, '1 katori (100 g, 2 eggs)']),
  food('egg_curry', 'Egg curry (dimer dalna)', ['egg curry', 'anda curry', 'dimer dalna', 'dimer jhol', 'dim curry', 'dimer kosha', 'ডিমের ডালনা', 'ডিমের ঝোল', 'अंडा करी'], [150, 8, 5, 11], ['piece', 120, '1 egg with gravy (120 g)'], CURRY),
  food('egg_white', 'Egg white', ['egg white', 'egg whites', 'white of egg'], [52, 11, 0.7, 0.2], ['piece', 33, '1 white (33 g)']),

  // ---------- Chicken, mutton, fish ----------
  food('chicken_curry', 'Chicken curry', ['chicken curry', 'chicken', 'murgh', 'murg', 'murgi', 'murgir jhol', 'murgir mangsho', 'chicken jhol', 'chicken masala', 'home chicken', 'মুরগি', 'মুরগির ঝোল', 'মুরগির মাংস', 'চিকেন', 'चिकन', 'चिकन करी', 'मुर्ग'], [145, 13, 4, 8.5], ['bowl', 200, '1 bowl (200 g, 3-4 pieces)'], { ...CURRY, piece: 80 }),
  food('chicken_kosha', 'Chicken kosha', ['chicken kosha', 'kosha chicken', 'chicken bhuna', 'bhuna chicken', 'চিকেন কষা'], [190, 16, 4, 12.5], ['bowl', 200, '1 bowl (200 g)'], { ...CURRY, piece: 80 }),
  food('butter_chicken', 'Butter chicken', ['butter chicken', 'murgh makhani', 'chicken makhani', 'chicken tikka masala', 'बटर चिकन'], [200, 13, 6, 14], ['bowl', 200, '1 bowl (200 g)'], { ...CURRY, piece: 80 }),
  food('chicken_breast', 'Chicken breast (grilled / boiled)', ['chicken breast', 'grilled chicken', 'boiled chicken', 'chicken boiled', 'chicken grilled', 'roast chicken', 'baked chicken'], [160, 31, 0, 3.8], ['piece', 150, '150 g'], { katori: 120, bowl: 150 }),
  food('tandoori_chicken', 'Tandoori chicken', ['tandoori chicken', 'tandoori', 'chicken tandoori', 'तंदूरी चिकन'], [165, 25, 3, 6], ['piece', 150, '1 leg piece (150 g)'], { plate: 300 }),
  food('chicken_tikka', 'Chicken tikka / kebab', ['chicken tikka', 'chicken kebab', 'chicken kabab', 'reshmi kebab', 'malai tikka', 'seekh kebab', 'kebab', 'kabab'], [150, 24, 3, 5], ['piece', 30, '1 piece (30 g)'], { plate: 180 }),
  food('chilli_chicken', 'Chilli chicken', ['chilli chicken', 'chili chicken', 'chicken 65', 'chicken manchurian', 'dragon chicken'], [210, 15, 10, 12.5], ['plate', 200, '1 plate (200 g)'], { ...CURRY, piece: 30 }),
  food('chicken_roll', 'Chicken roll (kathi roll)', ['chicken roll', 'kathi roll', 'chicken kathi roll', 'chicken egg roll', 'চিকেন রোল'], [240, 10, 25, 11], ['piece', 200, '1 roll (200 g)']),
  food('egg_roll', 'Egg roll', ['egg roll', 'anda roll', 'এগ রোল', 'ডিম রোল'], [240, 8, 26, 11.5], ['piece', 180, '1 roll (180 g)']),
  food('veg_roll', 'Veg / paneer roll', ['veg roll', 'paneer roll', 'veg kathi roll', 'frankie', 'wrap'], [230, 6.5, 30, 9.5], ['piece', 180, '1 roll (180 g)']),
  food('chicken_cutlet', 'Chicken cutlet / fried chicken', ['chicken cutlet', 'cutlet', 'fried chicken', 'chicken fry', 'kfc', 'chicken nuggets', 'nuggets', 'chicken pakora', 'kabiraji', 'chicken kabiraji'], [250, 14, 17, 14], ['piece', 80, '1 piece (80 g)']),
  food('mutton_curry', 'Mutton curry', ['mutton curry', 'mutton', 'mangsho', 'mangshor jhol', 'mutton jhol', 'goat curry', 'gosht', 'meat curry', 'মাংস', 'মটন', 'মাংসের ঝোল', 'मटन', 'गोश्त'], [190, 15, 3, 13], ['bowl', 200, '1 bowl (200 g)'], { ...CURRY, piece: 80 }),
  food('kosha_mangsho', 'Kosha mangsho', ['kosha mangsho', 'kosha mangso', 'mutton kosha', 'kosha mutton', 'bhuna gosht', 'mutton rogan josh', 'rogan josh', 'কষা মাংস'], [230, 17, 4, 16.5], ['bowl', 200, '1 bowl (200 g)'], { ...CURRY, piece: 80 }),
  food('keema', 'Keema', ['keema', 'kheema', 'qeema', 'mince', 'kima', 'কিমা', 'कीमा'], [200, 15, 4, 14], ['katori', 150, '1 katori (150 g)'], CURRY),
  food('fish_curry', 'Fish curry (macher jhol)', ['fish curry', 'fish', 'macher jhol', 'macher jhool', 'machher jhol', 'maach', 'mach', 'machh', 'machli', 'machhli', 'rui', 'rohu', 'katla', 'catla', 'pabda', 'tangra', 'parshe', 'tilapia', 'fish jhol', 'মাছ', 'মাছের ঝোল', 'রুই', 'কাতলা', 'মাছের', 'मछली', 'मछली करी'], [110, 12, 3, 5.5], ['piece', 120, '1 piece with gravy (120 g)'], { ...CURRY, piece: 120 }),
  food('macher_kalia', 'Macher kalia / doi maach', ['macher kalia', 'kalia', 'doi maach', 'doi mach', 'doi machh', 'fish kalia', 'মাছের কালিয়া', 'দই মাছ'], [160, 13, 5, 10], ['piece', 130, '1 piece with gravy (130 g)'], { ...CURRY, piece: 130 }),
  food('fish_fry', 'Fish fry', ['fish fry', 'machh bhaja', 'mach bhaja', 'macher bhaja', 'maach bhaja', 'fish fried', 'bhetki fry', 'fish finger', 'fish fingers', 'মাছ ভাজা', 'ফিশ ফ্রাই', 'फिश फ्राई'], [230, 15, 14, 13], ['piece', 80, '1 piece (80 g)']),
  food('shorshe_ilish', 'Shorshe ilish (hilsa in mustard)', ['shorshe ilish', 'sorshe ilish', 'ilish', 'hilsa', 'ilish macher jhol', 'ilish bhapa', 'ইলিশ', 'সর্ষে ইলিশ'], [240, 15, 3, 19], ['piece', 100, '1 piece (100 g)'], CURRY),
  food('ilish_bhaja', 'Ilish bhaja (fried hilsa)', ['ilish bhaja', 'ilish fry', 'hilsa fry', 'ইলিশ ভাজা'], [300, 18, 2, 25], ['piece', 80, '1 piece (80 g)']),
  food('prawn_curry', 'Prawn curry (chingri)', ['prawn curry', 'prawn', 'prawns', 'shrimp', 'chingri', 'chingri malai curry', 'malai curry', 'chingri macher malaikari', 'jhinga', 'চিংড়ি', 'চিংড়ি মালাইকারি', 'झींगा'], [170, 12, 5, 11.5], ['katori', 150, '1 katori (150 g)'], { ...CURRY, piece: 25 }),
  food('grilled_fish', 'Fish (grilled / steamed)', ['grilled fish', 'steamed fish', 'baked fish', 'salmon', 'fish fillet', 'tuna'], [130, 22, 0, 4.5], ['piece', 150, '150 g']),

  // ---------- Dairy, drinks, fats, sugar ----------
  food('milk', 'Milk (toned)', ['milk', 'doodh', 'dudh', 'toned milk', 'cow milk', 'full cream milk', 'দুধ', 'दूध'], [60, 3.2, 4.7, 3.2], ['glass', 250, '1 glass (250 ml)'], { cup: 200, tbsp: 15, katori: 150 }),
  food('skim_milk', 'Skimmed milk', ['skim milk', 'skimmed milk', 'double toned milk', 'low fat milk'], [38, 3.4, 5, 0.5], ['glass', 250, '1 glass (250 ml)'], { cup: 200 }),
  food('curd', 'Curd / dahi', ['curd', 'dahi', 'doi', 'tok doi', 'yogurt', 'yoghurt', 'plain curd', 'দই', 'টক দই', 'दही'], [60, 3.1, 4.4, 3.3], ['katori', 100, '1 katori (100 g)'], { bowl: 150, cup: 200, tbsp: 15 }),
  food('greek_yogurt', 'Greek yogurt / hung curd', ['greek yogurt', 'greek yoghurt', 'hung curd', 'skyr'], [73, 10, 4, 2], ['cup', 150, '1 cup (150 g)'], { katori: 100, bowl: 150 }),
  food('mishti_doi', 'Mishti doi (sweet curd)', ['mishti doi', 'misti doi', 'sweet curd', 'sweet dahi', 'মিষ্টি দই'], [140, 4, 22, 4], ['cup', 100, '1 cup (100 g)'], { katori: 100, bowl: 150 }),
  food('lassi', 'Sweet lassi', ['lassi', 'sweet lassi', 'mango lassi', 'লস্যি', 'लस्सी'], [90, 3, 14, 2.5], ['glass', 250, '1 glass (250 ml)'], { cup: 200 }),
  food('buttermilk', 'Buttermilk / chaas', ['buttermilk', 'chaas', 'chhach', 'chhaas', 'ghol', 'masala chaas', 'ঘোল', 'छाछ'], [30, 1.5, 2.5, 1.5], ['glass', 250, '1 glass (250 ml)'], { cup: 200 }),
  food('tea', 'Tea with milk & sugar (chai)', ['tea', 'chai', 'cha', 'milk tea', 'masala chai', 'cutting chai', 'চা', 'चाय'], [45, 1.5, 6.5, 1.5], ['cup', 120, '1 cup (120 ml)'], { glass: 150 }),
  food('black_tea', 'Black / lemon / green tea', ['black tea', 'lemon tea', 'green tea', 'liquor cha', 'lal cha', 'লাল চা', 'ग्रीन टी'], [4, 0, 1, 0], ['cup', 150, '1 cup (150 ml)']),
  food('coffee', 'Coffee with milk & sugar', ['coffee', 'milk coffee', 'cold coffee', 'filter coffee', 'cappuccino', 'latte', 'কফি', 'कॉफी'], [50, 2, 7, 1.7], ['cup', 150, '1 cup (150 ml)'], { glass: 250 }),
  food('black_coffee', 'Black coffee', ['black coffee', 'americano', 'espresso'], [2, 0.2, 0.3, 0], ['cup', 150, '1 cup (150 ml)']),
  food('whey', 'Whey protein', ['whey', 'whey protein', 'protein shake', 'protein powder', 'isolate', 'whey shake'], [380, 75, 9, 4.5], ['scoop', 32, '1 scoop (32 g)'], { tbsp: 10 }),
  food('cheese', 'Cheese', ['cheese', 'cheese slice', 'cheddar', 'mozzarella', 'cheese cube'], [300, 18, 6, 23], ['slice', 20, '1 slice (20 g)'], { piece: 20, tbsp: 10 }),
  food('butter', 'Butter', ['butter', 'makhan', 'makkhan', 'মাখন', 'मक्खन'], [720, 0.9, 0.1, 80], ['tsp', 5, '1 tsp (5 g)'], { tbsp: 14, piece: 10, slice: 10 }),
  food('ghee', 'Ghee', ['ghee', 'ghi', 'desi ghee', 'ঘি', 'घी'], [900, 0, 0, 100], ['tsp', 5, '1 tsp (5 g)'], { tbsp: 14 }),
  food('oil', 'Cooking oil', ['oil', 'mustard oil', 'sorser tel', 'tel', 'olive oil', 'refined oil', 'তেল', 'तेल'], [884, 0, 0, 100], ['tsp', 5, '1 tsp (5 g)'], { tbsp: 14 }),
  food('sugar', 'Sugar', ['sugar', 'chini', 'cheeni', 'চিনি', 'चीनी'], [400, 0, 100, 0], ['tsp', 4, '1 tsp (4 g)'], { tbsp: 12, cup: 200 }),
  food('jaggery', 'Jaggery (gur)', ['jaggery', 'gur', 'gud', 'nolen gur', 'গুড়', 'गुड़'], [380, 0.4, 95, 0.1], ['piece', 10, '1 piece (10 g)'], { tsp: 5, tbsp: 15 }),
  food('honey', 'Honey', ['honey', 'madhu', 'shahad', 'মধু', 'शहद'], [304, 0.3, 82, 0], ['tsp', 7, '1 tsp (7 g)'], { tbsp: 21 }),
  food('soft_drink', 'Soft drink', ['coke', 'pepsi', 'thums up', 'thumbs up', 'sprite', 'fanta', 'cold drink', 'soft drink', 'soda', 'cola', 'limca', 'mountain dew', 'কোল্ড ড্রিংক'], [42, 0, 10.6, 0], ['glass', 250, '1 glass (250 ml)'], { cup: 200, packet: 300 }),
  food('juice', 'Fruit juice', ['juice', 'fruit juice', 'orange juice', 'mango juice', 'frooti', 'maaza', 'apple juice', 'mosambi juice', 'জুস', 'जूस'], [50, 0.3, 12, 0.1], ['glass', 250, '1 glass (250 ml)'], { cup: 200, packet: 200 }),
  food('sugarcane_juice', 'Sugarcane juice', ['sugarcane juice', 'ganne ka juice', 'akher rosh', 'আখের রস'], [70, 0.2, 17, 0.1], ['glass', 250, '1 glass (250 ml)']),
  food('coconut_water', 'Coconut water', ['coconut water', 'daab', 'dab', 'daber jol', 'nariyal pani', 'ডাবের জল', 'নারকেল জল', 'नारियल पानी'], [19, 0.7, 3.7, 0.2], ['glass', 250, '1 glass (250 ml)'], { piece: 300 }),
  food('milkshake', 'Milkshake', ['milkshake', 'milk shake', 'banana shake', 'mango shake', 'shake', 'smoothie'], [90, 3, 15, 2], ['glass', 300, '1 glass (300 ml)']),
  food('water', 'Water', ['water', 'drinking water', 'plain water', 'warm water', 'cold water', 'pani', 'paani', 'jol', 'jal', 'জল', 'পানি', 'पानी'], [0, 0, 0, 0], ['glass', 250, '1 glass (250 ml)'], { cup: 200, packet: 500 }),

  // ---------- Thalis & meal combos ----------
  food('veg_thali', 'Veg thali', ['veg thali', 'indian thali', 'bengali thali', 'south indian thali', 'north indian thali', 'lunch thali', 'dinner thali', 'simple thali', 'normal thali', 'regular thali', 'special thali', 'deluxe thali', 'maharaja thali', 'thali meal', 'নিরামিষ থালি', 'वेज थाली'], [130, 4.2, 20, 3.8], ['plate', 600, '1 thali (600 g)'], { bowl: 450 }),
  food('chicken_thali', 'Chicken thali', ['chicken thali', 'non veg thali', 'nonveg thali', 'চিকেন থালি', 'चिकन थाली'], [155, 8.5, 18, 5.5], ['plate', 650, '1 thali (650 g)'], { bowl: 500 }),
  food('mutton_thali', 'Mutton thali', ['mutton thali', 'mangsho thali', 'মটন থালি', 'मटन थाली'], [175, 9, 17, 7.8], ['plate', 650, '1 thali (650 g)']),
  food('fish_thali', 'Fish thali', ['fish thali', 'macher thali', 'মাছের থালি'], [140, 7.5, 18, 4.2], ['plate', 650, '1 thali (650 g)']),
  food('egg_thali', 'Egg thali', ['egg thali', 'dim thali', 'ডিমের থালি', 'एग थाली'], [145, 6.5, 18, 5.2], ['plate', 600, '1 thali (600 g)']),
  food('paneer_thali', 'Paneer thali', ['paneer thali', 'পনির থালি', 'पनीर थाली'], [165, 6.8, 18, 7.2], ['plate', 650, '1 thali (650 g)']),
  food('shawarma', 'Chicken shawarma', ['shawarma', 'chicken shawarma', 'shawarma roll'], [215, 13, 20, 9], ['piece', 200, '1 roll (200 g)']),
  food('protein_bar', 'Protein bar', ['protein bar', 'energy bar', 'nutrition bar'], [380, 30, 38, 12], ['piece', 60, '1 bar (60 g)']),
  food('chia_seeds', 'Chia / flax seeds', ['chia seeds', 'chia', 'flax seeds', 'flaxseed', 'pumpkin seeds', 'sunflower seeds', 'seeds'], [490, 17, 42, 31], ['tbsp', 12, '1 tbsp (12 g)'], { tsp: 4 }),

  // ---------- Snacks and street food ----------
  food('samosa', 'Samosa', ['samosa', 'samosas', 'समोसा'], [300, 5, 32, 17], ['piece', 85, '1 samosa (85 g)']),
  // The Bengali singara is smaller than a north-Indian samosa.
  food('singara', 'Singara', ['singara', 'shingara', 'singhara', 'শিঙাড়া', 'সিঙ্গারা'], [300, 5, 32, 17], ['piece', 60, '1 singara (60 g)']),
  food('phuchka', 'Phuchka / pani puri', ['phuchka', 'fuchka', 'puchka', 'pani puri', 'panipuri', 'golgappa', 'gol gappa', 'gupchup', 'ফুচকা', 'पानी पूरी', 'गोलगप्पा'], [180, 3.5, 30, 5.5], ['piece', 18, '1 puri (18 g)'], { plate: 108 }),
  food('bhel_puri', 'Bhel puri / chaat', ['bhel', 'bhel puri', 'bhelpuri', 'papri chaat', 'chaat', 'aloo chaat', 'churmur', 'dahi puri', 'sev puri', 'चाट', 'भेल पूरी'], [195, 5, 29, 6.5], ['plate', 150, '1 plate (150 g)'], { bowl: 150 }),
  food('pav_bhaji', 'Pav bhaji', ['pav bhaji', 'pao bhaji', 'पाव भाजी'], [170, 4, 23, 7], ['plate', 350, '1 plate (2 pav + bhaji, 350 g)']),
  food('vada_pav', 'Vada pav', ['vada pav', 'wada pav', 'vada pao', 'वड़ा पाव'], [270, 6, 36, 11.5], ['piece', 120, '1 vada pav (120 g)']),
  food('pakora', 'Pakora / beguni / telebhaja', ['pakora', 'pakoda', 'pakode', 'bhajia', 'bhajiya', 'beguni', 'peyaji', 'piyaji', 'onion pakora', 'telebhaja', 'tele bhaja', 'fuluri', 'phuluri', 'বেগুনি', 'পেঁয়াজি', 'তেলেভাজা', 'পকোড়া', 'पकोड़ा', 'पकौड़ा'], [300, 6, 28, 18], ['piece', 30, '1 piece (30 g)'], { plate: 150 }),
  food('chop', 'Chop (aloo / vegetable)', ['chop', 'aloo chop', 'alur chop', 'vegetable chop', 'veg chop', 'mochar chop', 'আলুর চপ', 'চপ', 'ভেজিটেবল চপ'], [250, 4.5, 30, 12.5], ['piece', 60, '1 chop (60 g)']),
  food('aloo_tikki', 'Aloo tikki', ['aloo tikki', 'alu tikki', 'tikki', 'आलू टिक्की'], [220, 3.5, 27, 11], ['piece', 60, '1 tikki (60 g)']),
  food('dhokla', 'Dhokla', ['dhokla', 'khaman', 'ढोकला'], [160, 6, 25, 4], ['piece', 30, '1 piece (30 g)'], { plate: 150 }),
  food('momo', 'Veg momo (steamed)', ['momo', 'momos', 'veg momo', 'veg momos', 'dumpling', 'dumplings', 'মোমো', 'मोमो'], [150, 4.5, 24, 4], ['piece', 30, '1 momo (30 g)'], { plate: 180 }),
  food('chicken_momo', 'Chicken momo (steamed)', ['chicken momo', 'chicken momos', 'chicken dumpling', 'pork momo'], [175, 9, 20, 6.5], ['piece', 30, '1 momo (30 g)'], { plate: 180 }),
  food('fried_momo', 'Fried momo', ['fried momo', 'fried momos', 'kurkure momo', 'pan fried momo'], [260, 8, 26, 14], ['piece', 30, '1 momo (30 g)'], { plate: 180 }),
  food('chanachur', 'Chanachur / namkeen / bhujia', ['chanachur', 'namkeen', 'bhujia', 'aloo bhujia', 'mixture', 'dalmoth', 'sev', 'চানাচুর', 'नमकीन', 'भुजिया'], [540, 13, 44, 35], ['handful', 30, '1 handful (30 g)'], { katori: 50, packet: 40, bowl: 50 }),
  food('chips', 'Chips / crisps', ['chips', 'lays', 'crisps', 'kurkure', 'potato chips', 'wafers', 'চিপস', 'चिप्स'], [536, 6.5, 53, 34], ['packet', 30, '1 small packet (30 g)'], { handful: 15, bowl: 30 }),
  food('biscuit', 'Biscuit (Marie / glucose)', ['biscuit', 'biscuits', 'marie', 'marie biscuit', 'parle g', 'parle-g', 'glucose biscuit', 'cookie', 'cookies', 'rusk', 'toast biscuit', 'বিস্কুট', 'বিস্কিট', 'बिस्कुट'], [440, 7.5, 75, 12], ['piece', 7, '1 biscuit (7 g)'], { packet: 60 }),
  food('cream_biscuit', 'Cream biscuit', ['cream biscuit', 'oreo', 'bourbon', 'hide and seek', 'good day'], [490, 5, 68, 22], ['piece', 12, '1 biscuit (12 g)'], { packet: 75 }),
  food('peanuts', 'Peanuts (roasted)', ['peanuts', 'peanut', 'chinabadam', 'china badam', 'moongphali', 'mungfali', 'চিনাবাদাম', 'মুগফলি', 'मूंगफली'], [575, 25, 19, 45], ['handful', 30, '1 handful (30 g)'], { katori: 60, tbsp: 10 }),
  food('roasted_chana', 'Roasted chana (chola bhaja)', ['roasted chana', 'chola bhaja', 'bhuna chana', 'chana bhaja', 'ছোলা ভাজা', 'भुना चना'], [370, 20, 58, 5.5], ['handful', 30, '1 handful (30 g)'], { katori: 60 }),
  food('almonds', 'Almonds / nuts', ['almonds', 'almond', 'badam', 'nuts', 'mixed nuts', 'walnuts', 'akhrot', 'cashew', 'cashews', 'kaju', 'pista', 'dry fruits', 'kaju badam', 'বাদাম', 'কাজু', 'बादाम', 'काजू'], [590, 21, 20, 50], ['handful', 25, '1 handful (25 g)'], { piece: 1.2, katori: 60, tbsp: 9 }),
  food('makhana', 'Makhana (roasted)', ['makhana', 'fox nuts', 'phool makhana', 'মাখানা', 'मखाना'], [370, 9.5, 72, 4.5], ['bowl', 20, '1 bowl (20 g)'], { katori: 15, handful: 10, cup: 15 }),
  food('popcorn', 'Popcorn', ['popcorn', 'pop corn', 'পপকর্ন'], [430, 8, 60, 17], ['bowl', 25, '1 bowl (25 g)'], { packet: 40, cup: 10 }),
  food('peanut_butter', 'Peanut butter', ['peanut butter', 'pb'], [590, 25, 20, 50], ['tbsp', 16, '1 tbsp (16 g)'], { tsp: 5 }),
  food('papad', 'Papad', ['papad', 'papadum', 'papar', 'পাঁপড়', 'पापड़'], [400, 22, 55, 10], ['piece', 12, '1 papad (12 g)']),
  food('pickle', 'Pickle (achar)', ['pickle', 'achar', 'achaar', 'আচার', 'अचार'], [220, 1.5, 8, 20], ['tsp', 10, '1 tsp (10 g)'], { tbsp: 20 }),
  food('chutney', 'Chutney', ['chutney', 'chatni', 'tomato chutney', 'green chutney', 'coconut chutney', 'chaatni', 'চাটনি', 'चटनी'], [150, 2, 20, 7], ['tbsp', 20, '1 tbsp (20 g)'], { katori: 50, tsp: 7 }),

  // ---------- Fast food ----------
  food('pizza', 'Pizza', ['pizza', 'पिज़्ज़ा', 'পিৎজা'], [265, 11, 33, 10], ['slice', 100, '1 slice (100 g)'], { piece: 100, plate: 400 }),
  food('burger', 'Burger', ['burger', 'chicken burger', 'hamburger', 'বার্গার', 'बर्गर'], [250, 12, 28, 10], ['piece', 180, '1 burger (180 g)']),
  food('veg_burger', 'Veg burger', ['veg burger', 'aloo tikki burger', 'mcaloo tikki'], [230, 6, 30, 9.5], ['piece', 150, '1 burger (150 g)']),
  food('sandwich', 'Sandwich', ['sandwich', 'veg sandwich', 'grilled sandwich', 'cheese sandwich', 'chicken sandwich', 'স্যান্ডউইচ', 'सैंडविच'], [220, 7.5, 27, 9], ['piece', 150, '1 sandwich (150 g)']),
  food('fries', 'French fries', ['french fries', 'fries', 'finger chips'], [312, 3.4, 41, 15], ['plate', 117, '1 medium (117 g)'], { packet: 117, bowl: 100 }),

  // ---------- Sweets (Bengali and Hindi) ----------
  food('rosogolla', 'Rosogolla / rasgulla', ['rosogolla', 'roshogolla', 'rasgulla', 'rasagola', 'rosgulla', 'sponge rasgulla', 'রসগোল্লা', 'रसगुल्ला'], [186, 4.5, 38, 1.8], ['piece', 50, '1 piece (50 g)']),
  food('sandesh', 'Sandesh', ['sandesh', 'sondesh', 'shondesh', 'kanchagolla', 'নলেন গুড়ের সন্দেশ', 'সন্দেশ', 'संदेश'], [330, 10, 45, 12.5], ['piece', 30, '1 piece (30 g)']),
  food('gulab_jamun', 'Gulab jamun / pantua / langcha', ['gulab jamun', 'gulabjamun', 'jamun', 'pantua', 'kalo jam', 'kalojam', 'langcha', 'ledikeni', 'পান্তুয়া', 'কালোজাম', 'ল্যাংচা', 'गुलाब जामुन'], [330, 5, 50, 12.5], ['piece', 40, '1 piece (40 g)']),
  food('chomchom', 'Chomchom', ['chomchom', 'cham cham', 'chamcham', 'চমচম', 'चमचम'], [240, 5, 42, 5.5], ['piece', 50, '1 piece (50 g)']),
  food('rasmalai', 'Rasmalai', ['rasmalai', 'ras malai', 'rosomalai', 'রসমালাই', 'रसमलाई'], [220, 6.5, 27, 9.5], ['piece', 60, '1 piece with rabri (60 g)']),
  food('jalebi', 'Jalebi / jilipi', ['jalebi', 'jilipi', 'jilapi', 'imarti', 'amriti', 'জিলিপি', 'जलेबी'], [380, 2.5, 60, 14.5], ['piece', 30, '1 piece (30 g)']),
  food('ladoo', 'Ladoo', ['ladoo', 'laddu', 'laddoo', 'besan ladoo', 'motichoor ladoo', 'boondi ladoo', 'narkel naru', 'naru', 'নাড়ু', 'লাড্ডু', 'लड्डू'], [470, 8, 55, 24], ['piece', 40, '1 ladoo (40 g)']),
  food('barfi', 'Barfi / kaju katli', ['barfi', 'burfi', 'kaju katli', 'kaju barfi', 'peda', 'pera', 'mysore pak', 'বরফি', 'বরফি', 'बर्फी', 'काजू कतली', 'पेड़ा'], [470, 10, 57, 23], ['piece', 20, '1 piece (20 g)']),
  food('kheer', 'Kheer / payesh', ['kheer', 'payesh', 'payes', 'payas', 'rice kheer', 'chawal ki kheer', 'পায়েস', 'খির', 'खीर'], [150, 4, 22, 5], ['katori', 120, '1 katori (120 g)'], { bowl: 180, cup: 150 }),
  food('halwa', 'Halwa (suji / atta)', ['halwa', 'suji halwa', 'sooji halwa', 'sheera', 'mohan bhog', 'হালুয়া', 'हलवा'], [300, 4, 40, 14], ['katori', 100, '1 katori (100 g)'], { bowl: 150, plate: 150 }),
  food('gajar_halwa', 'Gajar halwa', ['gajar halwa', 'gajar ka halwa', 'carrot halwa', 'गाजर का हलवा'], [230, 4, 30, 11], ['katori', 100, '1 katori (100 g)'], { bowl: 150 }),
  food('ice_cream', 'Ice cream', ['ice cream', 'icecream', 'kulfi', 'আইসক্রিম', 'आइसक्रीम', 'कुल्फी'], [207, 3.5, 24, 11], ['scoop', 70, '1 scoop (70 g)'], { cup: 100, piece: 70, bowl: 140 }),
  food('chocolate', 'Chocolate', ['chocolate', 'dairy milk', 'kitkat', 'kit kat', '5 star', 'চকোলেট', 'चॉकलेट'], [535, 7.5, 59, 30], ['piece', 25, '1 small bar (25 g)'], { packet: 50 }),
  food('cake', 'Cake / pastry', ['cake', 'pastry', 'brownie', 'muffin', 'cupcake', 'কেক', 'केक'], [370, 5, 50, 17], ['slice', 60, '1 slice (60 g)'], { piece: 60 }),

  // ---------- Fruit ----------
  food('banana', 'Banana', ['banana', 'bananas', 'kela', 'kola', 'kolar', 'কলা', 'केला'], [89, 1.1, 23, 0.3], ['piece', 120, '1 medium (120 g)']),
  food('apple', 'Apple', ['apple', 'apples', 'seb', 'aapel', 'আপেল', 'सेब'], [52, 0.3, 14, 0.2], ['piece', 180, '1 medium (180 g)'], { bowl: 150 }),
  food('mango', 'Mango', ['mango', 'mangoes', 'aam', 'আম', 'आम'], [60, 0.8, 15, 0.4], ['piece', 200, '1 mango (200 g edible)'], { bowl: 150, slice: 50 }),
  food('papaya', 'Papaya', ['papaya', 'pepe', 'papita', 'পেঁপে', 'पपीता'], [43, 0.5, 11, 0.3], ['bowl', 150, '1 bowl (150 g)'], { slice: 100, piece: 100 }),
  food('orange', 'Orange / mosambi', ['orange', 'oranges', 'santra', 'komla', 'kamala lebu', 'mosambi', 'musambi', 'kinnow', 'কমলা', 'मौसमी', 'संतरा'], [47, 0.9, 12, 0.1], ['piece', 130, '1 medium (130 g)']),
  food('guava', 'Guava', ['guava', 'peyara', 'amrood', 'amrud', 'পেয়ারা', 'अमरूद'], [68, 2.6, 14, 1], ['piece', 100, '1 medium (100 g)']),
  food('watermelon', 'Watermelon', ['watermelon', 'tarmuj', 'tarbuj', 'tarbooz', 'তরমুজ', 'तरबूज'], [30, 0.6, 7.5, 0.2], ['bowl', 200, '1 bowl (200 g)'], { slice: 250, piece: 250, plate: 300 }),
  food('grapes', 'Grapes', ['grapes', 'angoor', 'angur', 'আঙুর', 'अंगूर'], [69, 0.7, 18, 0.2], ['bowl', 100, '1 bowl (100 g)'], { handful: 50, piece: 5 }),
  food('pomegranate', 'Pomegranate', ['pomegranate', 'anar', 'bedana', 'beda na', 'ডালিম', 'বেদানা', 'अनार'], [83, 1.7, 19, 1.2], ['bowl', 100, '1 bowl (100 g)'], { piece: 150 }),
  food('litchi', 'Litchi', ['litchi', 'lichu', 'lychee', 'লিচু', 'लीची'], [66, 0.8, 16.5, 0.4], ['piece', 10, '1 litchi (10 g)'], { bowl: 100 }),
  food('pineapple', 'Pineapple', ['pineapple', 'anaras', 'ananas', 'আনারস', 'अनानास'], [50, 0.5, 13, 0.1], ['bowl', 150, '1 bowl (150 g)'], { slice: 80, piece: 80 }),
  food('dates', 'Dates', ['dates', 'date', 'khejur', 'khajur', 'খেজুর', 'खजूर'], [280, 2.5, 75, 0.4], ['piece', 8, '1 date (8 g)']),
  food('fruit', 'Mixed fruit', ['fruit', 'fruits', 'fruit salad', 'mixed fruit', 'ফল', 'फल'], [60, 0.8, 15, 0.3], ['bowl', 150, '1 bowl (150 g)']),
];

/** General sizes in grams when a food does not define its own. */
export const DEFAULT_UNIT_GRAMS: Record<ServingUnit, number> = {
  piece: 50, bowl: 200, katori: 150, plate: 250, cup: 150, glass: 250, tbsp: 15, tsp: 5, slice: 30, scoop: 30, handful: 30, packet: 50,
};

/** Grams in `count` of `unit` of a food. */
export function gramsFor(entry: FoodEntry, unit: ServingUnit | null, count: number): number {
  if (!unit) return count * (entry.units?.piece ?? entry.serving.grams);
  return count * (entry.units?.[unit] ?? (unit === 'piece' ? entry.serving.grams : DEFAULT_UNIT_GRAMS[unit]));
}

/** Nutrition for a number of grams of a food, rounded. */
export function nutritionFor(entry: FoodEntry, grams: number) {
  const k = grams / 100;
  return {
    calories: Math.round(entry.per100.kcal * k),
    protein: Math.round(entry.per100.protein * k * 10) / 10,
    carbs: Math.round(entry.per100.carbs * k * 10) / 10,
    fats: Math.round(entry.per100.fats * k * 10) / 10,
  };
}

const BY_ID = new Map(INDIAN_FOODS.map(f => [f.id, f]));
export const foodById = (id: string | null | undefined) => (id ? BY_ID.get(id) : undefined);
