#!/usr/bin/env python3
"""Збирає весь сайт трьома мовами:  python3 _build/build.py

LIVE = False  тестова версія в підпапці (наприклад guitar-residence.com/v2/): закрита від Google.
LIVE = True   основний сайт у корені домену: canonical, hreflang, sitemap.xml, відкрито для Google.
Українські тексти тут і в home.html, переклади в translations.json. Папку _build на хостинг не вантажити."""
import datetime, json, pathlib, re, sys
LIVE = False
FOLDER = 'v2/'                       # папка тестової версії на хостингу
BASE = 'https://guitar-residence.com/'
VARIANT = 'main' if LIVE else 'v2'   # за цією міткою версії видно в Google Analytics
HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent
ROOT = BASE if LIVE else BASE + FOLDER
C = json.loads((HERE / 'content.json').read_text(encoding='utf-8'))
LANGS = {'uk': ('UA', 'Українська', 'uk_UA', 'Мова сайту'), 'en': ('EN', 'English', 'en_US', 'Site language'), 'ru': ('RU', 'Русский', 'ru_RU', 'Язык сайта')}
INDEXED = {'index': '1.0', 'online': '0.9', 'guitar': '0.9', 'piano': '0.9', 'vocal': '0.9', 'privacy-policy': '0.2'}
LEGACY = ['rules', 'privacy-policy', 'shop', 'workshop']   # shop і workshop без посилань у меню, як і на основному сайті
VER = datetime.datetime.now().strftime('%m%d%H%M')

# ---------------------------------------------------------------- переклад
CYR = re.compile('[А-Яа-яІіЇїЄєҐґ]')
norm = lambda t: re.sub(r'\s+', ' ', re.sub("[ʼ’`]|&#x27;", "'", t)).strip()
blank = lambda m: ' ' * len(m.group(0))
TR = {norm(r['uk']): r for f in ('translations-old.json', 'translations.json') if (HERE / f).exists() for r in json.loads((HERE / f).read_text(encoding='utf-8'))}
missing = {}

def html_segs(s, a, b):
    for m in re.finditer(r'<[^>]*>|[^<]+', s[a:b], flags=re.S):
        t, p = m.group(0), a + m.start()
        if t[0] == '<':
            for k in re.finditer(r'[\w-]+="([^"]*)"', t):
                if CYR.search(k.group(1)): yield p + k.start(1), p + k.end(1)
        elif CYR.search(t): yield p + len(t) - len(t.lstrip()), p + len(t.rstrip())

def js_segs(s):
    body = re.sub(r'/\*.*?\*/', blank, re.sub(r'(?m)(^|\s)//[^\n]*', blank, s), flags=re.S)
    for k in re.finditer(r'"((?:[^"\\\n]|\\.)*)"|\'((?:[^\'\\\n]|\\.)*)\'|`([^`]*)`', body):
        g = k.lastindex; t = k.group(g)
        if CYR.search(t): yield k.start(g) + len(t) - len(t.lstrip()), k.start(g) + len(t.rstrip())

def translate(s, lang, spans, where):
    if lang == 'uk': return s
    out, pos = [], 0
    for a, b in sorted(spans):
        key = norm(s[a:b]); r = TR.get(key)
        if not r and key[0] == '«' and key[-1] == '»' and key[1:-1] in TR:   # відгук у лапках
            q = TR[key[1:-1]]; r = {'en': '“' + q['en'] + '”', 'ru': '«' + q['ru'] + '»'}
        if not r: missing.setdefault(key, where); continue
        t = r[lang]
        if key[0] in ',.;:' and t[0] not in ',.;:': t = ' ' + t
        out += [s[pos:a], t]; pos = b
    return ''.join(out) + s[pos:]

# ---------------------------------------------------------------- спільні блоки
HOME = (HERE / 'home.html').read_text(encoding='utf-8')
SEC = {re.match(r'<section class="(\w+)', x)[1]: x for x in re.findall(r'<section.*?</section>', HOME, flags=re.S)}
LOGO_B = '<img src="img/logo-black.png" width="763" height="241" alt="">'
LOGO_W = LOGO_B.replace('black', 'white')
INST = {'guitar': ('Гітара', 'гітару'), 'piano': ('Фортепіано', 'фортепіано'), 'vocal': ('Вокал', 'вокал')}
TEACH = [('roman', 'Романа', 'акустика, електро, класика, бас', '16 років із гітарою', 'c1', '50% 20%'), ('kateryna', 'Катерини', 'естрадний та академічний', '12 років співає', 'c2', '50% 25%'),
         ('vladyslav', 'Владислава', 'класика, сучасне, імпровізація', '16 років за клавішами', 'c3', '50% 20%'), ('anastasiia', 'Анастасії', 'акустика, класика, укулеле', '12 років із гітарою', 'c3', '50% 25%'),
         ('ihor', 'Ігоря', 'джаз, поп, музика з кіно', '11 років за клавішами', 'c1', '45% 30%'), ('maryna', 'Марини', 'естрадний, поп, академічний', '11 років співає', 'c2', '50% 25%')]

def switcher(lang, page):
    def href(l):
        name = 'index' if page == '404' else page
        if page == '404': return '/' + ('' if LIVE else FOLDER) + ('' if l == 'uk' else l + '/')
        return ('' if lang == 'uk' else '../') + ('' if l == 'uk' else l + '/') + name + '.html' if l != lang else name + '.html'
    links = ''.join(f'<a href="{href(l)}" lang="{l}" hreflang="{l}"{" aria-current=true" if l == lang else ""}>{v[1]}</a>' for l, v in LANGS.items())
    return f'<details class="lang"><summary aria-label="{LANGS[lang][3]}: {LANGS[lang][1]}">{LANGS[lang][0]}</summary><div>{links}</div></details>'

