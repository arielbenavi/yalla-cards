"use client";

import Link, { useLinkStatus } from "next/link";
import { strings } from "@/lib/strings";

function Label({ text }: { text: string }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "animate-pulse" : undefined}>{text}</span>;
}

/** Daily / general review: the same switch, in the same place, on /review and /browse. */
export default function ReviewSwitch({ active }: { active: "daily" | "general" }) {
  const item = (on: boolean) =>
    `flex-1 rounded-full px-4 py-1.5 text-center text-sm ${on ? "bg-white font-bold text-black shadow-sm" : "text-gray-500"}`;
  return (
    <div data-testid="review-switch" className="mx-auto mt-2 flex w-full max-w-64 shrink-0 rounded-full bg-gray-100 p-1">
      <Link href="/review" aria-current={active === "daily" ? "page" : undefined} className={item(active === "daily")}>
        <Label text={strings.nav.review} />
      </Link>
      <Link href="/browse" aria-current={active === "general" ? "page" : undefined} className={item(active === "general")}>
        <Label text={strings.nav.browse} />
      </Link>
    </div>
  );
}
