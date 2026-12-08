// Preply Roa K. 6 (5.12.26): words from Roa's canvas (page 10), the picture talk, and canvas page 9
// (an earlier lesson that had no cards). Source: Ariel's screen recording, frames + Groq Whisper.
// Nikud from the MuFeed backup where it has the word ("מופיד"); the rest is estimated. chatifai checks later.
// Usage: npx tsx scripts/insert-roa-6-lesson-2026-12-05.ts [--apply]
import { config } from "dotenv"; import { createClient } from "@supabase/supabase-js";
config({ path: ".env.local" });
const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, realtime: { transport: class {} as any } });
const APPLY = process.argv.includes("--apply");
const NOTE = "ניקוד משוער";
type T = "word" | "phrase" | "sentence";
const CARDS: [string, string, string, string, T][] = [
  // canvas page 10
  ["חַיֵּה / חַיַאיַא", "נחש / נחשים", "حية / حيايا", "מהלוח של רואה", "word"],
  ["מִתְלִי / זַיִּי", "כמוני", "مثلي / زيي", "מהלוח של רואה. מופיד: זַיّ = כמו", "word"],
  ["אִכְּתַשַף / יִכְּתַשֵף", "גילה / מגלה", "اكتشف / يكتشف", "מופיד: אכְּתַשַׁף / יִכְּתַשֵׁף", "word"],
  ["אִחְ'תַרַע / יִחְ'תַרֵע", "המציא / ממציא", "اخترع / يخترع", "מופיד", "word"],
  ["חַ'וַארִזְמִיַּאת", "אלגוריתמים", "خوارزميات", "מהשיעור; על שם אלח'וארזמי", "word"],
  ["לַמַּא (א)לְנַּאס אִכְּתַשַפוּ (א)לְרִּיַאצִ'יַּאת בִּקוּלוּ (א)לְגַ'בְּרַא, מִשַאן (א)לְנַּאס יַלִּי אִכְּתַשַפוּהַא עַרַבִּי", "כשאנשים גילו את המתמטיקה אומרים 'אלגברה', כי האנשים שגילו אותה ערבים", "لما الناس اكتشفو الرياضيات بقولو الجبرا مشان الناس يلي اكتشفوها عربي", "מהלוח של רואה", "sentence"],
  ["זַמִילִי / זַמִילְתִי בִּ(א)לְעֻ'רְפֵה", "השותף / השותפה שלי לחדר", "زميلي / زميلتي بالغرفة", "מהלוח של רואה. אפשר גם זַמִילְתִי בִּ(א)לְבֵּית. מופיד: זַמִיל, עֻ'רְפֵה", "phrase"],
  ["בְּתַנְצִ'יף בֵּיתְנַא / דַארְנַא", "בניקוי הבית שלנו (לנקות את הבית)", "بتنضيف بيتنا / دارنا", "מהלוח של רואה. מופיד כותב تنظيف (תַנְטִ'יף)", "phrase"],
  ["חַצַּ'ר / יִחַצֵּ'ר", "הכין / מכין", "حضّر / يحضّر", "מהלוח של רואה (أحضّر = to prepare). מופיד", "word"],
  ["כַּמַאן אֻסְבּוּע", "עוד שבוע (בעוד שבוע)", "كمان اسبوع", "מהלוח של רואה. מופיד: כַּמַאן, אֻסְבּוּע", "phrase"],
  // the picture talk
  ["נְסִית מַוְעֵד (א)לְמְחַאצְ'רַה!", "שכחתי את מועד ההרצאה!", "نسيت موعد المحاضرة!", "מהתמונה בשיעור", "sentence"],
  ["מַוְעֵד / מַוַאעִיד", "מועד, פגישה / מועדים", "موعد / مواعيد", "מופיד", "word"],
  ["אִבְּתַסַם / יִבְּתַסֵם", "חייך / מחייך", "ابتسم / يبتسم", "מופיד. רואה: בִּיִצְ'חַכּ = צוחק, בִּיִבְּתַסֵם = מחייך", "word"],
  ["פִי טֻלַּאבּ חַוַאלֵיה", "יש סטודנטים סביבו", "في طلاب حواليه", "מהתמונה בשיעור", "phrase"],
  ["חַאמֵל כְּתַאבּ", "נושא ספר", "حامل كتاب", "מהתמונה בשיעור. מופיד: חַאמֵל", "phrase"],
  ["כִּתֵף / אַכְּתַאף", "כתף / כתפיים", "كتف / أكتاف", "מופיד", "word"],
  ["יַא שַבַּאבּ, (א)לְאַכֵּל הוֹן חַ'יַאלִי!", "חבר'ה, האוכל פה מדהים!", "يا شباب، الأكل هون خيالي!", "מהתמונה בשיעור. רואה: בדיבור הוֹן ולא הֻנַא", "sentence"],
  ["כַּבַּאיְתֵין שַאי", "שתי כוסות תה", "كبايتين شاي", "מהתמונה בשיעור. מופיד: כַּבַּאיֵה", "phrase"],
  ["עַצִיר בֻּרְתֻקַאל", "מיץ תפוזים", "عصير برتقال", "מהתמונה בשיעור. בֻּרְתֻקַאל = תפוז, וגם כתום", "phrase"],
  ["קַאאִמֵת (א)לְטַּעַאם", "תפריט", "قائمة الطعام", "מהתמונה בשיעור. רשמי יותר; מדברים גם מֵנְיוּ", "phrase"],
  // small talk
  ["אִנְתֵ בְּאַיּ סַנֵה?", "באיזו שנה (בלימודים) אתה?", "انت بأي سنة؟", "מתחילת השיעור", "sentence"],
  ["בַּלַּשְת בִּ(א)לְוַאגֵ'בּ אַוַּל אִמְבַּארֵח", "התחלתי את שיעורי הבית שלשום", "بلشت بالواجب أول امبارح", "מהשיעור", "sentence"],
  ["סַאעַדְת צַאחְבִּי בִּ(א)לְוַאגֵ'בּ", "עזרתי לחבר שלי בשיעורי הבית", "ساعدت صاحبي بالواجب", "מהשיעור", "sentence"],
  // canvas page 9 (an earlier lesson)
  ["לַאזֵם אַתְמַרַּן / אַתְדַרַּבּ", "אני צריך להתאמן", "لازم اتمرن / اتدرب", "מעמוד 9 בלוח. מופיד: תְדַרַّבּ", "phrase"],
  ["לַאזֵם אַעְמַל רִיַאצַ'ה", "אני צריך לעשות ספורט", "لازم اعمل رياضة", "מעמוד 9 בלוח. מופיד: רִיַאצַ'ה", "phrase"],
  ["קַרַּבּ יִחְ'לַץ", "כמעט נגמר", "قرب يخلص", "מעמוד 9 בלוח", "phrase"],
  ["חַסַּאס / חַסַּאסֵה", "רגיש / רגישה", "حساس / حساسة", "מעמוד 9 בלוח. מופיד: חַסַּאס (זכר); הנקבה משוערת", "word"],
  ["רֻחְנַא", "הלכנו", "رحنا", "מעמוד 9 בלוח", "word"],
  ["שַׁדֵּה", "משחק קלפים (פוקר)", "شدة", "מעמוד 9 בלוח (Poker). מופיד: שַׁדֵّה = משחק קלפים", "word"],
];
const nt = (s: string) => (s ?? "").normalize("NFD").replace(/[֑-ׇ'׳"?!.,()\s–-]/g, "").replace(/ך/g, "כ").replace(/ם/g, "מ").replace(/ן/g, "נ").replace(/ף/g, "פ").replace(/ץ/g, "צ");
(async () => {
  const all: { translit_nikud: string }[] = [];
  for (let f = 0; ; f += 1000) { const { data, error } = await sb.from("cards").select("translit_nikud").range(f, f + 999); if (error) throw error; all.push(...data!); if (data!.length < 1000) break; }
  const have = new Set(all.map((c) => nt(c.translit_nikud)));
  const fresh = CARDS.filter(([tr]) => { const dup = have.has(nt(tr)); if (dup) console.log("skip (exists)", tr); return !dup; });
  console.log(`new ${fresh.length} of ${CARDS.length}`);
  if (!APPLY) return;
  let { data: l } = await sb.from("lessons").select("id").eq("title", "Preply Roa K. 6").maybeSingle();
  if (!l) { const r = await sb.from("lessons").insert({ title: "Preply Roa K. 6", source: "preply", meeting: 6, date: "2026-12-05" }).select("id").single(); if (r.error) throw r.error; l = r.data; }
  for (const [tr, he, ar, src, type] of fresh) {
    const verified = src.startsWith("מופיד") && !src.includes(":");
    const { data, error } = await sb.from("cards").insert({ translit_nikud: tr, hebrew_meaning: he, arabic_script: ar, notes: verified ? src : `${src}. ${NOTE}`, item_type: type, lesson_id: l!.id, chatifai_verified: false }).select("id").single();
    if (error) throw error;
    const { error: e2 } = await sb.from("card_srs").insert({ card_id: data.id, direction: "he_to_ar" }); if (e2) throw e2;
  }
  console.log("✅ done");
})();
