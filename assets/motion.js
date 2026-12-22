/* =====================================================================
   РУХ: золоті струни під першим екраном + світіння карток за курсором.
   Струни вібрують, коли їх торкається курсор або палець. Анімація малюється,
   лише поки струни звучать, і вимикається при «зменшенні руху» в системі.
===================================================================== */
(function () {
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- світіння карток ---------- */
    if (!reduce && window.matchMedia('(hover: hover)').matches) {
        document.addEventListener('pointermove', function (e) {
            var card = e.target.closest && e.target.closest('.trial-step, .pricing-plan, .program-card, .review, .service-card, .teacher-profile, .step, .perk, .dir-cross a');
            if (!card) return;
            var r = card.getBoundingClientRect();
            card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
            card.style.setProperty('--my', (e.clientY - r.top) + 'px');
        }, { passive: true });
    }

    /* ---------- струни ---------- */
    var hero = document.querySelector('.hero');
    if (!hero) return;
    var box = document.createElement('div');
    box.className = 'strings';
    box.setAttribute('aria-hidden', 'true');
    var canvas = document.createElement('canvas');
    box.appendChild(canvas);
    hero.parentNode.insertBefore(box, hero.nextSibling);
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, running = false, lastY = null, lastT = 0;

    var strings = [2.6, 2.2, 1.8, 1.4, 1.1, 0.9].map(function (w, i) {
        return { w: w, amp: 0, at: 0.5, t0: 0, f: 0.05 + i * 0.009 };
    });

    function yOf(i) { return H * (0.16 + i * 0.136); }

    function draw(now) {
        ctx.clearRect(0, 0, W, H);
        var alive = false;
        strings.forEach(function (s, i) {
            var age = now - s.t0;
            var a = s.amp * Math.exp(-age / 650);
            if (a > 0.15) alive = true; else a = 0;
            var y = yOf(i);
            var glow = Math.min(1, a / 9);
            var g = ctx.createLinearGradient(0, 0, W, 0);
            g.addColorStop(0, 'rgba(200,155,74,0)');
            g.addColorStop(0.18, 'rgba(200,155,74,' + (0.45 + glow * 0.4) + ')');
            g.addColorStop(Math.min(0.8, Math.max(0.2, s.at)), 'rgba(250,228,176,' + (0.75 + glow * 0.25) + ')');
            g.addColorStop(0.82, 'rgba(200,155,74,' + (0.45 + glow * 0.4) + ')');
            g.addColorStop(1, 'rgba(200,155,74,0)');
            ctx.strokeStyle = g;
            ctx.lineWidth = s.w;
            ctx.beginPath();
            ctx.moveTo(0, y);
            if (a) {
                var swing = Math.cos(age * s.f) * a;
                for (var x = 0; x <= W; x += 8) {
                    var p = x / W;
                    var shape = Math.sin(Math.PI * p) * 0.65 + Math.sin(2 * Math.PI * p) * 0.35 * (s.at < 0.5 ? 1 : -1);
                    ctx.lineTo(x, y + swing * shape);
                }
            }
            ctx.lineTo(W, y);
            ctx.stroke();
        });
        if (alive) requestAnimationFrame(draw); else running = false;
    }
    function kick() { if (!running) { running = true; requestAnimationFrame(draw); } }

    function pluck(i, at, power) {
        var s = strings[i];
        s.amp = Math.min(13, power); s.at = at; s.t0 = performance.now();
        kick();
    }
    function strum() {
        if (reduce) return;
        strings.forEach(function (_, i) { setTimeout(function () { pluck(i, 0.35, 10 - i); }, i * 70); });
    }

    function resize() {
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        W = box.clientWidth; H = box.clientHeight;
        canvas.width = W * dpr; canvas.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        draw(performance.now());
    }
    window.addEventListener('resize', resize);
    resize();
    if (reduce) return;

    box.addEventListener('pointermove', function (e) {
        var r = box.getBoundingClientRect();
        var y = e.clientY - r.top, now = performance.now();
        if (lastY !== null && now - lastT < 200) {
            for (var i = 0; i < strings.length; i++) {
                var sy = yOf(i);
                if ((lastY - sy) * (y - sy) <= 0 && lastY !== y) pluck(i, (e.clientX - r.left) / W, 5 + Math.abs(y - lastY) * 0.6);
            }
        }
        lastY = y; lastT = now;
    }, { passive: true });
    box.addEventListener('pointerleave', function () { lastY = null; });
    box.addEventListener('pointerdown', strum);

    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) {
            if (en[0].isIntersecting) strum();
        }, { threshold: 0.6 }).observe(box);
    }
})();
