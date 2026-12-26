import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAdminRequest, widgetKey } from "@/lib/auth";
import { widgetScript } from "@/lib/widget-script";
import { CopyScript } from "./copy-script";

// The script holds the widget's key, so the page checks the admin itself as well as proxy.ts
export default async function WidgetPage() {
  if (!(await isAdminRequest())) redirect("/login?from=/admin/widget");
  const host = (await headers()).get("host") ?? "yalla-cards.vercel.app";
  const origin = `${host.startsWith("localhost") ? "http" : "https"}://${host}`;
  return (
    <div className="flex flex-col flex-1 p-4 gap-4 max-w-md mx-auto w-full">
      <h1 className="text-xl font-bold">מילה על מסך הנעילה</h1>
      <p>מילה מהכרטיסים שלך מתחת לשעון, ומילה חדשה בערך כל שעה. פתח את הדף הזה באייפון.</p>
      <ol className="list-decimal ps-5 flex flex-col gap-2">
        <li>
          התקן את{" "}
          <a className="underline" href="https://apps.apple.com/us/app/-/id1405459188">
            Scriptable
          </a>{" "}
          (חינם).
        </li>
        <li>לחץ כאן על ״העתק סקריפט״.</li>
        <li>ב־Scriptable לחץ על +, הדבק, ולחץ על ▶. אמורה להופיע מילה.</li>
        <li>שנה את שם הסקריפט ל־Yalla.</li>
        <li>לחץ לחיצה ארוכה על מסך הנעילה, ואז התאמה אישית. הוסף מתחת לשעון את הווידג׳ט המלבני של Scriptable.</li>
        <li>לחץ על הווידג׳ט ובחר ב־Script את Yalla.</li>
      </ol>
      <CopyScript script={widgetScript(origin, widgetKey())} />
      <p className="text-sm text-gray-500">הסקריפט כולל מפתח אישי שפותח רק את רשימת המילים. אל תשתף אותו.</p>
    </div>
  );
}
