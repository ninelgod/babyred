// A los 2 segundos la web se desintegra de abajo hacia arriba, la música
// baja de volumen hasta detenerse y aparece el mensaje final.
(() => {
  if (yaVisto) return;

  const ESPERA         = 2000;  // ms que la web se ve normal
  const BARRIDO        = 3000;  // ms que tarda en subir la desintegración
  const VIDA           = 1300;  // ms que vuela cada pedacito
  const FADE_MUSICA    = 3000;  // ms que tarda la música en apagarse
  const MAX_PEDACITOS  = 14000;

  const music = document.getElementById('bg-music');
  const final = document.getElementById('final');

  // Espera a que carguen las imágenes visibles (máx. 8 s) para que la web se alcance a ver.
  const imagenes = [...document.images].map(img =>
    img.complete ? null : new Promise(ok => { img.onload = img.onerror = ok; }));
  Promise.race([
    Promise.all(imagenes),
    new Promise(ok => setTimeout(ok, 8000)),
  ]).then(() => setTimeout(desintegrar, ESPERA));

  function apagarMusica() {
    const inicial = music.volume;
    const t0 = performance.now();
    const id = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / FADE_MUSICA);
      music.volume = inicial * (1 - k);
      // iPhone no permite cambiar el volumen por código: ahí se detiene al final.
      if (k === 1) {
        clearInterval(id);
        music.pause();
      }
    }, 50);
  }

  // Dibuja un elemento tal como se ve ahora, incluyendo rotación y escala.
  function dibujar(ctx, el) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    let m = new DOMMatrix();
    let alpha = 1;
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      alpha *= s.opacity;
      if (s.transform !== 'none') m = new DOMMatrix(s.transform).multiply(m);
    }
    if (!alpha) return;
    let w = el.offsetWidth, h = el.offsetHeight;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(r.left + r.width / 2, r.top + r.height / 2);
    ctx.transform(m.a, m.b, m.c, m.d, 0, 0);
    if (el.tagName === 'IMG') {
      if (el.naturalWidth) {
        const k = Math.min(w / el.naturalWidth, h / el.naturalHeight);
        w = el.naturalWidth * k;
        h = el.naturalHeight * k;
        ctx.drawImage(el, -w / 2, -h / 2, w, h);
      }
    } else {
      ctx.fillStyle = getComputedStyle(el).backgroundColor;
      ctx.fillRect(-w / 2, -h / 2, w, h);
    }
    ctx.restore();
  }

  function nuevoCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function desintegrar() {
    musicaBloqueada = true;
    try { localStorage.setItem('babyred-desintegrada', '1'); } catch {}
    done = true;
    apagarMusica();

    const W = window.innerWidth, H = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);

    // "foto" es la copia de la web; "resto" es lo que todavía no se ha desintegrado.
    const foto = nuevoCanvas(cw, ch);
    const fctx = foto.getContext('2d');
    fctx.fillStyle = '#fff';
    fctx.fillRect(0, 0, cw, ch);
    fctx.scale(dpr, dpr);
    const ids = ['cat', 'yes-img'].map(id => document.getElementById(id));
    [document.querySelector('img[src="title.png"]'), ...ids,
     document.querySelector('#no-wrap img'), document.getElementById('msg'),
     ...document.querySelectorAll('.confetti-piece')].forEach(el => dibujar(fctx, el));

    const resto = nuevoCanvas(cw, ch);
    const rctx = resto.getContext('2d');
    rctx.drawImage(foto, 0, 0);

    const vista = nuevoCanvas(cw, ch);
    vista.id = 'polvo';
    const ctx = vista.getContext('2d');
    ctx.drawImage(foto, 0, 0);
    document.body.appendChild(vista);
    document.documentElement.classList.add('desintegrada');

    const lado = Math.ceil(Math.max(4 * dpr, Math.sqrt(cw * ch / MAX_PEDACITOS)));
    const piezas = [];
    for (let y = 0; y < ch; y += lado) {
      for (let x = 0; x < cw; x += lado) {
        piezas.push({
          x, y,
          inicio: (1 - y / ch) * BARRIDO * 0.85 + Math.random() * BARRIDO * 0.15,
          dx: (Math.random() - 0.3) * 150 * dpr,
          dy: -(50 + Math.random() * 170) * dpr,
          onda: Math.random() * Math.PI * 2,
        });
      }
    }
    piezas.sort((a, b) => a.inicio - b.inicio);

    let siguiente = 0;
    let vivas = [];
    let t = 0, anterior = performance.now();

    function cuadro(ahora) {
      t += Math.max(0, Math.min(50, ahora - anterior));
      anterior = ahora;

      while (siguiente < piezas.length && piezas[siguiente].inicio <= t) {
        const p = piezas[siguiente++];
        rctx.clearRect(p.x, p.y, lado, lado);
        vivas.push(p);
      }
      vivas = vivas.filter(p => t - p.inicio < VIDA);

      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(resto, 0, 0);
      for (const p of vivas) {
        const k = (t - p.inicio) / VIDA;
        const avance = k * k * 0.6 + k * 0.4;
        const tam = lado * (1 - k * 0.75);
        const sw = Math.min(lado, cw - p.x), sh = Math.min(lado, ch - p.y);
        ctx.globalAlpha = 1 - k;
        ctx.drawImage(foto, p.x, p.y, sw, sh,
          p.x + p.dx * avance + Math.sin(p.onda + k * 5) * 10 * dpr * k,
          p.y + p.dy * avance, tam, tam);
      }

      if (siguiente < piezas.length || vivas.length) {
        requestAnimationFrame(cuadro);
      } else {
        vista.remove();
        final.classList.add('visible');
      }
    }
    requestAnimationFrame(cuadro);
  }
})();
