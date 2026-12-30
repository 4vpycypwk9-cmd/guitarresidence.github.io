/* Згода на cookies + теги. Ті самі ідентифікатори, що й на основному сайті:
   Google Analytics G-VHRPR9SMJF, Google Ads AW-18602559231, Tag Manager GTM-KN6G7TTJ.
   Microsoft Clarity завантажує Tag Manager, тут лише передаємо йому згоду.
   Теги вмикаються тільки на справжньому сайті, щоб перегляд на комп'ютері не псував статистику. */
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
(function () {
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied', wait_for_update: 500 });
    gtag('set', 'ads_data_redaction', true);
    gtag('set', 'url_passthrough', true);
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem('gr_consent') || 'null'); } catch (e) {}
    if (saved) gtag('consent', 'update', saved);

    window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
    window.grClarityConsent = function (c) {
        c = c || {};
        window.clarity('consentv2', { ad_Storage: c.ad_storage === 'granted' ? 'granted' : 'denied', analytics_Storage: c.analytics_storage === 'granted' ? 'granted' : 'denied' });
    };
    window.grClarityConsent(saved);

    if (!/(^|\.)guitar-residence\.com$|\.github\.io$/.test(location.hostname)) return;
    function load(src) { var s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); }
    gtag('js', new Date());
    // site_variant показує в Analytics, яку версію сайту бачила людина
    gtag('config', 'G-VHRPR9SMJF', { site_variant: document.documentElement.getAttribute('data-variant') });
    gtag('config', 'AW-18602559231');
    load('https://www.googletagmanager.com/gtag/js?id=G-VHRPR9SMJF');
    dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    load('https://www.googletagmanager.com/gtm.js?id=GTM-KN6G7TTJ');
})();