def header(page):
    here = lambda a: a if page == 'index' else 'index.html' + a
    prices = '#prices' if page in ('index', 'guitar', 'vocal', 'piano', 'online') else 'index.html#prices'
    book = '#booking' if page in ('index', 'guitar', 'vocal', 'piano', 'online') else 'index.html#booking'
    items = [('guitar.html', 'Гітара'), ('vocal.html', 'Вокал'), ('piano.html', 'Фортепіано'), ('online.html', 'Онлайн'), (here('#teachers'), 'Викладачі'), (prices, 'Ціни')]
    cur = lambda h: ' aria-current="page"' if h == page + '.html' else ''
    nav = ''.join(f'<a href="{h}"{cur(h)}>{t}</a>' for h, t in items)
    return f'''<header class="top">
  <a class="logo" href="{'#top' if page == 'index' else 'index.html'}" aria-label="Guitar Residence, на головну">{LOGO_B}</a>
  <nav class="nav" aria-label="Розділи">{nav}</nav>
  <a class="top-tel" href="tel:+380954054344">095 405 43 44</a>
  <!--lang-->
  <a class="btn btn-wine top-cta" href="{book}">Записатися</a>
  <button class="menu-btn" type="button" id="menuBtn" aria-expanded="false" aria-controls="menu">Меню</button>
</header>
<div class="menu" id="menu" hidden><nav aria-label="Меню">{nav}<a href="{here('#studio')}">Студія</a></nav><p><a href="tel:+380954054344">+38 (095) 405 43 44</a><a href="tel:+380977139634">+38 (097) 713 96 34</a><a href="https://t.me/guitar_residence" target="_blank" rel="noopener">Telegram</a></p></div>'''

FOOTER = f'''<footer class="foot">
  <div class="wrap">
    <a class="logo" href="index.html" aria-label="Guitar Residence, на головну">{LOGO_W}</a>
    <nav aria-label="Напрями"><a href="guitar.html">Гітара</a><a href="vocal.html">Вокал</a><a href="piano.html">Фортепіано</a><a href="online.html">Онлайн</a></nav>
    <nav aria-label="Соцмережі"><a href="https://www.instagram.com/guitar_residence/" target="_blank" rel="noopener">Instagram</a><a href="https://t.me/guitar_residence" target="_blank" rel="noopener">Telegram</a><a href="https://www.tiktok.com/@guitar.residence" target="_blank" rel="noopener">TikTok</a><a href="https://www.facebook.com/profile.php?id=61592858772171" target="_blank" rel="noopener">Facebook</a></nav>
    <nav aria-label="Документи"><a href="rules.html">Правила для учнів</a><a href="privacy-policy.html">Політика конфіденційності</a><button type="button" data-cookies>Налаштування cookies</button></nav>
    <p>© 2026 Guitar Residence. Київ, вул. Хрещатик, 6</p>
  </div>
</footer>'''
COOKIES = '''<div class="cookie" id="cookieBanner" role="region" aria-label="Налаштування cookies" hidden>
  <p>Ми використовуємо cookies для роботи сайту, аналітики та оцінки реклами. Вибір за вами. <a href="privacy-policy.html">Політика конфіденційності</a></p>
  <div class="cookie-detail" id="ccDetail" hidden>
    <label><input type="checkbox" checked disabled><span><b>Необхідні</b> Без них сайт не працює.</span></label>
    <label><input type="checkbox" id="ccAnalytics"><span><b>Аналітичні</b> Google Analytics і Microsoft Clarity допомагають покращувати сайт.</span></label>
    <label><input type="checkbox" id="ccAds"><span><b>Рекламні</b> Google Ads: вимірювання конверсій і ремаркетинг.</span></label>
  </div>
  <div class="cookie-actions"><button class="btn btn-wine" type="button" id="ccAcceptAll">Прийняти всі</button><button class="btn btn-line" type="button" id="ccRejectAll">Лише необхідні</button><button class="btn btn-text" type="button" id="ccToggleSettings">Налаштувати</button><button class="btn btn-line" type="button" id="ccSave" hidden>Зберегти вибір</button></div>
</div>'''
DOCK = '<div class="dock" id="dock"><a class="btn btn-wine" href="#booking">Пробне, 300 грн</a><a class="btn btn-line" href="tel:+380954054344">Подзвонити</a></div>'

def bio(k, gen, h='h3'):
    t = C['teachers'][k]
    return f'''<{h}>{t['name']}</{h}>
    <p class="bio-role">{t['role']}</p>
    <blockquote>{t['quote']}</blockquote>
    <p>{t['bio']}</p>
    <button class="btn btn-wine btn-big" type="button" data-book-teacher="{k}">Записатися до {gen}</button>'''

def poster(k, sub, yrs, col, pos, tag='button'):
    t = C['teachers'][k]; i = INST[t['inst']][0]
    attrs = f'type="button" data-teacher="{k}" aria-haspopup="dialog"' if tag == 'button' else ''
    return f'''<{tag} class="poster {col}" {attrs}><img src="img/{k}.jpg" alt="{t['name']}" loading="lazy" style="object-position:{pos}"><span class="poster-name">{t['name']}</span><span class="poster-info"><b>{i}</b><span>{sub}</span><span>{yrs}</span></span></{tag}>'''

