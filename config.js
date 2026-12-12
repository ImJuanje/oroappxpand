// Datos compartidos vía Netlify Functions + Blobs (/api). localStorage solo hace de caché para pintar rápido.
const DB = {
  get: (k, d) => { try { const v = localStorage.getItem("oro_" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem("oro_" + k, JSON.stringify(v)); } catch (e) {} }
};
const CONFIG = { nombre: "AuraOro", precio24k: 95, margenMin: 0.78, margenMax: 0.90, whatsapp: "34600000000" };
const PRODUCTOS0 = [
 {id:1,n:"Anillo solitario 18k",c:"Anillos",p:289,e:"💍",d:"3,2 g · oro amarillo"},
 {id:2,n:"Alianza lisa 18k",c:"Anillos",p:215,e:"💍",d:"4,0 g · 4 mm"},
 {id:3,n:"Cadena eslabón 18k",c:"Cadenas",p:640,e:"⛓️",d:"50 cm · 8,5 g"},
 {id:4,n:"Cadena cartier 18k",c:"Cadenas",p:410,e:"⛓️",d:"45 cm · 5,2 g"},
 {id:5,n:"Pendientes aro 18k",c:"Pendientes",p:175,e:"✨",d:"2,1 g · par"},
 {id:6,n:"Colgante cruz 18k",c:"Colgantes",p:130,e:"✝️",d:"1,6 g"},
 {id:7,n:"Lingote oro 10 g",c:"Inversión",p:1030,e:"🪙",d:"999,9 · con certificado"},
 {id:8,n:"Moneda Krugerrand 1 oz",c:"Inversión",p:3100,e:"🪙",d:"916 · 31,1 g"}
];
const PRODUCTOS = [...PRODUCTOS0];
let ORO_LISTO = false;

function pintar() {
  document.querySelectorAll("[data-precio]").forEach(e => e.textContent = CONFIG.precio24k.toFixed(2).replace(".", ",") + " €/g");
}
function aplicar(d) {
  if (!d) return;
  const a = d.ajustes || {};
  if (a.precio > 0) CONFIG.precio24k = +a.precio;
  if (a.mmin > 0) CONFIG.margenMin = +a.mmin;
  if (a.mmax > 0) CONFIG.margenMax = +a.mmax;
  if (a.wa) CONFIG.whatsapp = a.wa;
  if (Array.isArray(d.productos)) { PRODUCTOS.length = 0; PRODUCTOS.push(...d.productos); }
  pintar();
}
// Ejecuta fn cuando ya hay datos del servidor (o enseguida si ya llegaron)
function onReady(fn) { ORO_LISTO ? fn() : document.addEventListener("oro:ready", fn); }

aplicar(DB.get("cache", null));
fetch("/api/public", { cache: "no-store" })
  .then(r => r.ok ? r.json() : null)
  .then(d => { if (d) { DB.set("cache", d); aplicar(d); } })
  .catch(() => {})
  .finally(() => { ORO_LISTO = true; document.dispatchEvent(new Event("oro:ready")); });

// Envía una solicitud (tasación, contacto, reserva, chat) al panel. Devuelve true/false.
async function addLead(l) {
  try {
    const r = await fetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(l), keepalive: true });
    return r.ok;
  } catch (e) { return false; }
}
pintar();
