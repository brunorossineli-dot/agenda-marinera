// Genera el PDF de una hoja por alumno (mismo diseño que los PDFs de la academia) con jsPDF.
(function (root) {
  const JSPDF_URL = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
  const INK = "#0B0B0C", PERLA = "#F5F5F2", NOR = "#D4AF37", PALE = "#F2D98A", SILVER = "#C0C0C0", WHITE = "#FFFFFF";
  const GOLD_STOPS = [[0, "#B8901F"], [.38, "#F2D98A"], [.62, "#D4AF37"], [1, "#8C6A14"]];
  const SILVER_STOPS = [[0, "#8A8D91"], [.4, "#F4F5F7"], [.65, "#C0C0C0"], [1, "#6E7175"]];
  const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const MESL = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const pad = n => String(n).padStart(2, "0");
  const P = s => { const [a, b, c] = s.split("-").map(Number); return new Date(a, b - 1, c); };
  const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());

  let loading = null;
  function ensure() {
    if (root.jspdf) return Promise.resolve();
    if (!loading) loading = new Promise((ok, ko) => {
      const s = document.createElement("script"); s.src = JSPDF_URL; s.onload = ok;
      s.onerror = () => { loading = null; ko(new Error("No se pudo cargar el generador de PDF")); };
      document.head.appendChild(s);
    });
    return loading;
  }

  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  function colorAt(stops, t) {
    for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
      return mix(hex(c0), hex(c1), (t - t0) / (t1 - t0 || 1));
    }
    return hex(stops[stops.length - 1][1]);
  }
  // relleno metálico: franjas verticales dentro de un rectángulo redondeado
  function metal(doc, x, y, w, h, r, stops) {
    doc.saveGraphicsState();
    if (r) { doc.roundedRect(x, y, w, h, r, r, null); doc.clip(); doc.discardPath(); }
    const n = Math.max(24, Math.ceil(w / 3)), sw = w / n;
    for (let i = 0; i < n; i++) { doc.setFillColor(...colorAt(stops, (i + .5) / n)); doc.rect(x + i * sw, y, sw + .6, h, "F"); }
    doc.restoreGraphicsState();
  }

  const h12 = t => { let [h, m] = t.split(":").map(Number); const pm = h >= 12; h = h % 12 || 12; return { s: h + ":" + pad(m), pm }; };
  function rango(a, b) {
    const x = h12(a), y = h12(b);
    return x.pm === y.pm ? `${x.s} – ${y.s} ${y.pm ? "p. m." : "a. m."}` : `${x.s} ${x.pm ? "p. m." : "a. m."} – ${y.s} ${y.pm ? "p. m." : "a. m."}`;
  }
  const corta = d => `${d.getDate()} ${MES[d.getMonth()]}`;
  const larga = d => `${d.getDate()} de ${MESL[d.getMonth()]} de ${d.getFullYear()}`;

  function fileName(name) {
    const base = name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
    return `Horario_${base}.pdf`;
  }

  function build(st, todayIso) {
    const { jsPDF } = root.jspdf;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const W = 595.28, H = 841.89, M = 36, IW = W - 2 * M;
    const today = todayIso || iso(new Date());
    const evs = (st.ev || []).slice().sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const norm = evs.filter(e => !e.recup), rec = evs.filter(e => e.recup);
    const set = (font, size, color) => { doc.setFont("helvetica", font); doc.setFontSize(size); doc.setTextColor(color); };

    doc.setFillColor(PERLA); doc.rect(0, 0, W, H, "F");
    metal(doc, 0, 0, W, 8, 0, GOLD_STOPS);
    metal(doc, 0, 8, W, 2, 0, SILVER_STOPS);

    let y = 52;
    set("bold", 22, INK); doc.text(`Horario de ${st.name}`, M, y, { maxWidth: IW });
    y += 15; set("normal", 8.5, "#5C5C5C"); doc.text("Academia de Dulce Mía Zevallos · Marinera · Horario personal de clases", M, y);
    y += 14;

    // ficha
    const first = st.pri ? P(st.pri) : (evs[0] ? P(evs[0].date) : null);
    const last = st.ren ? P(st.ren) : (evs.length ? P(evs[evs.length - 1].date) : null);
    const periodo = first && last ? `${corta(first)} al ${corta(last)} ${last.getFullYear()}` : "Por confirmar";
    const info = [["ALUMNO(A)", st.name], ["MODALIDAD", st.mod || "—"], ["NIVEL", st.niv || "Por confirmar"],
      ["PERIODO", periodo], ["RENOVACIÓN", last ? larga(last) : "Por confirmar"], ["PAQUETE", st.paq ? `${st.paq} clases` : "Por confirmar"]];
    const fh = 36, gap = 8, pad1 = 10;
    const frame = (yy, h) => { doc.setFillColor(WHITE); doc.setDrawColor("#E4E2DA"); doc.setLineWidth(.8); doc.roundedRect(M, yy, IW, h, 10, 10, "FD"); };
    const fields = (items, yy, cols, bg, lab, val, sub) => {
      const fw = (IW - 2 * pad1 - (cols - 1) * gap) / cols;
      items.forEach((it, i) => {
        const cx = M + pad1 + (i % cols) * (fw + gap), cy = yy + Math.floor(i / cols) * (fh + gap);
        doc.setFillColor(bg); doc.roundedRect(cx, cy, fw, fh, 6, 6, "F");
        set("bold", 6.3, lab); doc.text(it[0], cx + 8, cy + 11);
        let fs = it[2] ? 9.2 : 10.5; set("bold", fs, val);
        while (fs > 6 && doc.getTextWidth(it[1]) > fw - 14) { fs -= .3; doc.setFontSize(fs); }
        doc.text(doc.splitTextToSize(it[1], fw - 14)[0], cx + 8, cy + 23.5);
        if (it[2]) { set("normal", 6.2, sub); doc.text(doc.splitTextToSize(it[2], fw - 14)[0], cx + 8, cy + 31.5); }
      });
      return Math.ceil(items.length / cols) * (fh + gap) - gap;
    };
    const ih = 2 * fh + gap + 2 * pad1; frame(y, ih); fields(info, y + pad1, 3, INK, SILVER, PERLA); y += ih + 16;

    // horario semanal (de las clases normales que vienen)
    const base = norm.filter(e => e.date >= today).length ? norm.filter(e => e.date >= today) : norm;
    const byDay = {};
    base.forEach(e => { const d = P(e.date), k = (d.getDay() + 6) % 7; (byDay[k] = byDay[k] || { h: [], f: [] });
      const r = rango(e.start, e.end); if (!byDay[k].h.includes(r)) byDay[k].h.push(r); byDay[k].f.push(`${d.getDate()}/${d.getMonth() + 1}`); });
    const wk = Object.keys(byDay).map(Number).sort().map(k => [DIAS[(k + 1) % 7].toUpperCase(), byDay[k].h.join(" / "), "Fechas: " + byDay[k].f.join(" · ")]);
    set("bold", 11, INK); doc.text("Horario semanal", M, y); y += 8;
    if (wk.length) {
      const cols = Math.min(4, wk.length), wh = Math.ceil(wk.length / cols) * (fh + gap) - gap + 2 * pad1;
      frame(y, wh); fields(wk, y + pad1, cols, PALE, "#5A4510", INK, "#5A4510"); y += wh + 16;
    } else { y += 6; set("normal", 8.5, "#5C5C5C"); doc.text("Sin clases normales próximas.", M, y + 6); y += 20; }

    // clases
    set("bold", 11, INK); doc.text("Clases", M, y);
    const lg = (x, stops, t) => { metal(doc, x, y - 7.5, 9, 9, 4.5, stops); set("normal", 8.5, "#3A3A3A"); doc.text(t, x + 13, y); };
    lg(M + 52, SILVER_STOPS, "Recuperación"); lg(M + 132, [[0, NOR], [1, NOR]], "Clase normal");
    y += 9;

    const notas = [];
    notas.push(`Total en este periodo: ${norm.length} ${norm.length === 1 ? "clase normal" : "clases normales"} y ${rec.length} ${rec.length === 1 ? "recuperación" : "recuperaciones"} (${evs.length} sesiones).`);
    String(st.nota || "").split(/\s·\s/).map(s => s.trim()).filter(s => s && !/no figura/i.test(s)).forEach(s => notas.push(s));
    if (st.saldo && /pend/i.test(st.est || "") && !/^s?\/?\s*0([.,]0+)?$/i.test(String(st.saldo).replace(/\s/g, ""))) notas.push(`Saldo pendiente: ${st.saldo}.`);
    if (st.after && last) notas.push(`Después del ${last.getDate()}/${last.getMonth() + 1} continúa con el mismo horario al renovar su paquete.`);
    set("normal", 7.5, INK);
    const noteLines = notas.flatMap(n => doc.splitTextToSize("• " + n, IW));
    const notesH = 18 + noteLines.length * 10 + 22;

    const avail = H - M - notesH - y - 2 * pad1;
    let cols = evs.length > 12 ? 4 : 3, rows = Math.max(1, Math.ceil(evs.length / cols)), cg = 7;
    let ch = Math.min(56, (avail - (rows - 1) * cg) / rows);
    if (ch < 40 && cols < 5) { cols = 5; rows = Math.ceil(evs.length / cols); ch = Math.min(56, (avail - (rows - 1) * cg) / rows); }
    ch = Math.max(30, ch);
    const gh = evs.length ? rows * ch + (rows - 1) * cg + 2 * pad1 : 34;
    frame(y, gh);
    if (!evs.length) { set("normal", 8.5, "#5C5C5C"); doc.text("Sin clases en este periodo.", M + pad1, y + 21); }
    const cw = (IW - 2 * pad1 - (cols - 1) * cg) / cols, sc = Math.min(1, ch / 56) * (cols > 3 ? .92 : 1);
    evs.forEach((e, i) => {
      const cx = M + pad1 + (i % cols) * (cw + cg), cy = y + pad1 + Math.floor(i / cols) * (ch + cg), d = P(e.date);
      if (e.recup) metal(doc, cx, cy, cw, ch, 6, SILVER_STOPS); else { doc.setFillColor(NOR); doc.roundedRect(cx, cy, cw, ch, 6, 6, "F"); }
      const lx = cx + 7, past = e.date < today;
      set("bold", 8.3 * sc, INK); doc.text(`${DIAS[d.getDay()]} ${corta(d)}`, lx, cy + 11 * sc);
      if (past) { set("bold", 6.3 * sc, INK); doc.text("Tomada", cx + cw - 7, cy + 11 * sc, { align: "right" }); }
      set("bold", 10.6 * sc, INK); doc.text(rango(e.start, e.end), lx, cy + 24 * sc);
      const who = `${st.name}${/particular|pareja/i.test(st.mod) ? ` (${st.mod.toLowerCase()})` : ""}${e.n > 1 ? ` · ${e.n} clases` : ""}`;
      set("normal", 6.8 * sc, INK); doc.text(doc.splitTextToSize(who, cw - 14)[0], lx, cy + 35 * sc);
      set("bold", 6.8 * sc, INK); doc.text(e.recup ? "Recuperación" : "Clase normal", lx, cy + 46 * sc);
    });
    y += gh + 18;

    set("bold", 11, INK); doc.text("Notas", M, y); y += 12;
    set("normal", 7.5, "#2A2A2A"); noteLines.forEach(l => { doc.text(l, M, y); y += 10; });
    y += 8; const t = P(today); set("normal", 7.5, "#5C5C5C"); doc.text(`Actualizado al ${t.getDate()} de ${MESL[t.getMonth()]} de ${t.getFullYear()}.`, M, y);

    doc.setProperties({ title: `Horario de ${st.name}`, author: "Academia de Dulce Mía Zevallos" });
    return doc;
  }

  async function blob(st, todayIso) { await ensure(); return build(st, todayIso).output("blob"); }

  root.MarineraPDF = { ensure, build, blob, fileName };
})(typeof window !== "undefined" ? window : globalThis);
