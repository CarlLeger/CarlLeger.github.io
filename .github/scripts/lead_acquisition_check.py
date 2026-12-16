"""Static services/contact release checks. Standard library; never submits a form."""
import argparse
from collections import Counter, deque
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit, parse_qs, unquote
import xml.etree.ElementTree as ET

ORIGIN = 'https://carlleger.github.io'
SERVICES = ('seo-consultation', 'express-seo-diagnostic', 'technical-seo-audit', 'core-web-vitals',
            'seo-architecture', 'wordpress-optimization', 'woocommerce-optimization', 'analytics-configuration',
            'website-development', 'affiliate-architecture', 'custom-consulting', 'digital-growth')

class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.tags, self.links, self.ids, self.stack = [], [], [], []
        self.current = None
        self.feed(text)
    def handle_starttag(self, tag, pairs):
        attrs = dict(pairs); self.tags.append((tag, attrs))
        if attrs.get('id'): self.ids.append(attrs['id'])
        if tag in ('header','main','footer'): self.stack.append(tag)
        if tag == 'a' and attrs.get('href'):
            self.current = {'href':attrs['href'], 'anchor':'', 'placement':self.stack[-1] if self.stack else 'other', **attrs}
    def handle_data(self, text):
        if self.current is not None: self.current['anchor'] += text
    def handle_endtag(self, tag):
        if tag == 'a' and self.current is not None:
            self.current['anchor'] = ' '.join(self.current['anchor'].split()); self.links.append(self.current); self.current = None
        if tag in ('header','main','footer') and tag in self.stack: self.stack.remove(tag)

