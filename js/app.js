(() => {
  const $ = (sel, root = document) => root.querySelector(sel);

  const year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  const state = {
    theme: localStorage.getItem('studypal_theme') || 'auto',
    contrast: localStorage.getItem('studypal_contrast') === '1',
    motion: localStorage.getItem('studypal_motion') === '1',
  };

  const apply = () => {
    // Theme
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const dark = state.theme === 'dark' || (state.theme === 'auto' && prefersDark);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';

    // Contrast
    document.body.classList.toggle('contrast-high', state.contrast);

    // Motion
    document.body.classList.toggle('motion-reduce', state.motion);

    const bTheme = document.querySelector('[data-action="theme"]');
    const bContrast = document.querySelector('[data-action="contrast"]');
    const bMotion = document.querySelector('[data-action="motion"]');

    if (bTheme) bTheme.setAttribute('aria-pressed', dark ? 'true' : 'false');
    if (bContrast) bContrast.setAttribute('aria-pressed', state.contrast ? 'true' : 'false');
    if (bMotion) bMotion.setAttribute('aria-pressed', state.motion ? 'true' : 'false');
  };

  const cycleTheme = () => {
    // Cycle
    const order = ['auto', 'dark', 'light'];
    const i = order.indexOf(state.theme);
    state.theme = order[(i + 1) % order.length];
    localStorage.setItem('studypal_theme', state.theme);
    apply();
  };

  const toggleContrast = () => {
    // Contrast
    state.contrast = !state.contrast;
    localStorage.setItem('studypal_contrast', state.contrast ? '1' : '0');
    apply();
  };

  const toggleMotion = () => {
    // Motion
    state.motion = !state.motion;
    localStorage.setItem('studypal_motion', state.motion ? '1' : '0');
    apply();
  };

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;

    const action = t.getAttribute('data-action');
    if (!action) return;

    // Action
    if (action === 'theme') cycleTheme();
    if (action === 'contrast') toggleContrast();
    if (action === 'motion') toggleMotion();
  });

  apply();

  const timerRoot = document.querySelector('[data-timer]');
  if (timerRoot) {
    const labelEl = $('[data-timer-label]', timerRoot);
    const timeEl = $('[data-timer-time]', timerRoot);
    const barEl = $('[data-timer-bar]', timerRoot);
    const progEl = $('[data-timer-progress]', timerRoot);
    const soundBtn = $('[data-timer-sound]', timerRoot);

    const focusSec = 25 * 60;
    const breakSec = 5 * 60;

    let mode = 'focus';
    let total = focusSec;
    let left = focusSec;
    let running = false;
    let raf = 0;
    let last = 0;
    let soundOn = false;

    const fmt = (s) => {
      // Format
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`;
    };

    const render = () => {
      // Render
      if (labelEl) labelEl.textContent = mode === 'focus' ? 'Fokus' : 'Pause';
      if (timeEl) timeEl.textContent = fmt(left);

      const done = total - left;
      const pct = total > 0 ? (done / total) * 100 : 0;

      if (barEl) barEl.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      if (progEl) progEl.setAttribute('aria-valuenow', String(done));
    };

    const beep = (freq) => {
      // Beep
      try{
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;

        const ctx = new Ctx();
        const o = ctx.createOscillator();
        const g = ctx.createGain();

        o.type = 'sine';
        o.frequency.value = freq;

        g.gain.value = 0.0001;
        g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);

        o.connect(g);
        g.connect(ctx.destination);

        o.start();
        o.stop(ctx.currentTime + 0.26);

        o.onended = () => {
          ctx.close();
        };
      }catch(_){}
    };

    const chime = () => {
      // Sound
      if (!soundOn) return;
      const f = mode === 'focus' ? 660 : 440;
      beep(f);
    };

    const switchMode = () => {
      // Mode
      mode = mode === 'focus' ? 'break' : 'focus';
      total = mode === 'focus' ? focusSec : breakSec;
      left = total;
      render();
      chime();
    };

    const tick = (ts) => {
      // Tick
      if (!running) return;
      if (!last) last = ts;
      const dt = Math.floor((ts - last) / 1000);
      if (dt > 0) {
        last = ts;
        left = Math.max(0, left - dt);
        render();
        if (left === 0) switchMode();
      }
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      // Start
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(tick);
    };

    const pause = () => {
      // Pause
      running = false;
      last = 0;
      if (raf) cancelAnimationFrame(raf);
    };

    const reset = () => {
      // Reset
      pause();
      mode = 'focus';
      total = focusSec;
      left = focusSec;
      render();
    };

    const toggleSound = () => {
      // Sound
      soundOn = !soundOn;
      if (soundBtn) soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
      if (soundOn) beep(880);
    };

    timerRoot.addEventListener('click', (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;

      // Timer
      if (t.hasAttribute('data-timer-start')) start();
      if (t.hasAttribute('data-timer-pause')) pause();
      if (t.hasAttribute('data-timer-reset')) reset();
      if (t.hasAttribute('data-timer-sound')) toggleSound();
    });

    render();
  }

  const form = document.querySelector('[data-todo-form]');
  const list = document.querySelector('[data-todo-list]');
  const meta = document.querySelector('[data-todo-meta]');
  if (form && list) {
    const key = 'studypal_todos';

    const load = () => {
      // Load
      try{
        return JSON.parse(localStorage.getItem(key) || '[]');
      }catch(_){
        return [];
      }
    };

    const save = (items) => {
      // Save
      localStorage.setItem(key, JSON.stringify(items));
    };

    const renderTodos = () => {
      // Render
      const items = load();
      list.innerHTML = '';

      items.forEach((item, idx) => {
        const li = document.createElement('li');
        li.className = 'todo-item';

        const left = document.createElement('span');
        left.textContent = item;

        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'btn btn-ghost';
        del.textContent = 'Entfernen';
        del.setAttribute('data-del', String(idx));

        li.appendChild(left);
        li.appendChild(del);
        list.appendChild(li);
      });

      if (meta) meta.textContent = items.length ? `${items.length} Aufgabe(n) gespeichert.` : 'Keine Aufgaben gespeichert.';
    };

    form.addEventListener('submit', (e) => {
      // Add
      e.preventDefault();
      const fd = new FormData(form);
      const raw = String(fd.get('task') || '').trim();
      if (!raw) return;

      const items = load();
      items.unshift(raw);
      save(items);

      form.reset();
      renderTodos();
    });

    list.addEventListener('click', (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;

      // Delete
      const idx = t.getAttribute('data-del');
      if (idx === null) return;

      const items = load();
      items.splice(Number(idx), 1);
      save(items);
      renderTodos();
    });

    renderTodos();
  }

  const products = {
    pro_month: { id: 'pro_month', name: 'StudyPal Pro (Monat)', price: 4.90 },
    pro_year: { id: 'pro_year', name: 'StudyPal Pro (Jahr)', price: 49.00 },
    lifetime: { id: 'lifetime', name: 'StudyPal Lifetime', price: 39.00 },
  };

  const cartKey = 'studypal_cart';
  const couponKey = 'studypal_coupon';

  const money = (n) => {
    // Money
    return new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR' }).format(n);
  };

  const loadCart = () => {
    // Load
    try{
      return JSON.parse(localStorage.getItem(cartKey) || '[]');
    }catch(_){
      return [];
    }
  };

  const saveCart = (items) => {
    // Save
    localStorage.setItem(cartKey, JSON.stringify(items));
  };

  const loadCoupon = () => {
    // Load
    return (localStorage.getItem(couponKey) || '').trim().toUpperCase();
  };

  const saveCoupon = (code) => {
    // Save
    localStorage.setItem(couponKey, code.trim().toUpperCase());
  };

  const calc = (items, code) => {
    // Calc
    const subtotal = items.reduce((sum, it) => sum + (it.price * it.qty), 0);
    const valid = code === 'STUDY10';
    const discount = valid ? subtotal * 0.10 : 0;
    const total = Math.max(0, subtotal - discount);
    return { subtotal, discount, total, valid };
  };

  const addToCart = (id) => {
    // Add
    const p = products[id];
    if (!p) return;

    const items = loadCart();
    const found = items.find(x => x.id === id);
    if (found) found.qty += 1;
    else items.push({ id: p.id, name: p.name, price: p.price, qty: 1 });

    saveCart(items);
    renderCart();
  };

  const setQty = (id, qty) => {
    // Qty
    const items = loadCart();
    const it = items.find(x => x.id === id);
    if (!it) return;

    it.qty = Math.max(1, Math.min(99, qty));
    saveCart(items);
    renderCart();
  };

  const removeItem = (id) => {
    // Remove
    const items = loadCart().filter(x => x.id !== id);
    saveCart(items);
    renderCart();
  };

  const clearCart = () => {
    // Clear
    localStorage.removeItem(cartKey);
    renderCart();
  };

  const renderCart = () => {
    // Render
    const items = loadCart();
    const code = loadCoupon();
    const totals = calc(items, code);

    const countEl = document.querySelector('[data-cart-count]');
    const liveEl = document.querySelector('[data-cart-live]');
    const listEl = document.querySelector('[data-cart-list]');
    const subEl = document.querySelector('[data-cart-subtotal]');
    const disEl = document.querySelector('[data-cart-discount]');
    const totEl = document.querySelector('[data-cart-total]');

    const count = items.reduce((s, it) => s + it.qty, 0);
    if (countEl) countEl.textContent = String(count);

    if (subEl) subEl.textContent = money(totals.subtotal);
    if (disEl) disEl.textContent = money(totals.discount);
    if (totEl) totEl.textContent = money(totals.total);

    if (listEl) {
      listEl.innerHTML = '';
      items.forEach((it) => {
        const li = document.createElement('li');
        li.className = 'cart-item';

        const left = document.createElement('div');
        left.className = 'cart-left';

        const name = document.createElement('div');
        name.className = 'cart-name';
        name.textContent = it.name;

        const price = document.createElement('div');
        price.className = 'muted cart-price';
        price.textContent = `${money(it.price)} × ${it.qty}`;

        left.appendChild(name);
        left.appendChild(price);

        const right = document.createElement('div');
        right.className = 'cart-right';

        const dec = document.createElement('button');
        dec.type = 'button';
        dec.className = 'btn btn-ghost';
        dec.textContent = '−';
        dec.setAttribute('data-qty', 'dec');
        dec.setAttribute('data-id', it.id);
        dec.setAttribute('aria-label', 'Menge reduzieren');

        const qty = document.createElement('span');
        qty.className = 'cart-qty';
        qty.textContent = String(it.qty);

        const inc = document.createElement('button');
        inc.type = 'button';
        inc.className = 'btn btn-ghost';
        inc.textContent = '+';
        inc.setAttribute('data-qty', 'inc');
        inc.setAttribute('data-id', it.id);
        inc.setAttribute('aria-label', 'Menge erhöhen');

        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'btn btn-ghost';
        rm.textContent = 'Entfernen';
        rm.setAttribute('data-remove', '1');
        rm.setAttribute('data-id', it.id);

        right.appendChild(dec);
        right.appendChild(qty);
        right.appendChild(inc);
        right.appendChild(rm);

        li.appendChild(left);
        li.appendChild(right);
        listEl.appendChild(li);
      });
    }

    if (liveEl) {
      if (!items.length) liveEl.textContent = 'Noch keine Produkte im Warenkorb.';
      else liveEl.textContent = totals.valid ? 'Rabattcode aktiv: STUDY10.' : 'Warenkorb aktualisiert.';
    }

    renderCheckout();
  };

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;

    // Add
    const addId = t.getAttribute('data-add-product');
    if (addId) addToCart(addId);

    // Remove
    const rm = t.getAttribute('data-remove');
    const rid = t.getAttribute('data-id');
    if (rm && rid) removeItem(rid);

    // Qty
    const q = t.getAttribute('data-qty');
    const qid = t.getAttribute('data-id');
    if (q && qid) {
      const items = loadCart();
      const it = items.find(x => x.id === qid);
      if (!it) return;

      if (q === 'dec') setQty(qid, it.qty - 1);
      if (q === 'inc') setQty(qid, it.qty + 1);
    }
  });

  const couponForm = document.querySelector('[data-coupon-form]');
  if (couponForm) {
    couponForm.addEventListener('submit', (e) => {
      // Coupon
      e.preventDefault();
      const fd = new FormData(couponForm);
      const raw = String(fd.get('coupon') || '');
      saveCoupon(raw);
      renderCart();
    });
  }

  const renderCheckout = () => {
    // Render
    const listEl = document.querySelector('[data-checkout-list]');
    const liveEl = document.querySelector('[data-checkout-live]');
    const subEl = document.querySelector('[data-checkout-subtotal]');
    const disEl = document.querySelector('[data-checkout-discount]');
    const totEl = document.querySelector('[data-checkout-total]');

    if (!listEl && !liveEl && !subEl && !disEl && !totEl) return;

    const items = loadCart();
    const code = loadCoupon();
    const totals = calc(items, code);

    if (subEl) subEl.textContent = money(totals.subtotal);
    if (disEl) disEl.textContent = money(totals.discount);
    if (totEl) totEl.textContent = money(totals.total);

    if (listEl) {
      listEl.innerHTML = '';
      items.forEach((it) => {
        const li = document.createElement('li');
        li.className = 'cart-item';

        const left = document.createElement('div');
        left.className = 'cart-left';

        const name = document.createElement('div');
        name.className = 'cart-name';
        name.textContent = it.name;

        const price = document.createElement('div');
        price.className = 'muted cart-price';
        price.textContent = `${money(it.price)} × ${it.qty}`;

        left.appendChild(name);
        left.appendChild(price);

        li.appendChild(left);
        listEl.appendChild(li);
      });
    }

    if (liveEl) {
      if (!items.length) liveEl.textContent = 'Dein Warenkorb ist leer. Bitte zuerst im Shop etwas hinzufügen.';
      else liveEl.textContent = totals.valid ? 'Rabattcode aktiv: STUDY10.' : 'Bestellung bereit.';
    }
  };

  const checkoutForm = document.querySelector('[data-checkout-form]');
  if (checkoutForm) {
    const errorEl = document.querySelector('[data-checkout-error]');
    const successEl = document.querySelector('[data-checkout-success]');

    checkoutForm.addEventListener('submit', (e) => {
      // Submit
      e.preventDefault();

      const items = loadCart();
      if (!items.length) {
        if (errorEl) errorEl.textContent = 'Warenkorb ist leer. Bitte im Shop ein Produkt hinzufügen.';
        return;
      }

      const fd = new FormData(checkoutForm);
      const agree = fd.get('agree');
      if (!agree) {
        if (errorEl) errorEl.textContent = 'Bitte Lizenzbedingungen und Datenschutz bestätigen.';
        return;
      }

      if (errorEl) errorEl.textContent = '';

      clearCart();
      localStorage.removeItem(couponKey);

      checkoutForm.closest('.card')?.setAttribute('hidden', 'hidden');
      const other = checkoutForm.closest('.checkout-layout')?.querySelectorAll('.card');
      if (other) other.forEach((c, i) => { if (i === 0) c.setAttribute('hidden', 'hidden'); });

      if (successEl) successEl.hidden = false;
    });
  }

  renderCart();
})();
