# Checks prerendered build output (/app/frontend/build) for SEO content + JSON-LD. Run after `yarn build`.
import json, re, os, html as H
from collections import Counter

B = '/app/frontend/build'
fails = []

def ok(cond, msg):
    print(('PASS ' if cond else 'FAIL ') + msg)
    if not cond: fails.append(msg)

def read(route):
    p = os.path.join(B, route.strip('/'), 'index.html') if route != '/' else os.path.join(B, 'index.html')
    return open(p, encoding='utf8').read()

def ld(h):
    blocks = re.findall(r'<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>', h, re.S)
    out = []
    for b in blocks:
        try:
            d = json.loads(H.unescape(b) if '&quot;' in b else b)
            out.append(d)
        except Exception as e:
            fails.append(f'invalid json-ld: {e}'); print('FAIL json parse', b[:100])
    return out

def visible(h):
    h = re.sub(r'<script.*?</script>', ' ', h, flags=re.S)
    h = re.sub(r'<style.*?</style>', ' ', h, flags=re.S)
    h = re.sub(r'<head.*?</head>', ' ', h, flags=re.S)
    h = re.sub(r'<[^>]+>', ' ', h)
    return re.sub(r'\s+', ' ', H.unescape(h))

routes = ['/', '/services', '/galerie', '/temoignages', '/blog', '/contact', '/politique-de-confidentialite', '/mentions-legales']
slugs = [d for d in os.listdir(os.path.join(B, 'blog')) if os.path.isdir(os.path.join(B, 'blog', d))]
routes += [f'/blog/{s}' for s in slugs]

for r in routes:
    h = read(r)
    blocks = ld(h)
    types = Counter(b.get('@type') for b in blocks)
    for b in blocks:
        ok('@context' in b and '@type' in b, f'{r} json-ld {b.get("@type")} has @context/@type')
    dup = [t for t, c in types.items() if c > 1 and t != 'Service']
    ok(not dup, f'{r} no duplicate JSON-LD types {dict(types)}')
    v = visible(h)
    if r != '/mentions-legales':
        ok('Bocquelet' not in v, f'{r} visible text has no Bocquelet')
    ok('2 mois avant' not in v, f'{r} no "2 mois avant"')
    titles = re.findall(r'<title[^>]*>(.*?)</title>', h)
    ok(len(titles) == 1, f'{r} exactly one <title>: {titles}')
    canon = re.findall(r'rel="canonical"', h)
    ok(len(canon) == 1, f'{r} one canonical ({len(canon)})')
    descs = re.findall(r'<meta[^>]*name="description"', h)
    ok(len(descs) == 1, f'{r} one meta description ({len(descs)})')
    globals()['V_' + re.sub(r'\W', '_', r)] = (h, v, blocks)

# Home
h, v, bl = V__
ok(re.search(r'<h1[^>]*>[^<]*Wedding planner à Valenciennes', h) is not None or 'Wedding planner à Valenciennes' in v, 'home H1 text')
h1s = re.findall(r'<h1[^>]*>(.*?)</h1>', h, re.S); print('  home h1:', [visible(x) for x in h1s])
from importlib import util
faq = [b for b in bl if b['@type'] == 'FAQPage'][0]
ok(len(faq['mainEntity']) == 6, 'home FAQPage 6 Q')
for q in faq['mainEntity']:
    ok(q['acceptedAnswer']['text'][:60] in v, f'home answer in HTML: {q["name"][:40]}')
    print('   words', len(q['acceptedAnswer']['text'].split()))
ok('Mes accompagnements démarrent à partir de 1 200 €, avec la formule coordination jour J' in v, 'home price FAQ text')
for p in ['4 500', '2 900', '1 200', 'Sur devis']:
    ok(p in v, f'home service card price {p}')
biz = [b for b in bl if b['@type'] == 'ProfessionalService'][0]
ok(biz['address']['streetAddress'] == '39 rue Émile Zola' and biz['address']['postalCode'] == '59135', 'biz address')
ok(len(biz['areaServed']) == 8, 'biz areaServed 8')
ok(biz['openingHoursSpecification'][0]['opens'] == '09:00' and len(biz['openingHoursSpecification'][0]['dayOfWeek']) == 6, 'opening hours')
ok(len(biz['sameAs']) == 2 and biz.get('telephone') and biz.get('email') and biz.get('priceRange'), 'biz sameAs/tel/email/priceRange')
per = [b for b in bl if b['@type'] == 'Person']
ok(per and per[0]['name'] == 'Virginie Bocquelet' and per[0].get('worksFor'), 'Person JSON-LD')
ok(any(b['@type'] == 'WebSite' for b in bl), 'WebSite JSON-LD')
ok('avis' in v.lower(), 'home reviews block text present')

# Services
h, v, bl = V__services
t = Counter(b['@type'] for b in bl)
ok(t['Service'] == 4 and t['FAQPage'] == 1, f'/services types {dict(t)}')
ok('Échéances de paiement' in v and '30 % à la signature' in v, '/services payment schedule')
ok('À partir de 1 200€ (coordination jour J)' in v or 'À partir de 1 200 € (coordination jour J)' in v, '/services hero price')
for p in ['4 500', '2 900', '1 200', 'Sur devis']:
    ok(p in v, f'/services card price {p}')
f = [b for b in bl if b['@type'] == 'FAQPage'][0]
for q in f['mainEntity']:
    ok(q['acceptedAnswer']['text'][:60] in v, f'/services answer in HTML: {q["name"][:40]}')

# Blog
h, v, bl = V__blog
ok('Conseils et inspirations pour votre mariage dans les Hauts-de-France' in re.findall(r'<title[^>]*>(.*?)</title>', h)[0], '/blog title')
ok(re.search(r'<h1[^>]*>\s*Conseils et inspirations pour votre mariage dans les Hauts-de-France', h) is not None, '/blog H1')
h2 = [visible(x).strip() for x in re.findall(r'<h2[^>]*>(.*?)</h2>', h, re.S)]
ok(len(h2) >= 9, f'/blog article titles as h2 ({len(h2)})')

# Articles
for s in slugs:
    h, v, bl = globals()['V__blog_' + re.sub(r'\W', '_', s)]
    ok(len(v.split()) > 400, f'/blog/{s} article text ({len(v.split())} words)')
h, v, bl = V__blog_cout_wedding_planner
t = Counter(b['@type'] for b in bl)
ok(t['Article'] == 1 and t['BreadcrumbList'] == 1 and t['FAQPage'] == 1, f'cout types {dict(t)}')
a = [b for b in bl if b['@type'] == 'Article'][0]
for k in ['headline', 'datePublished', 'dateModified', 'author', 'image', 'publisher']:
    ok(bool(a.get(k)), f'Article.{k}')
ok('En bref' in v and '<table' in h, 'cout En bref + table')
ok(len(([b for b in bl if b['@type'] == 'FAQPage'][0])['mainEntity']) == 3, 'cout FAQ 3')

# Static index shell
ok('ld+json' not in open('/app/frontend/public/index.html').read(), 'public/index.html no static JSON-LD')
print('\nFAILS:', len(fails))
for f in fails: print(' -', f)
