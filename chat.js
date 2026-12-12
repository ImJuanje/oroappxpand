// Chat flotante SIN IA: responde por palabras clave con la info de la web (precio, tasación, tienda, horario...).
// Requiere config.js cargado antes. Si no sabe responder, pide teléfono y lo guarda como solicitud en el panel.
(function () {
  const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const eur = v => (+v).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
  const HORARIO = "Lunes a sábado, de 10:00 a 14:00 y de 17:00 a 20:00";
  const DIR = "C/ Ejemplo, 12";
  const waLink = () => `<a href="https://wa.me/${CONFIG.whatsapp}" target="_blank">WhatsApp</a>`;
  const prods = () => DB.get("productos", PRODUCTOS0).filter(x => x.vis !== false && x.s !== 0);
  let pend = null; // consulta sin respuesta a la espera de teléfono

  const R = [
    [/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|ey)\b.{0,12}$/, () => "¡Hola! 👋 ¿En qué puedo ayudarle? Pregúnteme por tasaciones, el precio del oro, la tienda o el horario."],
    [/horari|a que hora|abrir|abren|abierto|cierran|sabado|domingo/, () => `Nuestro horario: ${HORARIO}.`],
    [/direccion|donde (estan|esta|os encontr|se encuentr)|ubicacion|mapa|como llegar|localiz/, () => `Estamos en ${DIR}. Tiene el mapa en la sección <a href="index.html#contacto">Contacto</a>.`],
    [/contact|telefono|whatsapp|llamar|llamen|email|correo|hablar con/, () => `Puede escribirnos por ${waLink()} o dejar sus datos en el <a href="index.html#contacto">formulario de contacto</a>.`],
    [/garanti|factura|certificad|autentic|punzon|contraste/, () => "Todas las piezas de la tienda llevan factura, punzón de contraste y garantía de autenticidad. Lingotes y monedas, con certificado."],
    [/reserv|pagar|pago |tarjeta|envio|enviar|carrito|recoger|recogida/, () => `En la <a href="tienda.html">tienda</a> añade las piezas al carrito y envía la reserva por WhatsApp. No se paga online: se paga al recogerla en tienda. Si vende oro, pagamos al momento, en efectivo o por transferencia.`],
    [/tasa|valorar|valoracion|quilate|kilate|cuanto (me dan|dan|pagan|pagais|vale mi|valen mis)|mi (oro|anillo|cadena|joya|pulsera)/, () => `Puede calcular una estimación en la <a href="tasacion.html">tasación online</a>: indique tipo de pieza, quilates y peso. Le damos un rango (entre el ${Math.round(CONFIG.margenMin * 100)} % y el ${Math.round(CONFIG.margenMax * 100)} % del valor de fusión) y puede pedir que le contactemos. El valor final se confirma en tienda al verificar pureza y peso.`],
    [/vender (mi|mis|el|oro|joya|cadena|anillo)|quiero vender|compran|comprais|aceptan|plata|chatarra|que compran/, () => "Compramos oro, plata y joyas de segunda mano, también monedas y lingotes. Pesamos y verificamos delante de usted, pagamos al momento en efectivo o transferencia y le damos factura de compra. Pruebe la <a href=\"tasacion.html\">tasación online</a> para una estimación."],
    [/precio|cotiz|cuesta|gramo|a cuanto|cuanto (esta|vale)/, () => {
      const p = CONFIG.precio24k;
      return `El oro 24k está hoy a <b>${eur(p)}/g</b>. Valor de fusión por gramo: 22k ${eur(p * .916)} · 18k ${eur(p * .75)} · 14k ${eur(p * .585)} · 9k ${eur(p * .375)}. Para saber cuánto le damos por su pieza, use la <a href="tasacion.html">tasación online</a>.`;
    }],
    [/tienda|producto|catalogo|joya|joyeria|inversion|comprar|venden|que teneis|que tienen/, () => {
      const l = prods(); if (!l.length) return "Ahora mismo no tenemos piezas publicadas. Escríbanos por " + waLink() + " y le informamos.";
      const cats = [...new Set(l.map(x => x.c))].join(", "), pr = l.map(x => x.p);
      return `En la <a href="tienda.html">tienda</a> tenemos ${esc(cats)}, con precios desde ${eur(Math.min(...pr))} hasta ${eur(Math.max(...pr))}.`;
    }],
    [/gracias|genial|perfecto|ok\b/, () => "¡A usted! Si necesita algo más, aquí estoy."],
    [/adios|hasta luego|chao/, () => "¡Hasta pronto! 👋"]
  ];

  function productos(q) {
    const t = q.split(/\W+/).filter(w => w.length > 3).map(w => w.replace(/s$/, ""));
    if (!t.length) return null;
    const m = prods().filter(x => t.some(w => norm(x.n + " " + x.c).includes(w)));
    if (!m.length) return null;
    return "Esto es lo que tenemos:<br>" + m.slice(0, 5).map(x => `${esc(x.e)} ${esc(x.n)}: <b>${eur(x.p)}</b>`).join("<br>") + `<br><a href="tienda.html">Ver en la tienda</a>`;
  }

  function responder(txt) {
    const q = norm(txt.trim());
    if (pend) {
      const d = txt.replace(/\D/g, "");
      if (d.length >= 9) {
        addLead({ tipo: "Consulta chat", telefono: txt.trim(), detalle: pend });
        pend = null; return "¡Gracias! Hemos anotado su teléfono y le contactaremos en breve.";
      }
      pend = null;
    }
    for (const [rx, fn] of R) {
      if (rx.test(q)) return fn();
      if (rx === R[7][0]) { const p = productos(q); if (p) return p; } // producto concreto antes de "precio/tienda"
    }
    const p = productos(q); if (p) return p;
    pend = txt.trim();
    return `No tengo esa información a mano. Déjeme su teléfono y le contactamos, o escríbanos por ${waLink()}.`;
  }

  const st = document.createElement("style");
  st.textContent = `
#cb{position:fixed;right:20px;bottom:20px;z-index:30}
#cb .fab{width:56px;height:56px;border-radius:50%;border:0;background:linear-gradient(135deg,var(--gold),var(--gold2));font-size:1.6rem;cursor:pointer;box-shadow:0 6px 20px #0008}
#cb .box{display:none;position:absolute;right:0;bottom:70px;width:min(340px,calc(100vw - 40px));height:min(480px,70vh);background:var(--card);border:1px solid var(--line);border-radius:14px;flex-direction:column;overflow:hidden;box-shadow:0 10px 40px #000a}
#cb.open .box{display:flex}
#cb .hd{padding:14px 16px;border-bottom:1px solid var(--line);color:var(--gold2);display:flex;justify-content:space-between}
#cb .hd span{cursor:pointer;color:var(--mut)}
#cb .ms{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:10px;font-size:.9rem}
#cb .m{max-width:88%;padding:9px 12px;border-radius:12px;line-height:1.45}
#cb .b{background:#2a241a;align-self:flex-start}
#cb .u{background:var(--gold);color:#1a1405;align-self:flex-end}
#cb .m a{color:var(--gold2);text-decoration:underline}
#cb .qs{display:flex;gap:6px;flex-wrap:wrap;padding:0 14px 10px}
#cb .qs button{padding:4px 12px;border:1px solid var(--line);border-radius:99px;background:none;color:var(--mut);cursor:pointer;font-size:.8rem}
#cb .qs button:hover{border-color:var(--gold);color:var(--gold2)}
#cb form{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line)}
#cb input{flex:1;width:auto;padding:10px}`;
  document.head.appendChild(st);

  const d = document.createElement("div");
  d.id = "cb";
  d.innerHTML = `<div class="box"><div class="hd"><b>Asistente ${esc(CONFIG.nombre)}</b><span id="cx">✕</span></div><div class="ms" id="cm"></div><div class="qs" id="cq"></div><form id="cf"><input id="ci" placeholder="Escriba su consulta..." autocomplete="off"><button class="btn" style="padding:8px 14px">➤</button></form></div><button class="fab" aria-label="Abrir chat">💬</button>`;
  document.body.appendChild(d);

  const ms = d.querySelector("#cm");
  function msg(html, cls) {
    const m = document.createElement("div"); m.className = "m " + cls; m.innerHTML = html;
    ms.appendChild(m); ms.scrollTop = ms.scrollHeight;
  }
  function enviar(t) {
    if (!t.trim()) return;
    msg(esc(t), "u");
    setTimeout(() => msg(responder(t), "b"), 350);
  }
  ["Precio del oro", "Tasar mi oro", "Horario", "Ver tienda"].forEach(t => {
    const b = document.createElement("button"); b.textContent = t; b.type = "button";
    b.onclick = () => enviar(t); d.querySelector("#cq").appendChild(b);
  });
  d.querySelector(".fab").onclick = () => {
    d.classList.toggle("open");
    if (!ms.children.length) msg("¡Hola! 👋 Soy el asistente automático. Pregúnteme por tasaciones, el precio del oro, la tienda o el horario.", "b");
  };
  d.querySelector("#cx").onclick = () => d.classList.remove("open");
  d.querySelector("#cf").onsubmit = e => { e.preventDefault(); const i = d.querySelector("#ci"); enviar(i.value); i.value = ""; };
})();