def teachers():
    s = SEC['teachers'].replace('{{POSTERS}}', ''.join('\n      ' + poster(k, sub, y, c, p) for k, g, sub, y, c, p in TEACH))
    return s + ''.join(f'\n<template id="bio-{k}">{bio(k, g, "h2")}</template>' for k, g, *_ in TEACH)

def duo(inst):
    items = ''.join(f'<article class="duo">{poster(k, sub, y, c, p, "div")}<div class="duo-text">{bio(k, g)}</div></article>' for k, g, sub, y, c, p in TEACH if C['teachers'][k]['inst'] == inst)
    return f'<section class="teachers" id="teachers"><div class="wrap"><h2>Хто буде з вами займатися</h2>{items}</div></section>'

def picks(n): return '<svg class="pick" viewBox="0 0 20 23" aria-hidden="true"><use href="#pick"/></svg>' * n
REV = {
 'guitar': [(15, 'пісень за 6 місяців', 'Анастасія, акустична гітара', 'Ходжу до Романа вже пів року. З нуля навчилася грати 15 пісень. Зараз уже сама підбираю акорди. Займаємось акустикою, пробували електро — теж круто. Атмосфера супер, час пролітає непомітно.'),
            (4, 'пісні за декілька місяців', 'Анастасія, гітара', 'Дуже класна гітарна школа! Я за декілька місяців з викладачем Романом встигла вивчити вже 4 повноцінні пісні. А ще там дуже крута атмосфера — одночасно дуже затишно і мотиваційно.')],
 'vocal': [(8, 'пісень за 4 місяці', 'Катерина, естрадний вокал', 'Ніколи не думала, що зможу співати. Пішла з нуля — голос тремтів, не могла навіть звуку видавити. За 4 місяці вже співаю 8 пісень і виступила на дні народженні друга. Катерина — чарівниця, знає, як знайти підхід до кожного.')],
 'piano': [(12, 'пісень за 5 місяців', 'Олександр, сучасна музика', 'Пішов з абсолютного нуля — не знав нот і не міг грати. За 5 місяців уже граю 12 пісень, можу підібрати акорди до нової мелодії сам. Владислав пояснює все дуже зрозуміло, терплячий, знає, як дійти до суті. Студія затишна, інструмент гарний.')]}
SOFIA = 'Пішла з нуля на електрогітару. За 3 місяці вже граю перші рифи й пісні. Роман пояснює все дуже зрозуміло, не поспішає. Інструменти в студії — це великий плюс, не треба тягати свою гітару через усе місто.'
HOMEREV = [(15, 'пісень за 6 місяців', 'Анастасія, акустична гітара', 'З нуля навчилася грати 15 пісень. Зараз уже сама підбираю акорди. Займаємось акустикою, пробували електро — теж круто.'),
 (12, 'пісень за 5 місяців', 'Олександр, фортепіано', 'Пішов з абсолютного нуля — не знав нот і не міг грати. За 5 місяців уже граю 12 пісень, можу підібрати акорди до нової мелодії сам.'),
 (8, 'пісень за 4 місяці', 'Катерина, вокал', 'Голос тремтів, не могла навіть звуку видавити. За 4 місяці вже співаю 8 пісень і виступила на дні народженні друга.')]
def rows(rs): return ''.join(f'''
      <li class="set"><p class="set-count"><strong>{n}</strong> <span>{t}</span></p><div class="picks">{picks(n)}</div><blockquote><p>«{q}»</p><footer>{w}</footer></blockquote></li>''' for n, t, w, q in rs)
def results(inst=None):
    if not inst: return SEC['setlist'].replace('{{ROWS}}', rows(HOMEREV))
    s = SEC['setlist'].replace('{{ROWS}}', rows(REV[inst])).replace('Скільки пісень уже грають наші учні', 'Що кажуть ті, хто вже займається').replace('Числа взято з відгуків самих учнів.', 'Числа взято з відгуків.')
    if inst == 'guitar': s = s.replace('</ol>', f'<li class="set"><p class="set-count"><strong>3</strong> <span>місяці на електрогітарі</span></p><blockquote><p>«{SOFIA}»</p><footer>Софія, електрогітара</footer></blockquote></li></ol>')
    return s

VIDEOS = lambda inst='': f'''<section class="videos" id="videos" data-videos="{inst}"><div class="wrap"><h2>Послухайте наших учнів</h2><p class="intro">Записи із занять і виступів. Справжні люди, які теж починали з першої ноти.</p><div class="video-row" id="videoRow"></div></div></section>'''

def tick(id, n, word, price, per, save, term, note):
    return f'''
      <article class="ticket" data-plan="{id}"><div class="ticket-main"><h3><span>{n}</span> <em>{word}</em></h3><p>{note}</p><p class="term">{term}</p></div>
        <div class="ticket-stub"><p class="price">{price} грн</p><p>{per} грн за заняття. Дешевше за разові на {save} грн.</p><button class="btn btn-line" type="button" data-pick-plan="{id}">Почати з пробного</button></div></article>'''
TICKETS = (tick('4', '4', 'заняття', '2 800', '700', '400', 'Діє місяць від першого заняття', 'Одна година щотижня. Спокійний старт, щоб увійти в ритм.')
 + tick('8', '8', 'занять', '5 200', '650', '1 200', 'Діє місяць від першого заняття', 'Двічі на тиждень. Найшвидше видно прогрес, тому його обирають найчастіше.')
 + tick('12', '12', 'занять', '7 800', '650', '1 800', 'Діє 3 місяці від першого заняття', 'Плаваючий графік. Густіше, коли є час, рідше, коли завал на роботі.'))
