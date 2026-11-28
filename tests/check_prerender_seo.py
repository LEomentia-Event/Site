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
# Only 'à partir de 1 200 €' (coordination jour J) is public; cards intentionally show no prices
for p in ['4 500', '2 900']:
    ok(p not in v and p not in json.dumps(bl, ensure_ascii=False), f'home has no old price {p}')
ok('1 200' in v, 'home shows 1 200')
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
for p in ['4 500', '2 900']:
    ok(p not in v and p not in json.dumps(bl, ensure_ascii=False), f'/services has no old price {p}')
md = re.findall(r'<meta[^>]*name="description"[^>]*content="([^"]*)"', h) or re.findall(r'<meta[^>]*content="([^"]*)"[^>]*name="description"', h)
ok(md and '4 500' not in md[0] and '2 900' not in md[0], f'/services meta desc no per-formula prices: {md[:1]}')
svc = [b for b in bl if b['@type'] == 'Service']
priced = [b for b in svc if b.get('offers', {}).get('price')]
ok(len(priced) == 1 and str(priced[0]['offers']['price']) == '1200', f'/services only one Service priced 1200 ({[b.get("name") for b in priced]})')
ok(all(b['offers'].get('description') == 'Sur devis personnalisé' for b in svc if b not in priced), '/services other Services Sur devis personnalisé')
ok('/blog/cout-wedding-planner' in h and 'Comprendre les tarifs' in v, '/services pricing article link')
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
SHORT_OK = {'erreurs-eviter-mariage', 'organiser-mariage-sans-stress'}  # old short articles, expected
for s in slugs:
    if s in SHORT_OK: continue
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
ok(a['publisher'].get('@id') == 'https://leomentia-event.fr/#business', f'Article publisher @id {a["publisher"]}')
for p in ['4 500', '2 900']:
    ok(p not in v and p not in json.dumps(bl, ensure_ascii=False), f'cout no old price {p}')
ok('table-scroll' in h, 'cout table wrapped in .table-scroll')
ok('Sur devis' in v and '1 200' in v, 'cout Sur devis + 1 200')
# blog list + llms.txt
hb, vb, blb = V__blog
for p in ['4 500', '2 900']:
    ok(p not in vb and p not in json.dumps(blb, ensure_ascii=False), f'/blog no old price {p}')
llms = open(os.path.join(B, 'llms.txt'), encoding='utf8').read()
for p in ['4 500', '2 900', '4500', '2900']:
    ok(p not in llms, f'llms.txt no {p}')
# all pages
for r in routes:
    hh, vv, bb = globals()['V_' + re.sub(r'\W', '_', r)]
    ok('4 500' not in vv and '2 900' not in vv, f'{r} no 4 500/2 900 visible')

# Static index shell
ok('ld+json' not in open('/app/frontend/public/index.html').read(), 'public/index.html no static JSON-LD')
print('\nFAILS:', len(fails))
for f in fails: print(' -', f)
