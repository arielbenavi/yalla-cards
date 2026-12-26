// Preply Roa K. 7 (26.12.26): every word from Roaa's canvas in the lesson, words from the older canvas pages
// shown in it that had no card, and a few from the talk. Source: Ariel's screen recording, all canvas states.
// Nikud from the MuFeed backup where it has the word ("מופיד" alone in the note); the rest is estimated.
// Usage: npx tsx scripts/insert-roa-7-lesson-2026-12-26.ts [--apply]
import { config } from "dotenv"; import { createClient } from "@supabase/supabase-js";
config({ path: ".env.local" });
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const APPLY = process.argv.includes("--apply");
const TITLE = "Preply Roa K. 7";
const NOTE = "ניקוד משוער";
type T = "word" | "phrase" | "sentence";
const L = "מהלוח של רואה";
const CARDS: [string, string, string, string, T][] = [
  // the cooking show
  ["כְּתַאבּ (א)לְטַּבִּיח'", "ספר הבישול", "كتاب الطبيخ", `${L}. מופיד: טַבִּיח'`, "phrase"],
  ["טַבַּח' / יֻטְבֹּח'", "בישל / מבשל", "طبخ / يطبخ", "מופיד", "word"],
  ["פִי (א)לְבַּרְנַאמֵג' הֻמִּי בֹּטֻבְּחֻ'וּ כֻּלּ מַרַּה חַסַבּ (א)לִכְּתַאבּ", "בתוכנית הם מבשלים כל פעם לפי הספר", "في البرنامج همي بطبخو كل مرة حسب الكتاب", L, "sentence"],
  ["הַאד (א)לִכְּתַאבּ הֻוֵּ אַקְדַם כְּתַאבּ טַבְּח'", "הספר הזה הוא ספר הבישול הכי עתיק", "هاد الكتاب هو اقدم كتاب طبخ", L, "sentence"],
  ["נַאס בְּרִיטַאנִיִּין מִש קַאדְרִין יֻטֻבְּחֻ'וּ", "אנשים בריטים שלא מצליחים לבשל", "ناس بريطانيين مش قادرين يطبخو", `${L}. מופיד: בְּרִיטַאנִי`, "phrase"],
  ["מַא אִלוֹ טַעְמֵה / מַלוֹש טַעְמֵה", "אין לזה טעם", "ما الو طعمة / ملوش طعمة", `${L}. מופיד: טַעְמֵה`, "phrase"],
  ["מִש וַגְ'בֵּה וַחְדֵה", "לא מנה אחת", "مش وجبة وحده", L, "phrase"],
  ["כֻּלּ שִי תַאנִי", "כל השאר, כל דבר אחר", "كل شي ثاني", L, "phrase"],
  ["בֻּנְדֹק", "אגוזי לוז", "بندق", L, "word"],
  ["ג'וֹז", "אגוזי מלך", "جوز", `${L}. מופיד. אותה מילה גם 'בעל'`, "word"],
  // television and politics
  ["סִיַאסִי / סִיַאסִיִּין", "פוליטי, פוליטיקאי / פוליטיקאים", "سياسي / سياسيين", "מופיד", "word"],
  ["אִתִּגַ'אה / אִתִּגַ'אהַאת", "כיוון / כיוונים", "اتجاه / اتجاهات", "מופיד", "word"],
  ["אִלְאִתִּגַ'אה (א)לְמֻעַאכֵּס", "הכיוון ההפוך (שם של תוכנית פוליטית)", "الاتجاه المعاكس", `${L}. מופיד: אִתִּגַ'אה`, "phrase"],
  ["מַעְלוּמֵה / מַעְלוּמַאת", "פיסת מידע / מידע", "معلومة / معلومات", "מופיד", "word"],
  ["מֻחְ'תַלֵף / מֻחְ'תַלְפֵה", "שונה (ז / נ)", "مختلف / مختلفة", `${L}: mikhtalfeh. מופיד: מֻחְ'תַלֵף`, "word"],
  ["אִחְ'תִלַאף / אִחְ'תִלַאפַאת", "הבדל / הבדלים", "اختلاف / اختلافات", `${L}. מופיד: אִחְ'תִלַאף`, "word"],
  ["בַּסְתַנַּא (א)לְחַלְקַה כֻּלּ אֻסְבּוּע", "אני מחכה לפרק כל שבוע", "بستنى الحلقة كل أسبوع", "מהשיחה בשיעור. מופיד: אִסְתַנַּא, חַלְקַה", "sentence"],
  ["שַחְ'צִיֵּה כַּרְתוֹנִיֵּה", "דמות מצוירת", "شخصية كرتونية", "מהשיחה בשיעור. מופיד: כַּרְתוֹן", "phrase"],
  // dialects
  ["מַצְרִי / מַצְרִיִּין", "מצרי / מצרים", "مصري / مصريين", "מופיד", "word"],
  ["אִשְתַקְתִלַּכּ אַוִי", "התגעגעתי אליך מאוד (מצרית)", "اشتقتلك اوي", `${L}. במצרית: اوي = كتير`, "phrase"],
  ["בַּחִבַּכּ אַוִי", "אני אוהב אותך מאוד (מצרית)", "بحبك اوي", `${L}. במצרית: اوي = كتير`, "phrase"],
  ["מִש עַאיְזֵה", "אני לא רוצה (נקבה, מצרית)", "مش عايزه", `${L}. מצרית; בפלסטינית מַא בִּדִּי`, "phrase"],
  ["לַפְט'", "הגייה", "لفظ", L, "word"],
  ["לַהְגֵ'ה / לַהְגַ'את", "ניב / ניבים", "لهجة / لهجات", "מופיד", "word"],
  ["אַיּ לַהְגֵ'ה כַּמַאן אִנְתִ בְּתִפְהַמִי?", "איזה עוד ניב את מבינה?", "أيّ لهجة كمان انتي بتفهمي؟", L, "sentence"],
  ["אִלְּהְגַ'את (אל)שַּאמִיֵּה בִּשְבַּהוּ בַּעְץ'", "הניבים של א-שאם (פלסטיני, ירדני, סורי, לבנוני) דומים זה לזה", "اللهجات الشامية بشبهوا بعض", "מהשיחה בשיעור", "sentence"],
  ["זַיּ (אל)תַּוְאַם", "כמו תאומים", "زي التوأم", "מהשיחה בשיעור. מופיד כותב תוֹאַם", "phrase"],
  ["אַעְ'לַבּ (א)לְנַּאס", "רוב האנשים", "أغلب الناس", "מהשיחה בשיעור. מופיד: אַעְ'לַבּ", "phrase"],
  ["חַ'לִיג' / חַ'לִיגִ'י", "מפרץ / מפרצי (ממדינות המפרץ)", "خليج / خليجي", "מופיד", "word"],
  ["אַבּוּ טַ'בִּי", "אבו דאבי", "ابو ظبي", `${L}. ظبي = צבי, כמו בעברית`, "phrase"],
  ["הוֹלַנְדַא", "הולנד", "هولندا", L, "word"],
  // words, time
  ["אִלְמַאצִ'י / יַלִּי קַבֵּל", "האחרון, הקודם", "الماضي / يلي قبل", `${L}. מופיד: מַאצִ'י`, "phrase"],
  ["מֻפְרַדַאת", "אוצר מילים", "مفردات", L, "word"],
  // London
  ["עַרְץ' מוּסִיקִי / עֻרוּץ' מוּסִיקִיֵּה", "מופע מוזיקלי / מופעים מוזיקליים", "عرض موسيقي / عروض موسيقية", `${L}. מופיד: עַרְץ' / עֻרוּץ'`, "phrase"],
  ["עַרְצֵ'ין מוּסִיקִיִּין", "שני מופעים מוזיקליים", "عرضين موسيقيين", L, "phrase"],
  ["אַרְכַּבּ קַארֵבּ", "(ש)אשוט בסירה", "اركب قارب", `${L}. מופיד: רַכַּבּ / יִרְכַּבּ`, "phrase"],
  ["קַארֵבּ", "סירה", "قارب", L, "word"],
  ["סְתַאנְד אַפּ כּוֹמִידִי", "סטנדאפ", "ستاند اب كوميدي", L, "phrase"],
  ["צַ'לֵּית פִי לַנְדַן אַרְבַּע אִיַּאם", "נשארתי בלונדון ארבעה ימים", "ضليت في لندن أربع أيام", "מהשיחה בשיעור", "sentence"],
  ["מִש כְּתִיר וַלַא שְוַיּ", "לא הרבה ולא מעט", "مش كتير ولا شوي", L, "phrase"],
  ["בַּכּוּן מַבְּסוּט", "אני (בדרך כלל) מרוצה", "بكون مبسوط", L, "phrase"],
  ["אַהַםּ אִשִי", "הדבר הכי חשוב", "اهم اشي", L, "phrase"],
  ["אַהַםּ אִשִי אִנַּכּ אִנְבַּסַטְת", "הכי חשוב שנהנית", "أهم إشي إنك انبسطت", "מהשיחה בשיעור", "sentence"],
  ["אִחְנַא כֻּנַּא מַבְּסוּטִין", "היינו מבסוטים", "احنا كنا مبسوطين", L, "sentence"],
  ["מַנְשַפֵה / בַּשְכִּיר", "מגבת", "منشفة / بشكير", `${L} (כתוב שם מנשפה, בשקיר)`, "word"],
  // older canvas pages shown in the lesson, no card yet
  ["וֵינְתַא רַח תְסַאפֵר?", "מתי אתה טס?", "وينتا رح تسافر؟", `${L} (עמוד קודם). מופיד: יִסַאפֵר`, "sentence"],
  ["הַאד (אל)שַּהֵר", "החודש הזה", "هاد الشهر", `${L} (עמוד קודם)`, "phrase"],
  ["קַרַּר / יִקַרֵּר", "החליט / מחליט", "قرر / يقرر", "מופיד", "word"],
  ["קַרַּרְת אַרוּח", "החלטתי ללכת", "قررت اروح", `${L} (עמוד קודם)`, "phrase"],
  ["קַדֵּיש צַ'לֵּית עִנְד צַאחְבַּכּ?", "כמה זמן נשארת אצל החבר שלך?", "قديش ضليت عند صاحبك؟", `${L} (עמוד קודם)`, "sentence"],
  ["אַיּ סַאעַה וְצִלְת (א)לְדַּאר?", "באיזו שעה הגעת הביתה?", "أي ساعة وصلت الدار؟", `${L} (עמוד קודם)`, "sentence"],
  ["אִשְתַעַ'ל / יִשְתַעֵ'ל", "עבד / עובד", "اشتغل / يشتغل", "מופיד", "word"],
  ["אִסְתַעְמַל / יִסְתַעְמֵל", "השתמש / משתמש", "استعمل / يستعمل", "מופיד", "word"],
  ["מַטְעַם מַשְהוּר", "מסעדה מפורסמת", "مطعم مشهور", `${L} (עמוד קודם)`, "phrase"],
  ["מֻמִלּ", "משעמם (דבר משעמם)", "ممل", `${L} (עמוד קודם). אדם משועמם = זַהְקַאן`, "word"],
  ["חִצַּה / חִצַץ", "שיעור / שיעורים", "حصة / حصص", `${L} (עמוד קודם)`, "word"],
];
const nt = (s: string) => (s ?? "").normalize("NFD").replace(/[\u0591-\u05C7'׳"?!.,()\s–-]/g, "").replace(/ך/g, "כ").replace(/ם/g, "מ").replace(/ן/g, "נ").replace(/ף/g, "פ").replace(/ץ/g, "צ");
const na = (s: string) => (s ?? "").replace(/[\u064B-\u0652\u0640؟?!.,،]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ث/g, "ت").trim();
type C = { translit_nikud: string; arabic_script: string; hebrew_meaning: string };
(async () => {
  const all: C[] = [];
  for (let f = 0; ; f += 1000) { const { data, error } = await sb.from("cards").select("translit_nikud,arabic_script,hebrew_meaning").order("id").range(f, f + 999); if (error) throw error; all.push(...(data as C[])); if (data!.length < 1000) break; }
  const have = new Set(all.map((c) => nt(c.translit_nikud)));
  // A card with the same Arabic word is only printed, not skipped: جوز is both "husband" and "walnut".
  const fresh = CARDS.filter(([tr, he, ar]) => {
    const forms = na(ar).split(/\s*\/\s*/);
    const same = all.filter((c) => na(c.arabic_script).split(/\s*\/\s*/).some((x) => forms.includes(x)));
    if (same.length) console.log(`same Arabic: ${he} ↔`, same.map((c) => `${c.translit_nikud} = ${c.hebrew_meaning}`).join(" ; "));
    const dup = have.has(nt(tr)) && !(he === "אגוזי מלך" && !same.some((c) => c.hebrew_meaning === he));
    if (dup) console.log("skip (exists)", tr);
    return !dup;
  });
  console.log(`new ${fresh.length} of ${CARDS.length}`);
  if (!APPLY) return;
  let { data: l } = await sb.from("lessons").select("id").eq("title", TITLE).maybeSingle();
  if (!l) { const r = await sb.from("lessons").insert({ title: TITLE, source: "preply", meeting: 7, date: "2026-12-26" }).select("id").single(); if (r.error) throw r.error; l = r.data; }
  for (const [tr, he, ar, src, type] of fresh) {
    const { data, error } = await sb.from("cards").insert({ translit_nikud: tr, hebrew_meaning: he, arabic_script: ar, notes: src === "מופיד" ? src : `${src}. ${NOTE}`, item_type: type, lesson_id: l!.id, chatifai_verified: false }).select("id").single();
    if (error) throw error;
    const { error: e2 } = await sb.from("card_srs").insert({ card_id: data.id, direction: "he_to_ar" }); if (e2) throw e2;
  }
  console.log("✅ done");
})();
