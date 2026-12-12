// API básica en Netlify Functions + Blobs.
// Variables de entorno (Netlify → Site configuration → Environment variables):
//   ADMIN_PASSWORD  contraseña del panel (si no existe, usa "oro1234": solo para demo)
//   ADMIN_SECRET    cadena aleatoria larga para firmar las sesiones del panel
import { getStore } from "@netlify/blobs";
import { createHmac, timingSafeEqual } from "node:crypto";

const PASS = () => process.env.ADMIN_PASSWORD || "oro1234";
const SECRET = () => process.env.ADMIN_SECRET || "oro-demo-secret-" + PASS();
const sign = exp => createHmac("sha256", SECRET()).update(String(exp)).digest("base64url");
const H = s => createHmac("sha256", "k").update(String(s ?? "")).digest();
const mkToken = () => { const exp = Date.now() + 12 * 3600e3; return exp + "." + sign(exp); };
const okToken = t => {
  const [exp, sig] = String(t || "").split(".");
  if (!exp || !sig || +exp < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && timingSafeEqual(a, b);
};
const J = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const cl = (s, n) => String(s ?? "").slice(0, n);

const AJ0 = { precio: 95, mmin: 0.78, mmax: 0.9, wa: "34600000000" };
const SEED = [
  { id: 1, n: "Anillo solitario 18k", c: "Anillos", p: 289, e: "💍", d: "3,2 g · oro amarillo" },
  { id: 2, n: "Alianza lisa 18k", c: "Anillos", p: 215, e: "💍", d: "4,0 g · 4 mm" },
  { id: 3, n: "Cadena eslabón 18k", c: "Cadenas", p: 640, e: "⛓️", d: "50 cm · 8,5 g" },
  { id: 4, n: "Cadena cartier 18k", c: "Cadenas", p: 410, e: "⛓️", d: "45 cm · 5,2 g" },
  { id: 5, n: "Pendientes aro 18k", c: "Pendientes", p: 175, e: "✨", d: "2,1 g · par" },
  { id: 6, n: "Colgante cruz 18k", c: "Colgantes", p: 130, e: "✝️", d: "1,6 g" },
  { id: 7, n: "Lingote oro 10 g", c: "Inversión", p: 1030, e: "🪙", d: "999,9 · con certificado" },
  { id: 8, n: "Moneda Krugerrand 1 oz", c: "Inversión", p: 3100, e: "🪙", d: "916 · 31,1 g" }
];

export default async (req) => {
  const store = getStore({ name: "oro", consistency: "strong" });
  const p = new URL(req.url).pathname.replace(/^\/api/, "").replace(/\/+$/, "");
  const m = req.method;
  const body = async () => { try { return await req.json(); } catch { return null; } };
  const get = async (k, d) => (await store.get(k, { type: "json" })) ?? d;
  const leads = async () => {
    const { blobs } = await store.list({ prefix: "lead/" });
    const a = await Promise.all(blobs.map(b => store.get(b.key, { type: "json" })));
    return a.filter(Boolean).sort((x, y) => y.fecha.localeCompare(x.fecha));
  };

  // ---- Público ----
  if (p === "/public" && m === "GET")
    return J({ ajustes: await get("ajustes", AJ0), productos: await get("productos", SEED) });

  if (p === "/lead" && m === "POST") {
    const b = await body();
    if (!b || !cl(b.tipo, 40) || !(cl(b.detalle, 5) || cl(b.telefono, 5))) return J({ error: "bad" }, 400);
    const id = Date.now() + "-" + Math.random().toString(36).slice(2, 6);
    await store.setJSON("lead/" + id, {
      id, fecha: new Date().toISOString(), estado: "Nueva",
      tipo: cl(b.tipo, 40), nombre: cl(b.nombre, 80), telefono: cl(b.telefono, 30),
      detalle: cl(b.detalle, 600), estimacion: cl(b.estimacion, 60), total: Number(b.total) || 0
    });
    return J({ ok: true });
  }

  if (p === "/login" && m === "POST") {
    const b = await body();
    if (b && timingSafeEqual(H(b.password), H(PASS()))) return J({ token: mkToken() });
    return J({ error: "no" }, 401);
  }

  // ---- Panel (requiere token) ----
  if (!p.startsWith("/admin")) return J({ error: "not found" }, 404);
  if (!okToken((req.headers.get("authorization") || "").replace(/^Bearer /, ""))) return J({ error: "unauthorized" }, 401);

  if (p === "/admin/data" && m === "GET")
    return J({ ajustes: await get("ajustes", AJ0), productos: await get("productos", SEED), ventas: await get("ventas", []), leads: await leads() });
  if (p === "/admin/leads" && m === "GET") return J(await leads());

  const put = p.match(/^\/admin\/(ventas|productos|ajustes)$/);
  if (put && m === "PUT") {
    const b = await body(), arr = Array.isArray(b);
    if (put[1] === "ajustes" ? (!b || arr || typeof b !== "object") : (!arr || b.length > 5000)) return J({ error: "bad" }, 400);
    await store.setJSON(put[1], b);
    return J({ ok: true });
  }

  const ml = p.match(/^\/admin\/lead\/([\w-]+)$/);
  if (ml) {
    const k = "lead/" + ml[1];
    if (m === "DELETE") { await store.delete(k); return J({ ok: true }); }
    if (m === "PATCH") {
      const b = await body(), l = await store.get(k, { type: "json" });
      if (!l || !["Nueva", "Contactada", "Cerrada"].includes(b?.estado)) return J({ error: "bad" }, 400);
      l.estado = b.estado; await store.setJSON(k, l);
      return J({ ok: true });
    }
  }

  if (p === "/admin/reset" && m === "POST") {
    const { blobs } = await store.list();
    await Promise.all(blobs.map(b => store.delete(b.key)));
    return J({ ok: true });
  }
  return J({ error: "not found" }, 404);
};

export const config = { path: "/api/*" };
