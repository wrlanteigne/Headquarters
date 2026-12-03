# Downloads the Goals photos listed in img/goals/sources.json, shrinks them and saves them
# as img/goals/<id>.webp so HQ serves them itself (fast, cached, never hotlink-blocked).
# Runs on GitHub Actions (see .github/workflows/photos.yml). Writes img/goals/report.json.
import io, json, urllib.error, os, re, sys, time, urllib.parse, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, 'img', 'goals')
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15'
API = 'https://commons.wikimedia.org/w/api.php'
# Wikimedia asks bots to name themselves and go slowly
BOT_UA = 'HQ-photos/1.0 (https://github.com/wrlanteigne/headquarters; personal dashboard photo cache)'


def get(url, accept='*/*'):
    wiki = 'wikimedia.org' in url or 'wikipedia.org' in url
    for attempt in range(4):
        req = urllib.request.Request(url, headers={'User-Agent': BOT_UA if wiki else UA, 'Accept': accept, 'Accept-Language': 'en'})
        try:
            if wiki:
                time.sleep(1.5)
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 3:
                time.sleep(10 * (attempt + 1))
                continue
            raise


def commons_thumb(name, width):
    q = urllib.parse.urlencode({'action': 'query', 'titles': 'File:' + name, 'prop': 'imageinfo',
                                'iiprop': 'url', 'iiurlwidth': width, 'format': 'json'})
    pages = json.loads(get(API + '?' + q))['query']['pages']
    info = next(iter(pages.values())).get('imageinfo')
    if not info:
        raise ValueError('no such file on Commons')
    return info[0].get('thumburl') or info[0]['url']


def commons_search(query, n):
    q = urllib.parse.urlencode({'action': 'query', 'list': 'search', 'srnamespace': 6, 'srlimit': n * 3,
                                'srsearch': query + ' filetype:bitmap', 'format': 'json'})
    hits = json.loads(get(API + '?' + q))['query']['search']
    return [h['title'][5:] for h in hits if re.search(r'\.(jpe?g|png|webp)$', h['title'], re.I)][:n]


def page_images(url, n):
    html = get(url, 'text/html').decode('utf-8', 'ignore')
    found = re.findall(r'<meta[^>]+property=["\']og:image(?::url)?["\'][^>]+content=["\']([^"\']+)', html, re.I)
    found += re.findall(r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image', html, re.I)
    found += re.findall(r'https?://[^"\'\s>]+?\.(?:jpe?g|webp)(?:\?[^"\'\s>]*)?', html, re.I)
    # Engel & Völkers serves listing photos from uploadcare by id, with no file extension
    skip = {'20367ee3-b0ec-4b47-a7a4-a9f6fe0f23e9', '11642d33-556d-40ea-91fd-bb8e9a93f200', '4af56219-669f-4b35-9760-d11efef10cb7', '9b1114be-3ea4-4421-8130-4d6ce3035728'}
    for uid in dict.fromkeys(re.findall(r'uploadcare\.engelvoelkers\.com/([0-9a-f-]{36})/', html)):
        if uid not in skip:
            found.append('https://uploadcare.engelvoelkers.com/%s/-/format/jpeg/-/resize/1000x/' % uid)
    out = []
    for u in found:
        u = u.replace('&amp;', '&')
        # Next.js image proxies: use the original picture inside them
        if '/_next/image' in u and 'url=' in u:
            u = urllib.parse.unquote(urllib.parse.parse_qs(urllib.parse.urlparse(u).query).get('url', [u])[0])
        if any(k in u.lower() for k in ('logo', 'icon', 'avatar', 'sprite', 'favicon', 'shop_profile', 'advisor', 'agent', 'placeholder')):
            continue
        if u not in out:
            out.append(urllib.parse.urljoin(url, u))
    return out[:n]


def save(raw, path, width):
    im = Image.open(io.BytesIO(raw))
    im = im.convert('RGB')
    if im.width < 500:
        raise ValueError('too small (%dpx)' % im.width)
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(path, 'WEBP', quality=72, method=6)
    return os.path.getsize(path)


def main():
    src = json.load(open(os.path.join(DIR, 'sources.json')))
    report = {}
    for item in src:
        # Dump: list the image-like links a page holds, to find where its photos live
        if item.get('dump'):
            for kind, val in item['from']:
                try:
                    html = get(val, 'text/html').decode('utf-8', 'ignore')
                    links = re.findall(r'https?:(?:\\?/){2}[^"\'\s<>()]+', html)
                    links = [l.replace('\\/', '/') for l in links]
                    keep = [l for l in dict.fromkeys(links) if re.search(r'image|img|photo|media|upload|cdn|picture|\.(jpe?g|webp|png)', l, re.I)]
                    report['dump ' + val[:70]] = {'size': len(html), 'links': keep[:60]}
                except Exception as e:
                    report['dump ' + val[:70]] = 'ERROR %s' % e
            continue
        # Candidates: save several photos from each page as <id>-1.webp… so the best one can be picked by eye
        if item.get('all'):
            n = 0
            for kind, val in item['from']:
                try:
                    urls = [commons_thumb(f, item.get('width', 1000)) for f in commons_search(val, max(2, item['all'] // len(item['from'])))] if kind == 'search' else page_images(val, max(4, item['all'] // len(item['from'])))
                except Exception as e:
                    report.setdefault(item['id'] + ':errors', []).append('%s: %s' % (val[:80], e)); continue
                for u in urls:
                    if n >= item['all']:
                        break
                    try:
                        save(get(u, 'image/avif,image/webp,image/*,*/*'), os.path.join(DIR, '%s-%d.webp' % (item['id'], n + 1)), item.get('width', 1000))
                        n += 1
                        report['%s-%d' % (item['id'], n)] = u
                    except Exception as e:
                        report.setdefault(item['id'] + ':errors', []).append('%s: %s' % (u[:120], e))
            continue
        out = os.path.join(DIR, item['id'] + '.webp')
        width = item.get('width', 1000)
        if os.path.exists(out) and not item.get('refresh'):
            report[item['id']] = 'kept'
            continue
        tries = []
        for s in item['from']:
            kind, val = s
            try:
                if kind == 'url':
                    tries.append(val)
                elif kind == 'commons':
                    tries.append(commons_thumb(val, width))
                elif kind == 'search':
                    tries += [commons_thumb(f, width) for f in commons_search(val, 3)]
                elif kind == 'page':
                    tries += page_images(val, 4)
            except Exception as e:  # keep going with the next source
                report.setdefault(item['id'] + ':errors', []).append('%s %s: %s' % (kind, val[:80], e))
        ok = False
        for u in tries:
            try:
                size = save(get(u, 'image/avif,image/webp,image/*,*/*'), out, width)
                report[item['id']] = {'ok': u, 'bytes': size}
                ok = True
                break
            except Exception as e:
                report.setdefault(item['id'] + ':errors', []).append('%s: %s' % (u[:120], e))
            time.sleep(0.5)
        if not ok:
            report[item['id']] = 'FAILED'
    json.dump(report, open(os.path.join(DIR, 'report.json'), 'w'), indent=1)
    print(json.dumps(report, indent=1))


if __name__ == '__main__':
    sys.exit(main())