def url_path(route): return route.lstrip('/')+'index.html'
def inspect(root):
    root=Path(root); manifest=json.loads((root/'assets/data/language-map.json').read_text(encoding='utf-8'))
    routes={p[k] for p in manifest['pages'] for k in ('en','fr')}
    pages={r:Page((root/url_path(r)).read_text(encoding='utf-8')) for r in routes}
    errors=[]; links=[]; providers=[]; edges=set(); contextual=set(); destinations=Counter(); anchors={}
    for route,page in pages.items():
        canon=[a['href'] for t,a in page.tags if t=='link' and a.get('rel')=='canonical']
        if canon != [ORIGIN+route]:errors.append(['canonical',route,canon])
        duplicates=[x for x,n in Counter(page.ids).items() if n>1]
        if duplicates:errors.append(['duplicate_id',route,duplicates])
        source=(root/url_path(route)).read_text(encoding='utf-8')
        for match in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', source, re.S):
            try: json.loads(match[1])
            except ValueError:errors.append(['json_ld',route])
        if len(re.findall(r'<h1\b',source))!=1:errors.append(['h1',route])
        for tag,a in page.tags:
            if 'data-provider' in a: providers.append({'route':route,'tag':tag,**a})
            if tag in ('script','img','link'):
                val=a.get('src') if tag in ('script','img') else a.get('href') if a.get('rel') in ('stylesheet','icon','manifest','apple-touch-icon') else None
                if val and val.startswith('/') and not (root/urlsplit(val).path.lstrip('/')).is_file():errors.append(['missing_asset',route,val])
        for link in page.links:
            url=urlsplit(urljoin(ORIGIN+route,link['href']))
            if url.netloc!='carlleger.github.io':continue
            dest=url.path
            if dest in routes:
                edges.add((route,dest)); destinations[dest]+=1
                if link['placement']=='main': contextual.add((route,dest)); anchors.setdefault(dest,set()).add(link['anchor'])
                if url.fragment and unquote(url.fragment) not in pages[dest].ids:errors.append(['broken_fragment',route,link['href']])
            elif not (root/dest.lstrip('/')).is_file():errors.append(['broken_link',route,link['href']])
            if 'service' in parse_qs(url.query):
                if dest not in ('/contact/','/fr/contact/') or parse_qs(url.query)['service'][0] not in SERVICES:errors.append(['service_parameter',route,link['href']])
            links.append({'source':route,'destination':dest,'placement':link['placement'],'anchor':link['anchor']})
    for pair in manifest['pages']:
        for lang in ('en','fr'):
            route=pair[lang];page=pages[route]
            alternates={a.get('hreflang'):a.get('href') for t,a in page.tags if t=='link' and a.get('hreflang')}
            for key,dest in [('en-CA',pair['en']),('fr-CA',pair['fr']),('x-default',pair['en'])]:
                if alternates.get(key)!=ORIGIN+dest:errors.append(['hreflang',route,key])
            for en,fr in pair['anchors'].items():
                if (en if lang=='en' else fr) not in page.ids: errors.append(['mapped_fragment_missing',route,en,fr])
    sitemap={urlsplit(e.text).path for e in ET.parse(root/'sitemap.xml').iter() if e.tag.endswith('loc')}
    if sitemap!=routes:errors.append(['sitemap_inventory',sorted(sitemap^routes)])
    incoming=Counter(dst for src,dst in edges if src!=dst)
    depth={'/':0};q=deque(['/'])
    while q:
        src=q.popleft()
        for a,b in edges:
            if a==src and b not in depth:depth[b]=depth[src]+1;q.append(b)
    commercial={r:{'incoming_pages':incoming[r],'contextual_incoming_pages':len({s for s,d in contextual if d==r}),
                   'link_occurrences':destinations[r],'depth':depth.get(r),'anchors':sorted(anchors.get(r,[]))}
                for r in sorted(routes) if '/services/' in r or '/contact/' in r}
    # Illustrative graph model only, never Google's actual PageRank.
    rank={r:1/len(routes) for r in routes}; outgoing={r:{d for s,d in edges if s==r} for r in routes}
    for _ in range(80):
        dangling=sum(rank[r] for r in routes if not outgoing[r])/len(routes)
        rank={r:.15/len(routes)+.85*(dangling+sum(rank[s]/len(outgoing[s]) for s in routes if r in outgoing[s])) for r in routes}
    for r in commercial:commercial[r]['simulated_pagerank']=rank[r]
    for route in ['/contact/','/fr/contact/']:
        page=pages[route];forms=[a for t,a in page.tags if t=='form']
        if len(forms)!=1 or forms[0].get('action') or forms[0].get('data-submission-state')!='disabled':errors.append(['disabled_form_configuration',route])
        if not any(t=='fieldset' and a.get('class')=='inquiry-fields' and 'disabled' in a for t,a in page.tags):errors.append(['disabled_fields',route])
        if not any(t=='button' and a.get('type')=='submit' and 'disabled' in a for t,a in page.tags):errors.append(['disabled_submit',route])
        fields={a.get('name'):a for t,a in page.tags if t in ('input','textarea','select') and a.get('name')}
        for field in ('name','email','inquiry_category','message'):
            if field not in fields or 'required' not in fields[field]: errors.append(['required_field',route,field])
        for field in ('company','website','service'):
            if field not in fields or 'required' in fields[field]:errors.append(['optional_field',route,field])
        if any(x in fields for x in ('phone','budget')):errors.append(['unnecessary_field',route])
        if fields.get('language',{}).get('value')!=('fr-CA' if route.startswith('/fr/') else 'en-CA'):errors.append(['form_language',route])
    # Current release intentionally has no active backend or provider submission URL.
    config=(root/'assets/js/inquiry-config.js').read_text(encoding='utf-8') if (root/'assets/js/inquiry-config.js').exists() else ''
    for expected in ('enabled: false', 'endpoint: null', 'allowedOrigin: null', "verificationStatus: 'unverified'"):
        if expected not in config:errors.append(['inactive_transport_config',expected])
    runtime=['contact/index.html','fr/contact/index.html','assets/js/contact.js','assets/js/inquiry-config.js','assets/js/inquiry-transport.js']
    for name in runtime:
        text=(root/name).read_text(encoding='utf-8') if (root/name).exists() else ''
        if 'formspree.io' in text.lower():errors.append(['retired_provider_runtime',name])
    return {'canonical_urls':len(routes),'pairs':len(manifest['pages']),'edges':sorted(edges),'edge_count':len(edges),
            'contextual_edges':sorted(contextual),'contextual_edge_count':len(contextual),'links':links,'providers':providers,
            'orphans':sorted(r for r in routes if r!='/' and incoming[r]==0),'unreachable':sorted(routes-depth.keys()),
            'depth':depth,'commercial':commercial,'errors':errors}

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--root',default='.');parser.add_argument('--out');args=parser.parse_args()
    result=inspect(args.root)
    if args.out:Path(args.out).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({k:result[k] for k in ('canonical_urls','pairs','edge_count','contextual_edge_count','orphans','unreachable','errors')},ensure_ascii=False))
    raise SystemExit(bool(result['errors'] or result['orphans'] or result['unreachable']))