PRICES = SEC['prices'].replace('{{TICKETS}}', TICKETS)
det = lambda qa: ''.join(f'<details><summary>{q}</summary><p>{a}</p></details>' for q, a in qa)
HOMEFAQ = [('Що взяти на пробне?', 'Нічого, крім бажання. Інструмент у студії є. Якщо маєте свою гітару, приносьте: подивимося, чи зручно на ній вчитися. Радимо прийти за 5–10 хвилин до початку.'),
 ('Чи можна перенести заняття?', 'Так, якщо попередити щонайменше за 24 години. Тоді заняття відпрацьовуємо в межах терміну абонемента. Якщо попередити пізніше, воно вважається використаним. На час відпустки чи хвороби абонемент можна заморозити. <a href="rules.html">Усі правила</a>'),
 ('А якщо буде тривога або вимкнуть світло?', 'Заняття перенесемо на інший час, воно не згорить.'),
 ('Чи є заняття онлайн?', 'Так, з усіх трьох напрямів, з тими самими викладачами й за тією самою ціною. Можна поєднувати: сьогодні в студії, наступного разу по відеозвʼязку. <a href="online.html">Докладніше про онлайн</a>'),
 ('З якого віку ви приймаєте?', 'Дорослих і підлітків від 12 років. Верхньої межі немає.'),
 ('Чи треба займатися вдома?', 'Бажано. Регулярна практика між уроками дає найбільше. Викладач підкаже, що саме повторити й скільки часу на це потрібно.'),
 ('Чи повертаєте кошти за абонемент?', 'Ні, тому ми й радимо почати з пробного за 300 грн. Абонемент купуєте вже тоді, коли впевнені у викладачі й форматі.')]
FAQ = lambda qa: SEC['faq'].replace('{{FAQ}}', det(qa))

def booking(page):
    s = SEC['booking'].replace('index-experiment-2', f'{VARIANT}-{page}')
    on = page == 'online'
    fmt = f'''<fieldset><legend>Де зручніше?</legend><div class="chips"><label><input type="radio" name="format" value="studio"{'' if on else ' checked'}><span>У студії</span></label><label><input type="radio" name="format" value="online"{' checked' if on else ''}><span>Онлайн</span></label></div></fieldset>
        '''
    s = s.replace('<fieldset><legend>Коли вам зручно?', fmt + '<fieldset><legend>Коли вам зручно?')
    if on: s = s.replace('<div class="field"><label for="dream">', '<div class="field"><label for="city">Ваше місто або часовий пояс</label><input id="city" name="city" maxlength="60" autocomplete="address-level2"></div>\n        <div class="field"><label for="dream">')
    if page in INST: s = s.replace(f'value="{page}"', f'value="{page}" checked')
    return s

# ---------------------------------------------------------------- сторінки напрямів
def hero(h1, lead, school, stage, cta='Записатися на пробне'):
    return f'''<section class="hero" id="top"><div class="hero-text"><h1>{h1}</h1><p class="lead">{lead}</p><p class="hero-school">{school}</p>
    <div class="actions"><a class="btn btn-wine btn-big" href="#booking">{cta}</a><p>300 грн за 45 хвилин<br>сам на сам із викладачем</p></div></div>
  {stage}</section>'''
HINT = 'Немає звуку? Вимкніть беззвучний режим на телефоні.'
BRAVO = re.search(r'<div class="bravo".*?</div>\s*</div>', SEC['hero'], flags=re.S)[0]
CHORDS = ['Am', 'C', 'G', 'Em', 'D', 'E']
STAGE = {
 'guitar': f'''<div class="stage" id="stage"><div class="neck neck-chords" id="neck" data-mode="chords"><svg id="strings" aria-hidden="true"></svg><div class="lanes" id="lanes" role="group" aria-label="Шість струн. Можна грати клавішами від 1 до 6"></div></div>
    <div class="strip"><p class="lyrics chord-name" id="lyrics" aria-live="polite"></p><button class="btn btn-sun" type="button" id="loop">Програти коло</button><div class="modes chord-set" role="group" aria-label="Акорд">{''.join(f'<button type="button" data-chord="{c}" aria-pressed="false">{c}</button>' for c in CHORDS)}</div><p class="hint">Цифри на грифі показують, який палець куди ставити: 1 вказівний, 4 мізинець.</p></div></div>''',
 'piano': f'''<div class="stage" id="stage"><div class="neck neck-keys" id="neck"><div class="keys" id="keys" role="group" aria-label="Клавіатура фортепіано"></div>{BRAVO}</div>
    <div class="strip"><p class="lyrics" id="lyrics" aria-hidden="true"></p><div class="modes" role="group" aria-label="Що грати"><button type="button" data-song="ode" aria-pressed="true">Ода радості</button><button type="button" data-song="shchedryk" aria-pressed="false">Щедрик</button><button type="button" data-song="free" aria-pressed="false">Вільна гра</button></div><p class="hint" id="hint" aria-live="polite">{HINT}</p></div></div>''',
 'vocal': '''<div class="stage" id="stage"><div class="neck neck-voice" id="neck"><canvas id="voice" aria-hidden="true"></canvas><p class="voice-note" id="voiceNote">а-а-а</p><div class="voice-bar" aria-hidden="true"><i id="voiceBar"></i></div></div>
    <div class="strip"><p class="lyrics voice-status" id="voiceStatus" aria-live="polite">Увімкніть мікрофон і тягніть одну ноту три секунди</p><button class="btn btn-sun" type="button" id="voiceBtn">Увімкнути мікрофон</button><p class="hint">Голос не записується й нікуди не надсилається: ноту визначає ваш браузер.</p></div></div>''',
 'online': '''<div class="stage" id="stage"><div class="neck neck-call"><div class="call"><figure><img src="img/roman.jpg" alt=""><figcaption>Роман, гітара</figcaption></figure><figure><img src="img/kateryna.jpg" alt=""><figcaption>Катерина, вокал</figcaption></figure><figure><img src="img/vladyslav.jpg" alt=""><figcaption>Владислав, фортепіано</figcaption></figure><figure class="call-you"><b id="myTime">--:--</b><figcaption>Ви</figcaption></figure></div></div>
    <div class="strip strip-clock"><label for="zone">Де ви зараз?</label><select id="zone"></select><p class="clock-line" id="clockLine" aria-live="polite"></p><div class="day" id="day" aria-hidden="true"><i class="day-now"></i></div><div class="day-scale" aria-hidden="true"><span>0:00</span><span>6:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div></div></div>'''}
