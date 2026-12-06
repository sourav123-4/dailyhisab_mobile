import { parseMeal } from '../mealParser';

/**
 * Everyday dishes from across India (Bengali, North, West, South, street food, sweets, drinks).
 * Each must be read fully from the built-in table: no unknown words and no spelling guesses, so it
 * is counted instantly, offline, and the same way every time. Foods not listed here go to the AI.
 */
const FOODS = `
bhaat|dal|macher jhol|aloo posto|shukto|luchi|alur dom|kosha mangsho|chingri malaikari|shorshe ilish|bhetki paturi|doi maach|tel koi|rui macher kalia|pabda jhal|chitol muitha|lau ghonto|mochar ghonto|echor dalna|dhokar dalna|chanar dalna|begun bhaja|potol bhaja|aloo bhaja|uchhe bhaja|bhindi bhaja|kumro chokka|chorchori|labra|shaak bhaja|pui shaak|kochu shaak|neem begun|moong dal|masoor dal|cholar dal|motor dal|aamer chutney|tomato chutney|papad|panta bhaat|khichuri|polao|basanti polao|mutton biryani|kolkata biryani|chicken chaap|rezala|mughlai paratha|kathi roll|egg roll|fish fry|fish kabiraji|chicken cutlet|vegetable chop|beguni|phuchka|jhalmuri|ghugni|telebhaja|singara|kochuri|radhaballavi|nimki|chire bhaja|muri|mishti doi|rosogolla|sandesh|pantua|chomchom|kalakand|rajbhog|langcha|mihidana|sitabhog|payesh|patishapta|pithe|malpua|nolen gur|joynagarer moa|narkel naru|labanga latika
roti|chapati|phulka|paratha|aloo paratha|gobi paratha|methi paratha|paneer paratha|naan|butter naan|kulcha|tandoori roti|missi roti|makki ki roti|bajra roti|puri|bhatura|chole bhature|rajma chawal|kadhi chawal|dal tadka|dal makhani|dal fry|chana masala|aloo gobi|aloo matar|aloo jeera|jeera aloo|baingan bharta|bhindi masala|mix veg|palak paneer|shahi paneer|kadai paneer|matar paneer|paneer butter masala|paneer tikka|malai kofta|dum aloo|kadhi pakora|sarson ka saag|lauki sabzi|tinda|karela|arbi|methi malai matar|navratan korma|butter chicken|chicken tikka masala|kadai chicken|chicken curry|tandoori chicken|seekh kebab|galouti kebab|mutton rogan josh|keema matar|nihari|haleem|chicken biryani|veg pulao|jeera rice|khichdi|curd rice|raita|boondi raita|salad|pickle|samosa|kachori|pakora|aloo tikki|chaat|pani puri|golgappa|dahi puri|bhel puri|papdi chaat|dahi bhalla|raj kachori|chole kulche|pav bhaji|vada pav|misal pav|dabeli|poha|upma|sabudana khichdi|dhokla|khandvi|thepla|handvo|fafda|jalebi|imarti|gulab jamun|rasmalai|kheer|gajar halwa|moong dal halwa|suji halwa|ladoo|besan ladoo|motichoor ladoo|barfi|kaju katli|peda|soan papdi|gujiya|balushahi|ghewar|rabri|kulfi|falooda|shrikhand|basundi|petha|chikki
idli|dosa|masala dosa|rava dosa|uttapam|medu vada|sambar|rasam|coconut chutney|pongal|lemon rice|tamarind rice|puliyogare|bisi bele bath|appam|stew|puttu|idiyappam|avial|thoran|kootu|poriyal|payasam|mysore pak|kesari|bonda|bajji|pesarattu|chicken 65|chettinad chicken|fish curry|prawn fry|hyderabadi biryani|mirchi ka salan|double ka meetha
momo|thukpa|chowmein|fried rice|chilli chicken|manchurian|spring roll|maggi|pasta|pizza|burger|sandwich|french fries
litti chokha|sattu|daliya|oats|cornflakes|bread omelette|boiled egg|egg curry|egg bhurji|omelette|paneer bhurji|soya chunks|sprouts|makhana|peanuts|chana|banana|apple|mango|papaya|guava|watermelon|grapes|chai|coffee|lassi|chaas|nimbu pani|coconut water|sugarcane juice|milk|curd|ghee|butter

missi roti|payasam|corn flakes|popcorn|sweet lassi|sweet corn soup|mishti doi|soya chaap|soya chunks curry|moong dal chilla|koi fish|pomfret fry|surmai fry|bangda curry|sol kadhi|kokum|modak|puran poli|thalipeeth|sabudana vada|batata vada|kanda poha|zunka bhakri|vada sambar|egg dosa|chicken dosa|neer dosa|kothu parotta|malabar parotta|kerala parotta|appam with stew|fish moilee|karimeen fry|prawn biryani|egg biryani|veg biryani|paneer biryani|tehri|kadhi|gatte ki sabzi|ker sangri|bajre ki roti|laal maas|dal dhokli|sev tameta|bhakarwadi|khakhra|chakli|murukku|mixture|banana chips|kurkure|lays|parle g|good day|oreo|rusk|toast|jam bread|butter toast|peanut butter toast|cheese toast|corn chaat|fruit chaat|kala chana chaat|boiled chana|rajma salad|cucumber|tomato|onion|carrot|beetroot|sprouts salad|paneer salad|chicken salad|tuna|salmon|mutton keema|chicken keema|egg white omelette|protein shake|banana shake|mango shake|cold coffee|green tea|lemon tea|masala chai|filter coffee|badam milk|haldi doodh|thandai|jaljeera|aam panna|rooh afza|buttermilk|chhach|mattha|coconut chutney|pudina chutney|imli chutney|ketchup|mayonnaise|
`
  .split(/[|\n]/)
  .map(s => s.trim())
  .filter(Boolean);

it.each(FOODS)('reads "%s" from the built-in table', food => {
  const p = parseMeal(food);
  expect({ found: p.items.length > 0, left: [...p.unmatched, ...p.unknownWords], guessed: p.guesses ?? [] }).toEqual({ found: true, left: [], guessed: [] });
});
