// DEMO: los datos se guardan en localStorage del navegador. En producción, sustituir DB por un backend (Netlify Functions / Supabase).
const DB = {
  get: (k, d) => { try { const v = localStorage.getItem("oro_" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem("oro_" + k, JSON.stringify(v)); } catch (e) {} }
};
const CONFIG = {
  nombre: "AuraOro",
  precio24k: DB.get("precio", 95),      // €/g, editable desde el panel
  margenMin: DB.get("mmin", 0.78),      // % del valor de fusión que se paga (mínimo)
  margenMax: DB.get("mmax", 0.90),      // idem (máximo)
  whatsapp: DB.get("wa", "34600000000")
};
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
// Guarda una solicitud (tasación, contacto, reserva) para verla en el panel
function addLead(l) {
  const a = DB.get("leads", []);
  a.unshift(Object.assign({ id: Date.now(), fecha: new Date().toISOString(), estado: "Nueva" }, l));
  DB.set("leads", a);
}
document.querySelectorAll("[data-precio]").forEach(e => e.textContent = CONFIG.precio24k.toFixed(2).replace(".", ",") + " €/g");