PAGE = {
 'guitar': dict(h1='Візьміть свій перший акорд', lead='Оберіть акорд, подивіться, куди ставити пальці, і проведіть по струнах.', school='Уроки гітари в Києві та онлайн: акустика, електро, класика, бас і укулеле. Для дорослих і підлітків від 12 років.',
   h2='П’ять інструментів, п’ять характерів', intro='Натисніть, щоб почути різницю. На пробному допоможемо обрати свій.', foot='Усе це є в студії, тож приходьте з порожніми руками.',
   styles=[('Акустика', 'Улюблені пісні під власний спів: акорди, бої, перебори.', 'acoustic'), ('Електрогітара', 'Рифи, соло, блюз і рок.', 'electric'), ('Класика', 'Гра пальцями, рівний звук і правильна постановка рук.', 'nylon'), ('Бас', 'Ритм, на якому тримається весь гурт.', 'bass'), ('Укулеле', 'Чотири м’які струни й дуже швидкий старт.', 'uke')]),
 'piano': dict(h1='Зіграйте «Оду радості» однією рукою', lead='Натискайте клавішу, що світиться. Ліву руку поки зіграє школа.', school='Уроки фортепіано в Києві та онлайн: класика, сучасна музика, джаз. Ноти знати не потрібно.',
   h2='Що ви гратимете', intro='Послухайте чотири напрями й оберіть, куди тягне.', foot='У студії є електронне фортепіано й навушники. Свій інструмент для старту не потрібен.',
   styles=[('Класика', 'Міцна база й рівна робота обох рук.', 'elise'), ('Сучасна музика', 'Пісні, саундтреки й кавери через акорди.', 'pop'), ('Джаз та імпровізація', 'Гармонія, свінг і гра без нот.', 'jazz'), ('Акомпанемент', 'Граєте й співаєте одночасно.', 'accomp')]),
 'vocal': dict(h1='Заспівайте «а» і побачите свою ноту', lead='Увімкніть мікрофон і потягніть будь-який зручний звук. Гарно співати не обов’язково.', school='Уроки вокалу в Києві та онлайн: естрадний, поп і академічний. Навіть якщо ви ніколи не співали.',
   h2='З чим працюємо', intro='Голос будується поступово, від дихання до сцени.', foot='У студії є мікрофон, акустична система й тиха кімната, де ніхто сторонній не слухає.',
   styles=[('Дихання', 'З нього починаємо: без зажимів голос звучить вільніше.', ''), ('Інтонація', 'Вчимося чути ноту й потрапляти в неї.', ''), ('Естрада й поп', 'Сучасні пісні, які ви обираєте самі.', ''), ('Академічний вокал', 'Класична техніка й робота з опорою.', ''), ('Сцена', 'Мікрофон, подача й спокій перед людьми.', '')])}

def direction(p):
    d = PAGE[p]
    demo = lambda k: f'<button class="play play-s" type="button" data-demo="{k}"><span class="sr">Послухати</span></button>' if k else ''
    styles = f'''<section class="styles wrap" id="styles"><h2>{d['h2']}</h2><p class="intro">{d['intro']}</p><ul class="style-list{'' if d['styles'][0][2] else ' no-sound'}">{''.join(f'<li>{demo(k)}<h3>{n}</h3><p>{t}</p></li>' for n, t, k in d['styles'])}</ul><p class="style-foot">{d['foot']}</p></section>'''
    path = f'''<section class="path" id="path" data-inst="{p}"><div class="wrap"><h2>Як росте ваша гра</h2><p class="intro">Послухайте той самий «Щедрик» на кожному етапі.</p><ol class="steps steps-full" id="steps">{''.join(f'<li><button class="play" type="button" data-level="{i}"><span class="sr">Послухати</span></button><div><h3>{w}</h3><ul>{"".join(f"<li>{x}</li>" for x in l)}</ul></div><canvas></canvas></li>' for i, (w, l) in enumerate(C['program'][p]))}</ol><div class="path-foot"><p>Терміни орієнтовні: усе залежить від того, як часто ви займаєтеся і скільки практикуєте вдома.</p><a class="btn btn-sun btn-big" href="#booking">Записатися на {INST[p][1]}</a></div></div></section>'''
    if p == 'vocal': path = path.replace('Як росте ваша гра', 'Як росте ваш голос')
    faq = [[q, a] for q, a in C['faq'][p]]
    return '\n'.join([hero(d['h1'], d['lead'], d['school'], STAGE[p]), styles, path, results(p), VIDEOS(p), duo(p), PRICES, FAQ(faq), booking(p)])

