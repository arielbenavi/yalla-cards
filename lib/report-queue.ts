// Reports wait on the device until the server has them, so one written with no
// network is sent at the next visit.
export type Report = {
  id: string;
  body: string;
  context: Record<string, unknown>;
  screenshot: string | null;
};

const KEY = "yalla-reports";

export function waitingReports(): Report[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function save(list: Report[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false; // storage is full
  }
}

export function queueReport(report: Report): boolean {
  const list = waitingReports();
  return save([...list, report]) || save([...list, { ...report, screenshot: null }]);
}

let sending: Promise<number> | null = null;

/** Sends what waits. Returns how many reports are still on the device. */
export function sendReports(): Promise<number> {
  sending ??= (async () => {
    for (const report of waitingReports()) {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(report),
      }).catch(() => null);
      if (!res?.ok) break;
      save(waitingReports().filter((r) => r.id !== report.id));
    }
    return waitingReports().length;
  })().finally(() => {
    sending = null;
  });
  return sending;
}
