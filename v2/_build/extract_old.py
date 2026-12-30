#!/usr/bin/env python3
"""Разовий імпорт зі старого сайту: програми, біографії, відгуки, питання, SEO-теги,
а також повні тексти правил, політики, магазину й майстерні трьома мовами.
Запускати ще раз треба лише тоді, коли ці тексти змінилися на старому сайті."""
import json, pathlib, re, html
HERE = pathlib.Path(__file__).resolve().parent
OLD = HERE.parent.parent
DIR = {'uk': OLD / 'ua', 'en': OLD / 'en', 'ru': OLD / 'ru'}
sq = lambda t: re.sub(r'\s+', ' ', t).strip()
read = lambda l, p: (OLD / '404.html' if (l, p) == ('uk', '404') else DIR[l] / f'{p}.html').read_text(encoding='utf-8')

def mails(s):  # Cloudflare сховав адреси, повертаємо звичайні посилання
    def dec(m):
        b = bytes.fromhex(m.group(1)); mail = bytes(x ^ b[0] for x in b[1:]).decode().replace('guitar.residence@', 'guitarresidence@')
        return f'<a href="mailto:{mail}">{mail}</a>'
    return re.sub(r'<a href="/cdn-cgi/l/email-protection[^"]*"><span class="__cf_email__" data-cfemail="(\w+)">.*?</span></a>', dec, s, flags=re.S)

out = {'meta': {}, 'faq': {}, 'program': {}, 'teachers': {}, 'reviews': {}}
for p in ['index', 'guitar', 'vocal', 'piano', 'online', 'rules', 'privacy-policy', 'shop', 'workshop', 'thank-you', '404']:
    out['meta'][p] = {}
    for l in DIR:
        s = read(l, p); g = lambda r: (re.search(r, s, re.S) or [None, ''])[1]
        out['meta'][p][l] = {'title': g(r'<title>(.*?)</title>'), 'desc': g(r'<meta name="description" content="([^"]*)"'),
                             'ld': re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S)}
for p in ['guitar', 'vocal', 'piano', 'online']:
    s = read('uk', p)
    out['faq'][p] = [[sq(q), sq(re.sub(r'\s*&rarr;', '', a))] for q, a in re.findall(r'<summary>(.*?)</summary>\s*<div class="faq-answer">(.*?)</div>', s, re.S)]
    out['program'][p] = [[sq(w), [sq(x) for x in re.findall(r'<li>(.*?)</li>', u, re.S)]] for w, u in re.findall(r'<div class="program-when">(.*?)</div>\s*<ul>(.*?)</ul>', s, re.S)]
    for a in re.findall(r'<article class="teacher-profile.*?</article>', s, re.S):
        k = re.search(r'images/(\w+)\.jpg', a)[1]
        out['teachers'][k] = {'name': sq(re.search(r'<h3>(.*?)</h3>', a, re.S)[1]), 'role': sq(re.search(r'teacher-role">(.*?)</div>', a, re.S)[1]),
            'bio': sq(re.search(r'teacher-role">.*?</div>\s*<p>(.*?)</p>', a, re.S)[1]), 'tags': [sq(x) for x in re.findall(r'<li>(.*?)</li>', a, re.S)],
            'quote': sq(re.search(r'teacher-quote"><p>(.*?)</p>', a, re.S)[1]), 'inst': p}
for p, a, b in [('rules', '<!-- HERO -->', '<!-- FOOTER -->'), ('privacy-policy', '<section class="doc-hero">', '</main>'), ('shop', '<main id="main">', '</main>'), ('workshop', '<main id="main">', '</main>')]:
    for l in DIR:
        s = mails(read(l, p)); s = s[s.index(a):]; s = s[:s.index(b)]
        s = re.sub(r'<!--.*?-->|</?main[^>]*>', '', s, flags=re.S)
        s = re.sub(r'\s*<div class="label">.*?</div>', '', s, flags=re.S)
        s = re.sub(r'<h1([^>]*)>(.*?)</h1>', lambda m: f'<h1{m[1]}>' + sq(re.sub(r'</?span>', '', m[2])) + '</h1>', s, flags=re.S)
        s = re.sub(r'\s*(?:&rarr;|→)', '', s); s = re.sub(r'(?:&larr;|←)\s*', '', s)
        s = s.replace(' style="color:var(--accent)"', '').replace(' reveal"', '"').replace('#booking-form', '#booking')
        s = re.sub(r'<span class="ic">.*?</span>\s*', '', s, flags=re.S)
        assert 'cdn-cgi' not in s and '__cf_' not in s, (l, p)
        f = HERE / 'legacy' / l; f.mkdir(parents=True, exist_ok=True); (f / f'{p}.html').write_text(s.strip() + '\n', encoding='utf-8')
(HERE / 'content.json').write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
(HERE / 'translations-old.json').write_text((OLD / '_i18n/translations.json').read_text(encoding='utf-8'), encoding='utf-8')
print({k: len(v) for k, v in out.items()}, list(out['teachers']), {k: [len(x[1]) for x in v] for k, v in out['program'].items()}, {k: len(v) for k, v in out['faq'].items()})