def online():
    need = [('Гітара онлайн', 'guitar', ['Своя гітара, бас або укулеле', 'Камера, у яку видно гриф і обидві руки', 'Стабільний інтернет']), ('Вокал онлайн', 'vocal', ['Тихе приміщення, де можна співати вголос', 'Телефон або ноутбук із мікрофоном', 'Стабільний інтернет']), ('Фортепіано онлайн', 'piano', ['Піаніно, цифрове піаніно або синтезатор', 'Камера, у яку видно клавіші й руки', 'Стабільний інтернет'])]
    ready = f'''<section class="ready wrap" id="ready"><h2>Чи все у вас готове?</h2><p class="intro">Позначте, що вже є. Більшого для першого уроку не треба.</p><div class="ready-grid">{''.join(f'<fieldset data-ready="{k}"><legend>{n}</legend>' + ''.join(f'<label><input type="checkbox"><span>{x}</span></label>' for x in l) + f'<p class="ready-status" aria-live="polite"></p><button class="btn btn-line" type="button" data-book-inst="{k}">Записатися на {INST[k][1]}</button></fieldset>' for n, k, l in need)}</div><p class="style-foot">Немає інструмента? Напишіть нам у <a href="https://t.me/guitar_residence" target="_blank" rel="noopener">Telegram</a>, підкажемо, який обрати для початку.</p></section>'''
    how = [('Залишаєте контакти', 'Вкажіть напрям і місто, де ви зараз. Ми відповімо протягом кількох годин у робочий час.'), ('Узгоджуємо деталі', 'Підбираємо викладача, зручний час і сервіс для відеозвʼязку.'), ('Знайомитеся й граєте', '45 хвилин один на один: говоримо про вашу ціль, визначаємо рівень і пробуємо перші вправи.'), ('Обираєте свій темп', '4, 8 або 12 занять по 60 хвилин. Формат можна поєднувати: частину занять онлайн, частину в студії.')]
    steps = f'''<section class="how" id="how"><div class="wrap"><h2>Від заявки до першої пісні</h2><ol class="how-list">{''.join(f'<li><h3>{a}</h3><p>{b}</p></li>' for a, b in how)}</ol></div></section>'''
    a = ['ви живете не в Києві або за кордоном', 'не хочете витрачати час на дорогу', 'маєте вдома свій інструмент', 'часто їздите, але хочете займатися регулярно']
    b = ['вам зручно діставатися до Хрещатика', 'у вас ще немає інструмента — у студії він є', 'хочете спробувати різні інструменти перед купівлею', 'удома немає тихого місця для занять']
    ul = lambda l: '<ul>' + ''.join(f'<li>{x}</li>' for x in l) + '</ul>'
    vs = f'''<section class="versus wrap" id="versus"><h2>Онлайн чи в студії</h2><p class="intro">Викладачі, тривалість і ціна однакові. Різниця в тому, де вам зручніше займатися.</p><div class="versus-grid"><div class="v-online"><h3>Обирайте онлайн, якщо</h3>{ul(a)}</div><div class="v-studio"><h3>Обирайте студію, якщо</h3>{ul(b)}</div></div></section>'''
    h = hero('Ваш урок там, де ви зараз', 'Гітара, вокал і фортепіано з викладачем один на один по відеозв’язку. З дому, з іншого міста чи з-за кордону.', 'Оберіть своє місто, і ми покажемо, коли викладачі вільні за вашим часом.', STAGE['online'], 'Записатися на онлайн-урок').replace('коли викладачі вільні', 'коли школа працює')
    play = f'''<section class="try" id="play"><div class="try-text"><h2>Оберіть інструмент і зіграйте «Щедрик»</h2><p>Торкайтеся того, що світиться, решту підхопить школа. Оберете вокал, і кожну ноту проспіває голос.</p><div class="modes" role="group" aria-label="Інструмент"><button type="button" data-play="guitar" aria-pressed="true">Гітара</button><button type="button" data-play="piano" aria-pressed="false">Фортепіано</button><button type="button" data-play="vocal" aria-pressed="false">Вокал</button></div></div>
<div class="stage"><div class="neck" id="neck"><svg id="strings" aria-hidden="true"></svg><div class="lanes" id="lanes" role="group" aria-label="Шість струн. Можна грати клавішами від 1 до 6"></div><div class="keys" id="keys" role="group" aria-label="Клавіатура фортепіано" hidden></div>{BRAVO}</div>
<div class="strip"><p class="lyrics" id="lyrics" aria-hidden="true"></p><p class="hint" id="hint" aria-live="polite">Немає звуку? Вимкніть беззвучний режим на телефоні.</p></div></div></section>'''
    return '\n'.join([h, play, ready, steps, vs, VIDEOS(), teachers(), PRICES, FAQ(C['faq']['online']), booking('online')])

