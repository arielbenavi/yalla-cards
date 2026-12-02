import base from "./playwright.config";

// After a deploy: the specs that write nothing, against the live site (npm run check:prod).
export default { ...base, webServer: undefined, use: { ...base.use, baseURL: "https://yalla-cards.vercel.app" }, testMatch: ["review-forms.spec.ts", "review-regrade.spec.ts", "content-series.spec.ts", "daily-proverbs.spec.ts"] };
