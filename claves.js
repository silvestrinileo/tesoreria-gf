// Pantalla "Claves": cargar o cambiar los datos de ingreso que usan los robots de cada banco.
// La clave se cifra ACÁ, en el navegador, con la llave pública del repositorio de robots (sello libsodium,
// el método que pide GitHub). Viaja cifrada a la función "claves" de Supabase, que solo la pasa a GitHub.
// Después nadie la puede volver a ver: solo se puede reemplazar. La ven solo los administradores.
(function () {
  const T = window.TES; if (!T || T.DEMO) return;
  const $ = T.$, esc = T.esc;
  // [título, banco para "probar ahora" ('' si todavía no tiene robot), [[nombre del dato, etiqueta]]]
  const GRUPOS = [
    ['Credicoop', 'Credicoop', [['CREDICOOP_ADHERENTE', 'Adherente'], ['CREDICOOP_DNI', 'DNI'], ['CREDICOOP_CLAVE', 'Clave']]],
    ['BPN', 'BPN', [['BPN_USUARIO', 'Usuario'], ['BPN_CLAVE', 'Clave']]],
    ['Nación', '', [['BNA_DNI', 'DNI'], ['BNA_USUARIO', 'Usuario'], ['BNA_CLAVE', 'Clave']]],
    ['Galicia', '', [['GALICIA_USUARIO', 'Usuario'], ['GALICIA_CLAVE', 'Clave']]],
    ['Macro', 'Macro', [['MACRO_USUARIO', 'Usuario'], ['MACRO_CLAVE', 'Clave']]],
    ['Santander', '', [['SANTANDER_USUARIO', 'Usuario'], ['SANTANDER_CLAVE', 'Clave']]],
    ['BBVA Francés', '', [['BBVA_EMPRESA', 'Código de empresa'], ['BBVA_USUARIO', 'Usuario'], ['BBVA_CLAVE', 'Clave']]],
    ['Chubut', '', [['CHUBUT_USUARIO', 'Usuario'], ['CHUBUT_CLAVE', 'Clave']]],
    // No es un banco: son los dos tokens con los que los botones "Actualizar posición" y "Actualizar movimientos" le piden a Claude
    // que lea Bejerman. Cada token se genera en claude.ai/code/routines (editar la tarea → Trigger + → API → Generate token).
    ['Claude · posición y movimientos', '', [['CLAUDE_POSICION', 'Token de la tarea "actualizar posición"'], ['CLAUDE_MOVIMIENTOS', 'Token de la tarea "actualizar movimientos"']], ' <small>(tokens de los botones de Bejerman)</small>'],
  ];
  let sodium = null, info = null;

  const css = document.createElement('style');
  css.textContent = `.cv-fondo{position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:50;display:flex;justify-content:center;align-items:flex-start;overflow:auto;padding:16px}
  .cv{background:var(--card);border:1px solid var(--line);border-radius:14px;max-width:520px;width:100%;padding:16px}
  .cv h2{font-size:17px;margin:0 0 4px}.cv p{color:var(--mut);font-size:12.5px;margin:0 0 12px}
  .cv details{border-top:1px solid var(--line);padding:9px 0}.cv summary{cursor:pointer;font-weight:700;display:flex;justify-content:space-between;gap:8px}
  .cv summary small{color:var(--mut);font-weight:400}
  .cv form{display:grid;gap:6px;margin:10px 0 4px}.cv label{font-size:12.5px;color:var(--mut)}
  .cv input{background:#0a1511;color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:10px;font:inherit}
  .cv .ok{color:var(--pos);font-size:12.5px}.cv .mal{color:var(--neg);font-size:12.5px}
  .cv .fila{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px}`;
  document.head.appendChild(css);

  async function llamar(metodo, cuerpo) {
    const { data, error } = await T.sb.functions.invoke('claves', { method: metodo, body: cuerpo });
    if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch (e) {} throw new Error(m); }
    return data;
  }
  const fecha = (s) => s ? new Date(s).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : 'sin cargar';

  async function cargarSodium() {
    if (sodium) return;
    const m = await import('https://cdn.jsdelivr.net/npm/libsodium-wrappers@0.7.15/+esm');
    sodium = m.default || m; await sodium.ready;
  }

  async function abrir() {
    if (document.querySelector('.cv-fondo')) return;   // ya está abierta: no se apila otra encima
    const f = document.createElement('div'); f.className = 'cv-fondo';
    f.innerHTML = '<div class="cv" role="dialog" aria-label="Claves de los robots"><h2>Claves de los robots</h2><p>Cargando…</p></div>';
    document.body.appendChild(f);
    const cerrar = () => { document.querySelectorAll('.cv-fondo').forEach((x) => x.remove()); document.removeEventListener('keydown', tecla); };
    const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
    document.addEventListener('keydown', tecla);
    f.addEventListener('click', (e) => { if (e.target === f || e.target.closest('[data-cerrar]')) cerrar(); });
    const caja = f.querySelector('.cv');
    try { [info] = await Promise.all([llamar('GET'), cargarSodium()]); }
    catch (e) { caja.innerHTML = `<h2>Claves de los robots</h2><p class="mal">${esc(e.message)}</p><div class="fila"><button class="btn" data-cerrar>Cerrar</button></div>`; return; }
    const cam = Object.fromEntries(info.secretos.map((s) => [s.nombre, s.cambiado]));
    caja.innerHTML = `<h2>Claves de los robots</h2>
      <p>Cuando cargues o cambies un usuario o una clave en un banco, ponelo acá. Se guarda cifrado y nadie lo puede volver a ver: solo se puede reemplazar. Completá solo lo que cambió.</p>
      ${GRUPOS.map(([tit, banco, cs, nota]) => {
        const ult = cs.map(([n]) => cam[n]).filter(Boolean).sort().pop();
        return `<details><summary><span>${esc(tit)}${banco ? '' : (nota || ' <small>(todavía sin robot)</small>')}</span><small>últ. cambio ${fecha(ult)}</small></summary>
          <form data-banco="${esc(banco)}" autocomplete="off">
          ${cs.map(([n, l]) => { const clave = /CLAVE$/.test(n);
            return `<label>${esc(l)} <small>(${fecha(cam[n])})</small></label><input name="${n}" type="${clave || /^CLAUDE_/.test(n) ? 'password' : 'text'}" autocomplete="${clave ? 'new-password' : 'off'}" spellcheck="false">
            ${clave ? `<label>Repetí la clave</label><input name="${n}__2" type="password" autocomplete="new-password">` : ''}`; }).join('')}
          <div class="fila"><button class="btn pri" type="submit">Guardar</button><span class="msg" role="status"></span></div></form></details>`;
      }).join('')}
      <div class="fila" style="margin-top:12px"><button class="btn" data-cerrar>Cerrar</button></div>`;
    caja.querySelectorAll('form').forEach((fm) => fm.addEventListener('submit', (e) => { e.preventDefault(); guardar(fm); }));
  }

  async function guardar(fm) {
    const msg = fm.querySelector('.msg'), btn = fm.querySelector('button[type=submit]');
    const vals = [...fm.querySelectorAll('input')].filter((i) => !i.name.endsWith('__2') && i.value.trim() !== '');
    msg.className = 'msg mal';
    if (!vals.length) { msg.textContent = 'No completaste nada.'; return; }
    for (const i of vals) { const r = fm.querySelector(`[name="${i.name}__2"]`); if (r && r.value !== i.value) { msg.textContent = 'Las dos claves no coinciden.'; return; } }
    btn.disabled = true; msg.className = 'msg'; msg.textContent = 'Guardando…';
    try {
      const pk = sodium.from_base64(info.key, sodium.base64_variants.ORIGINAL);
      for (const i of vals) {
        const v = /DNI|ADHERENTE/.test(i.name) ? i.value.replace(/\D/g, '') : i.value.trim();
        const cifrado = sodium.to_base64(sodium.crypto_box_seal(sodium.from_string(v), pk), sodium.base64_variants.ORIGINAL);
        await llamar('POST', { nombre: i.name, cifrado, key_id: info.key_id });
      }
      // muestra la fecha de hoy en lo que se acaba de guardar
      const hoy = fecha(new Date());
      vals.forEach((i) => { const s = i.previousElementSibling && i.previousElementSibling.querySelector('small'); if (s) s.textContent = '(' + hoy + ')'; });
      const res = fm.closest('details').querySelector('summary > small'); if (res) res.textContent = 'últ. cambio ' + hoy;
      fm.querySelectorAll('input').forEach((i) => { i.value = ''; });
      msg.className = 'msg ok';
      const banco = fm.dataset.banco;
      if (!banco) { msg.textContent = `Guardado (${vals.length}).`; }
      else {
        msg.innerHTML = `Guardado (${vals.length}). <button class="lnk" type="button">Probar ahora: actualizar ${esc(banco)}</button>`;
        msg.querySelector('button').onclick = () => { document.querySelectorAll('.cv-fondo').forEach((x) => x.remove()); T.actualizar(banco); };
      }
    } catch (e) { msg.className = 'msg mal'; msg.textContent = 'No se pudo: ' + e.message; }
    btn.disabled = false;
  }

  // Botón "Claves" arriba, solo para administradores
  async function mostrarBoton() {
    if ($('btnClaves')) return;
    const { data } = await T.sb.rpc('es_admin');
    if (!data || $('btnClaves')) return;
    const b = document.createElement('button'); b.id = 'btnClaves'; b.className = 'lnk'; b.textContent = 'Claves'; b.style.marginLeft = 'auto';
    b.onclick = abrir; $('salir').before(b);
  }
  mostrarBoton().catch(() => {});
  T.sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'INITIAL_SESSION') mostrarBoton().catch(() => {}); if (ev === 'SIGNED_OUT' && $('btnClaves')) $('btnClaves').remove(); });
})();