THANKS = f'''<section class="thanks-page"><div class="wrap booking-grid"><div><h1>Заявку отримали</h1><p class="intro">Дякуємо! Зателефонуємо або напишемо протягом кількох годин у робочий час, щоб узгодити день і викладача.</p>
  <ul class="thanks-list"><li id="bringNothing">Інструмент брати не потрібно, він є в студії.</li><li>Подумайте про пісню, з якої хочеться почати.</li><li>Маєте запитання? Напишіть, відповімо в чаті.</li></ul>
  <div class="actions"><a class="btn btn-wine btn-big" href="https://t.me/guitar_residence" target="_blank" rel="noopener">Написати в Telegram</a><a class="btn btn-line btn-big" href="index.html">На головну</a></div></div>
  {re.search(r'<aside.*?</aside>', SEC['booking'], flags=re.S)[0]}</div></section>'''
P404 = '''<section class="thanks-page"><div class="wrap"><h1>Такої ноти тут немає</h1><p class="intro">Сторінку перейменували або адресу введено з помилкою. Почніть із головної.</p><div class="actions"><a class="btn btn-wine btn-big" href="index.html">На головну</a></div></div></section>'''
POLICY = {
 'uk': ['Додаткові можливості сайту', 'На сторінці вокалу можна ввімкнути мікрофон, щоб побачити свою ноту. Звук обробляється лише у вашому браузері: ми його не записуємо й нікуди не передаємо. Доступ до мікрофона можна будь-коли скасувати в налаштуваннях браузера.', 'Відео учнів розміщені на YouTube. Програвач завантажується лише після натискання на відео, і тоді Google може отримати технічні дані про перегляд.', 'У формі запису ви також можете вказати зручний час, формат занять, місто або часовий пояс і бажану пісню. Разом із заявкою ми отримуємо позначку, чи скористалися ви музичними вправами на сайті.'],
 'en': ['Additional website features', 'On the vocal page you can turn on your microphone to see the note you are singing. The sound is processed only in your browser: we do not record it or send it anywhere. You can revoke microphone access in your browser settings at any time.', 'Student videos are hosted on YouTube. The player loads only after you click a video, and Google may then receive technical data about the viewing.', 'In the booking form you can also give a convenient time, lesson format, city or time zone and a song you would like to play. Together with the request we receive a note of whether you used the musical exercises on the website.'],
 'ru': ['Дополнительные возможности сайта', 'На странице вокала можно включить микрофон, чтобы увидеть свою ноту. Звук обрабатывается только в вашем браузере: мы его не записываем и никуда не передаём. Доступ к микрофону можно в любой момент отозвать в настройках браузера.', 'Видео учеников размещены на YouTube. Плеер загружается только после нажатия на видео, и тогда Google может получить технические данные о просмотре.', 'В форме записи вы также можете указать удобное время, формат занятий, город или часовой пояс и желаемую песню. Вместе с заявкой мы получаем отметку, пользовались ли вы музыкальными упражнениями на сайте.']}

def legacy(p, lang):
    s = (HERE / 'legacy' / lang / f'{p}.html').read_text(encoding='utf-8')
    if p == 'privacy-policy':
        h, *ps = POLICY[lang]; i = s.index('</section>', s.index('id="cookies"'))
        s = s[:i] + f'<h3>{h}</h3>' + ''.join(f'<p>{x}</p>' for x in ps) + s[i:]
    return f'<div class="legacy legacy-{p}">{s}</div>'

# ---------------------------------------------------------------- складання
PICK = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="pick" viewBox="0 0 20 23"><path d="M10 0c5.6 0 10 1.7 10 6 0 6-5.600 17-10 17S0 12 0 6c0-4.300 4.400-6 10-6z"/></symbol></svg>'
DIALOG = '<dialog id="bio" aria-label="Викладач"><button class="close" type="button" aria-label="Закрити">×</button><img id="bioImg" alt=""><div class="bio-text" id="bioText"></div></dialog><dialog id="player" aria-label="Відео"><button class="close" type="button" aria-label="Закрити">×</button><div id="playerBox"></div></dialog>'
url = lambda l, p: ROOT + ('' if l == 'uk' else l + '/') + ('' if p == 'index' else p + '.html')

def head(lang, page):
    m = C['meta'][page][lang]; idx = LIVE and page in INDEXED
    og = f'<meta property="og:type" content="website"><meta property="og:site_name" content="Guitar Residence"><meta property="og:locale" content="{LANGS[lang][2]}"><meta property="og:title" content="{m["title"]}"><meta property="og:description" content="{m["desc"]}"><meta property="og:url" content="{url(lang, page)}"><meta property="og:image" content="{ROOT}img/og-image.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">'
    seo = f'<link rel="canonical" href="{url(lang, page)}">' + ''.join(f'\n<link rel="alternate" hreflang="{l}" href="{url(l, page)}">' for l in LANGS) + f'\n<link rel="alternate" hreflang="x-default" href="{url("uk", page)}">' if idx else '<meta name="robots" content="noindex">'
    ld = ''.join(f'\n<script type="application/ld+json">{x.strip()}</script>' for x in m['ld'])
    up = '' if lang == 'uk' else '../'
    if page == '404': up = '/' + ('' if LIVE else FOLDER)
    return f'''<!DOCTYPE html>
<html lang="{lang}" data-variant="{VARIANT}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="google-site-verification" content="QK4cHbtlRD4CjRqHFoUl75hQLJM_wB_RyLgxqzabCBQ">
<title>{m['title']}</title>
<meta name="description" content="{m['desc']}">
{seo}
{og}
<meta name="theme-color" content="#FFC52E">
<link rel="icon" href="{up}img/favicon-192.png" type="image/png">
<link rel="apple-touch-icon" href="{up}img/apple-touch-icon.png">
<!-- Згода на cookies, Google Analytics, Google Ads, Tag Manager і Microsoft Clarity -->
<script src="{up}tags.js?v={VER}"></script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Commissioner:wght@400;500;600;700&family=Dela+Gothic+One&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{up}style.css?v={VER}">{ld}
</head>'''

