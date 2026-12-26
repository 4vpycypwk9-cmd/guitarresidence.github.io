/* =====================================================================
   СЕЗОННЕ ОФОРМЛЕННЯ — зима / Новий рік
   Працює, лише коли на <html> стоїть data-season="winter".
   · анімований сніг (canvas)
   · гірлянда під хедером (якщо її ще немає в розмітці)
   · святкова смуга над хедером
   Щоб вимкнути після свят — прибери data-season="winter" з <html> на сторінках.
===================================================================== */
(function () {
    var root = document.documentElement;
    if (root.getAttribute('data-season') !== 'winter') return;

    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- святкова смуга ---------- */
    function addBanner() {
        if (document.querySelector('.season-banner')) return;
        var header = document.querySelector('header');
        if (!header) return;
        var bar = document.createElement('div');
        bar.className = 'season-banner';
        var text = {
            uk: ['З наступаючим Новим роком! Почніть рік із музики —', 'запишіться на пробне заняття'],
            en: ['Happy New Year! Start it with music:', 'book a trial lesson'],
            ru: ['С наступающим Новым годом! Начните год с музыки —', 'запишитесь на пробное занятие']
        }[root.lang] || ['', ''];
        bar.innerHTML = '<span class="dot" aria-hidden="true"></span>' + text[0] +
            '<a href="' + (document.getElementById('booking-form') ? '' : 'index.html') + '#booking-form">' + text[1] + ' &rarr;</a>';
        header.parentNode.insertBefore(bar, header);
    }

    /* ---------- гірлянда ---------- */
    function addGarland() {
        var header = document.querySelector('header');
        if (!header || header.querySelector('.garland')) return;
        var kinds = ['amber', 'warm', 'ice', 'berry'];
        var html = '<svg class="garland-wire" viewBox="0 0 1200 46" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.4">' +
            '<path vector-effect="non-scaling-stroke" stroke-linecap="round" d="M0 6Q75 34 150 6Q225 34 300 6Q375 34 450 6Q525 34 600 6Q675 34 750 6Q825 34 900 6Q975 34 1050 6Q1125 34 1200 6"/></svg>';
        var n = 0;
        for (var seg = 0; seg < 8; seg++) {
            [0.2, 0.4, 0.6, 0.8].forEach(function (t) {
                var x = (seg + t) / 8 * 100;
                var y = 6 + 28 * 2 * t * (1 - t); // точка на дузі
                html += '<i class="bulb bulb--' + kinds[n % 4] + '" style="left:' + x.toFixed(2) + '%;top:' + (y * 40 / 46).toFixed(1) + 'px;animation-delay:' + ((n % 7) * 0.31).toFixed(2) + 's"></i>';
                n++;
            });
        }
        var g = document.createElement('div');
        g.className = 'garland';
        g.setAttribute('aria-hidden', 'true');
        g.innerHTML = html;
        header.appendChild(g);
    }

    /* ---------- сніг ---------- */
    function startSnow() {
        if (reduceMotion) return;
        var canvas = document.getElementById('seasonalCanvas');
        if (!canvas) {
            canvas = document.createElement('canvas');
            canvas.id = 'seasonalCanvas';
            canvas.setAttribute('aria-hidden', 'true');
            document.body.insertBefore(canvas, document.body.firstChild);
        }
        var ctx = canvas.getContext('2d');
        if (!ctx) return;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var width, height, flakes = [];
        var running = true;

        function resize() {
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        function makeFlake(randomY) {
            var depth = Math.random();             // 0 — далеко, 1 — близько
            var r = 1.4 + depth * 4.4;
            return {
                x: Math.random() * width,
                y: randomY ? Math.random() * height : -12,
                r: r,
                crystal: r > 3.6,                  // великі — сніжинки-кристали, малі — крапки
                vy: 0.22 + depth * 0.75,
                vx: -0.2 + Math.random() * 0.4,
                sway: Math.random() * Math.PI * 2,
                angle: Math.random() * Math.PI * 2,
                spin: -0.01 + Math.random() * 0.02,
                alpha: 0.18 + depth * 0.45
            };
        }

        function init() {
            var count = Math.min(50, Math.max(14, Math.floor(width / 30)));
            flakes = [];
            for (var i = 0; i < count; i++) flakes.push(makeFlake(true));
        }

        function drawCrystal(f) {
            ctx.save();
            ctx.translate(f.x, f.y);
            ctx.rotate(f.angle);
            ctx.lineWidth = 0.9;
            ctx.lineCap = 'round';
            for (var i = 0; i < 6; i++) {
                var a = Math.PI / 3 * i;
                var dx = Math.cos(a) * f.r, dy = Math.sin(a) * f.r;
                ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx, dy); ctx.stroke();
                var bx = dx * 0.55, by = dy * 0.55, len = f.r * 0.32;
                for (var s = -1; s <= 1; s += 2) {
                    var ang = a + s * 0.65;
                    ctx.beginPath(); ctx.moveTo(bx, by);
                    ctx.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len); ctx.stroke();
                }
            }
            ctx.restore();
        }

        function frame() {
            if (!running) return;
            ctx.clearRect(0, 0, width, height);
            var light = root.getAttribute('data-theme') === 'light';
            var color = light ? '120,140,170' : '255,255,255';
            for (var i = 0; i < flakes.length; i++) {
                var f = flakes[i];
                f.sway += 0.01;
                f.y += f.vy;
                f.x += f.vx + Math.sin(f.sway) * 0.3;
                f.angle += f.spin;
                if (f.y > height + 12) { flakes[i] = makeFlake(false); continue; }
                if (f.x < -12) f.x = width + 12;
                if (f.x > width + 12) f.x = -12;
                ctx.globalAlpha = f.alpha;
                if (f.crystal) {
                    ctx.strokeStyle = 'rgb(' + color + ')';
                    drawCrystal(f);
                } else {
                    ctx.fillStyle = 'rgb(' + color + ')';
                    ctx.beginPath(); ctx.arc(f.x, f.y, f.r * 0.45, 0, Math.PI * 2); ctx.fill();
                }
            }
            ctx.globalAlpha = 1;
            requestAnimationFrame(frame);
        }

        resize(); init(); frame();
        var t;
        window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { resize(); init(); }, 150); });
        document.addEventListener('visibilitychange', function () {
            var wasRunning = running;
            running = !document.hidden;
            if (running && !wasRunning) frame();
        });
    }

    function ready(fn) {
        if (document.readyState !== 'loading') fn();
        else document.addEventListener('DOMContentLoaded', fn);
    }
    ready(function () { addBanner(); addGarland(); startSnow(); });
})();
