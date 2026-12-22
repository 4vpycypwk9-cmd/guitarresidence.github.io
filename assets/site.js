/* Базова поведінка інтерфейсу для сторінок магазину й майстерні:
   тема, хедер, мобільне меню, плавний скрол, поява секцій.
   (Скопійовано з index.html — на старих сторінках цей код лишається інлайн.) */
    /* ---------- Тема ---------- */
    (function () {
        var root = document.documentElement;
        var toggle = document.getElementById('theme-toggle');
        var icon = toggle ? toggle.querySelector('span') : null;

        function paint() {
            var isLight = root.getAttribute('data-theme') === 'light';
            if (icon) icon.textContent = isLight ? '\u{1F319}' : '\u2600\uFE0F';
            if (toggle) toggle.setAttribute('aria-label', ({
                uk: ['Увімкнути темну тему', 'Увімкнути світлу тему'],
                en: ['Switch to dark theme', 'Switch to light theme'],
                ru: ['Включить тёмную тему', 'Включить светлую тему']
            }[root.lang] || ['', ''])[isLight ? 0 : 1]);
        }
        paint();

        if (toggle) {
            toggle.addEventListener('click', function () {
                var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
                root.setAttribute('data-theme', next);
                try { localStorage.setItem('theme', next); } catch (e) {}
                paint();
            });
        }
    })();

    /* ---------- Хедер: тінь після скролу + кнопки вгору / мобільна панель ---------- */
    (function () {
        var header = document.getElementById('mainHeader');
        var toTop = document.getElementById('toTop');
        var mobileBar = document.getElementById('mobileBar');
        var ticking = false;

        function update() {
            var y = window.pageYOffset || document.documentElement.scrollTop;
            if (header) header.classList.toggle('is-scrolled', y > 8);
            if (toTop) toTop.classList.toggle('is-visible', y > 700);
            if (mobileBar) mobileBar.classList.toggle('is-visible', y > 400);
            ticking = false;
        }
        window.addEventListener('scroll', function () {
            if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
        }, { passive: true });
        update();

        if (toTop) {
            toTop.addEventListener('click', function () {
                var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
            });
        }
    })();

    /* ---------- Мобільне меню ---------- */
    var nav = document.getElementById('mainNav');
    var backdrop = document.getElementById('navBackdrop');
    var menuBtn = document.querySelector('.menu');

    function openMenu() {
        if (!nav) return;
        nav.classList.add('active');
        if (backdrop) { backdrop.hidden = false; backdrop.classList.add('active'); }
        document.body.style.overflow = 'hidden';
        if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');
        var closeBtn = nav.querySelector('.nav-close');
        if (closeBtn) closeBtn.focus();
    }
    function closeMenu() {
        if (!nav) return;
        nav.classList.remove('active');
        if (backdrop) { backdrop.classList.remove('active'); backdrop.hidden = true; }
        document.body.style.overflow = '';
        if (menuBtn) { menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.focus(); }
    }
    function toggleMenu() {
        if (!nav) return;
        if (nav.classList.contains('active')) { closeMenu(); } else { openMenu(); }
    }
    if (nav) {
        nav.querySelectorAll('a').forEach(function (link) {
            link.addEventListener('click', closeMenu);
        });
    }
    if (backdrop) backdrop.addEventListener('click', closeMenu);
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
            if (nav && nav.classList.contains('active')) closeMenu();
        }
    });

    /* ---------- Плавний скрол до якорів ---------- */
    document.querySelectorAll('a[href^="#"]:not([href="#"])').forEach(function (anchor) {
        anchor.addEventListener('click', function (e) {
            var id = this.getAttribute('href').slice(1);
            var target = document.getElementById(id);
            if (!target) return;
            e.preventDefault();
            var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
            history.replaceState(null, '', '#' + id);
        });
    });

    /* ---------- М'яка поява секцій ---------- */
    (function () {
        var items = document.querySelectorAll('.reveal');
        if (!items.length) return;
        if (!('IntersectionObserver' in window)) {
            items.forEach(function (el) { el.classList.add('in-view'); });
            return;
        }
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('in-view');
                    io.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
        items.forEach(function (el) { io.observe(el); });
    })();