def home():
    path = SEC['path'].replace('<button class="btn btn-sun btn-big" type="button" id="pathCta">Записатися на гітару</button>', '<div class="actions"><button class="btn btn-sun btn-big" type="button" id="pathCta">Записатися на гітару</button><a class="btn btn-ghost btn-big" id="pathMore" href="guitar.html">Уся програма</a></div>')
    return '\n'.join([SEC['hero'], SEC['doubts'], path, results(), VIDEOS(), teachers(), PRICES, SEC['studio'], FAQ(HOMEFAQ), booking('index')])

def body(page):
    if page == 'index': return home()
    if page in PAGE: return direction(page)
    return {'online': online, 'thank-you': lambda: THANKS, '404': lambda: P404}[page]()

def main():
    app = page_js = None; files = {}
    pages = ['index', 'guitar', 'vocal', 'piano', 'online', 'thank-you', '404'] + LEGACY
    for page in pages:
        full = page in ('index', 'guitar', 'vocal', 'piano', 'online')
        for lang in LANGS:
            shell = lambda inner: PICK + '\n<a class="skip" href="#main">Перейти до вмісту</a>\n' + header(page) + '\n<main id="main">\n' + inner + '\n</main>\n' + FOOTER + '\n' + (DOCK + DIALOG if full else '') + COOKIES
            if page in LEGACY:
                a, b = shell('\0').split('\0')
                h = translate(a, lang, html_segs(a, 0, len(a)), page) + legacy(page, lang) + translate(b, lang, html_segs(b, 0, len(b)), page)
            else:
                s = shell(body(page)); h = translate(s, lang, html_segs(s, 0, len(s)), page)
            up = '' if lang == 'uk' else '../'
            h = re.sub(r'(src|href)="img/', rf'\1="{up}img/', h).replace('<!--lang-->', switcher(lang, page))
            if lang != 'uk': h = h.replace('<input type="hidden" name="source_page"', f'<input type="hidden" name="language" value="{lang}">\n        <input type="hidden" name="source_page"')
            h = h.replace('<input type="hidden" name="message"', f'<input type="hidden" name="_next" value="{url(lang, "thank-you")}">\n        <input type="hidden" name="message"')
            if lang == 'en': h = h.replace('placeholder="+38 (0__) ___ __ __"', 'placeholder="+ country code and number"')
            h = re.sub(r"(?<=[а-яіїєґА-ЯІЇЄҐ])['ʼ](?=[а-яіїєґ])", '’', h)
            h = re.sub(r'(?<=\d) (?=\d{3} (?:грн|UAH))', '\u00a0', h); h = re.sub(r'(?<=\d) (?=грн|UAH)', '\u00a0', h)
            js = f'<script src="{up}site.js?v={VER}"></script>' + (f'<script src="{up}videos.js?v={VER}"></script><script src="{up}recordings.js?v={VER}"></script><script src="app.js?v={VER}"></script>' if full else '')
            if page == '404':
                r = '/' + ('' if LIVE else FOLDER); h = re.sub(r'(src|href)="(?:\.\./)?img/', rf'\1="{r}img/', h); js = js.replace(f'src="{up}site', f'src="{r}site')
                h = re.sub(r'href="([\w-]+)\.html', lambda m: f'href="{r}{"" if lang == "uk" else lang + "/"}{m[1]}.html', h)
            files[('' if lang == 'uk' else lang + '/') + page + '.html'] = head(lang, page) + f'\n<body class="page-{page}">\n' + h + '\n' + js + '\n</body>\n</html>\n'
    src = (HERE / 'app.src.js').read_text(encoding='utf-8')
    for lang in LANGS: files[('' if lang == 'uk' else lang + '/') + 'app.js'] = translate(src, lang, js_segs(src), 'app.js')
    if missing:
        (HERE / 'missing.json').write_text(json.dumps(list(missing), ensure_ascii=False, indent=0), encoding='utf-8')
        sys.exit(f'Немає перекладу: {len(missing)} рядків, список у _build/missing.json')
    if LIVE:
        sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
        for p, pr in INDEXED.items():
            for l in LANGS: sm.append(f'<url><loc>{url(l, p)}</loc>' + ''.join(f'<xhtml:link rel="alternate" hreflang="{x}" href="{url(x, p)}"/>' for x in LANGS) + f'<lastmod>{datetime.date.today()}</lastmod><priority>{pr}</priority></url>')
        files['sitemap.xml'] = '\n'.join(sm + ['</urlset>', ''])
        files['robots.txt'] = 'User-agent: *\nAllow: /\nDisallow: /thank-you.html\nDisallow: /en/thank-you.html\nDisallow: /ru/thank-you.html\n\nSitemap: ' + BASE + 'sitemap.xml\n'
    for n, t in files.items():
        f = OUT / n; f.parent.mkdir(exist_ok=True); f.write_text(t, encoding='utf-8')
    (HERE / 'missing.json').unlink(missing_ok=True)
    print('Готово:', len(files), 'файлів, версія', 'основна' if LIVE else 'тестова /' + FOLDER)

if __name__ == '__main__': main()
