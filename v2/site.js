/* Те, що потрібно на кожній сторінці: меню, cookies, події для аналітики, квиток на «дякуємо». */
(function () {
    'use strict';
    var $ = function (s) { return document.querySelector(s); };
    window.grTrack = function (name, params) {
        params = params || {}; params.transport_type = 'beacon'; params.page_path = location.pathname;
        window.gtag('event', name, params);
    };

    /* ---------- меню ---------- */
    var btn = $('#menuBtn'), menu = $('#menu'), lang = $('.lang');
    function toggle(on) { menu.hidden = !on; btn.setAttribute('aria-expanded', on); document.body.classList.toggle('no-scroll', on); }
    btn.addEventListener('click', function () { toggle(menu.hidden); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) toggle(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (!menu.hidden) { toggle(false); btn.focus(); } lang.open = false; } });
    document.addEventListener('click', function (e) { if (!lang.contains(e.target)) lang.open = false; });
    addEventListener('resize', function () { if (innerWidth > 1080 && !menu.hidden) toggle(false); });

    /* ---------- cookies ---------- */
    var bar = $('#cookieBanner'), detail = $('#ccDetail'), save = $('#ccSave'), an = $('#ccAnalytics'), ads = $('#ccAds');
    function apply(a, d) {
        var g = function (x) { return x ? 'granted' : 'denied'; };
        var c = { analytics_storage: g(a), ad_storage: g(d), ad_user_data: g(d), ad_personalization: g(d) };
        window.gtag('consent', 'update', c); window.grClarityConsent(c);
        try { localStorage.setItem('gr_consent', JSON.stringify(c)); localStorage.setItem('gr_consent_set', '1'); } catch (e) {}
        show(false);
    }
    function show(on) { bar.hidden = !on; document.body.classList.toggle('has-cookie', on); }
    function details(on) { detail.hidden = save.hidden = !on; }
    var set = false; try { set = localStorage.getItem('gr_consent_set') === '1'; } catch (e) {}
    if (!set) show(true);
    $('#ccAcceptAll').addEventListener('click', function () { apply(true, true); });
    $('#ccRejectAll').addEventListener('click', function () { apply(false, false); });
    $('#ccToggleSettings').addEventListener('click', function () { details(detail.hidden); });
    save.addEventListener('click', function () { apply(an.checked, ads.checked); });
    document.querySelectorAll('[data-cookies]').forEach(function (b) {
        b.addEventListener('click', function () {
            try { var c = JSON.parse(localStorage.getItem('gr_consent') || '{}'); an.checked = c.analytics_storage === 'granted'; ads.checked = c.ad_storage === 'granted'; } catch (e) {}
            details(true); show(true); $('#ccAcceptAll').focus();
        });
    });

    /* ---------- кліки на контакти (назви подій ті самі, що й на основному сайті) ---------- */
    document.addEventListener('click', function (e) {
        var a = e.target.closest('a[href]'); if (!a) return;
        var h = a.getAttribute('href'), n = h.indexOf('tel:') === 0 ? 'phone' : (h.match(/(t\.me|instagram\.com|facebook\.com|tiktok\.com)/) || [])[1];
        if (n) window.grTrack('click_' + ({ 't.me': 'telegram' }[n] || n.replace('.com', '')), { link_location: (a.closest('header,footer,section,aside,div') || a).className });
    }, true);

    /* ---------- сторінка «дякуємо»: конверсія після справжньої заявки та готовий квиток ---------- */
    if (document.body.classList.contains('page-thank-you')) {
        var lead = null, t = null;
        try { lead = JSON.parse(sessionStorage.getItem('gr_lead_pending') || 'null'); sessionStorage.removeItem('gr_lead_pending'); t = JSON.parse(sessionStorage.getItem('gr_ticket') || 'null'); } catch (e) {}
        if (lead && lead.id) window.gtag('event', 'generate_lead', { event_id: lead.id, lead_source: 'website_form' });
        if (t && t.online) $('#bringNothing').hidden = true;
        if (t) Object.keys(t).forEach(function (id) { var el = document.getElementById(id); if (el) el.textContent = t[id]; });
        $('#pass').classList.add('done');
    }
})();
