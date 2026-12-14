// Supabase Edge Function "recordatorios": cada 5 minutos manda los avisos que tocan.
let webpush: any;
import { createClient } from "npm:@supabase/supabase-js@2.119.1";

const env = (k: string) => (Deno.env.get(k) || "").trim();
const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));

const OFFSET_H = -3; // Mendoza (UTC-3)
const WINDOW_MIN = 30; // si el cron se atrasa, igual avisa dentro de esta ventana

function weekAB(now: Date) {
  const m = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  m.setUTCDate(m.getUTCDate() - (m.getUTCDay() + 6) % 7);
  const w = Math.round((m.getTime() - Date.UTC(2026, 0, 5)) / 864e5 / 7);
  return ((w % 2) + 2) % 2 === 0 ? "A" : "B";
}

Deno.serve(async () => {
  try {
    webpush = webpush || (await import("npm:web-push@3.6.7")).default;
    webpush.setVapidDetails("https://tatavzqz-cmyk.github.io/FAMILY-app/", env("VAPID_PUBLIC"), env("VAPID_PRIVATE"));
    return await run();
  } catch (e: any) {
    return new Response(JSON.stringify({ ok: false, error: String(e?.message || e), faltan: ["VAPID_PUBLIC", "VAPID_PRIVATE"].filter(k => !env(k)) }), { status: 200, headers: { "content-type": "application/json" } });
  }
});

async function run() {
  const now = new Date(Date.now() + OFFSET_H * 3600e3); // hora local en campos UTC
  const ymd = now.toISOString().slice(0, 10), dow = now.getUTCDay(), mins = now.getUTCHours() * 60 + now.getUTCMinutes(), wk = weekAB(now);
  const get = async (q: string) => { const { data, error } = await sb.from("docs").select("path,data").like("path", q); if (error) throw error; return data ?? []; };
  const cfgRow = (await sb.from("docs").select("data").eq("path", "family/config").maybeSingle()).data;
  if (!cfgRow) return new Response("sin config");
  const cfg = cfgRow.data as any;
  const subs = await get("push/%"), done = await get(`done/${ymd}_%`), logs = new Set((await get(`pushlog/${ymd}_%`)).map(r => r.path));
  await sb.from("docs").delete().like("path", "pushlog/%").lt("path", `pushlog/${ymd}`);
  const doneOf = (kid: string) => ((done.find(r => r.path === `done/${ymd}_${kid}`)?.data as any)?.tasks) || {};
  const names: Record<string, string> = Object.fromEntries((cfg.kids || []).map((k: any) => [k.id, k.name]));
  let sent = 0;
  for (const t of cfg.tasks || []) {
    if (!t.remind || !/^\d{2}:\d{2}$/.test(t.remind) || !(t.days || []).includes(dow) || (t.week && t.week !== wk)) continue;
    const [h, m] = t.remind.split(":").map(Number), tm = h * 60 + m;
    if (mins < tm || mins - tm >= WINDOW_MIN) continue;
    for (const kid of t.kids || []) {
      const log = `pushlog/${ymd}_${t.id}_${kid}`;
      if (logs.has(log) || doneOf(kid)[t.id]) continue;
      await sb.from("docs").upsert({ path: log, data: { at: new Date().toISOString() } });
      for (const s of subs.filter(r => (r.data as any).kid === kid)) {
        try {
          await webpush.sendNotification((s.data as any).sub, JSON.stringify({ title: `${names[kid] || ""}, ¡es la hora!`, body: t.title, tag: t.id }));
          sent++;
        } catch (e: any) {
          if (e && (e.statusCode === 404 || e.statusCode === 410)) await sb.from("docs").delete().eq("path", s.path);
        }
      }
    }
  }
  return new Response(JSON.stringify({ ok: true, sent }), { headers: { "content-type": "application/json" } });
}
