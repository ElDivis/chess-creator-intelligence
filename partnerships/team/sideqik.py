"""Convert a trusted Sideqik posts export to a minimal stream for the batch runner."""
from datetime import date, datetime, timezone
from pathlib import Path
import csv
import json
import re
import sys
import unicodedata


def norm(text):
    return re.sub('[^a-z0-9]', '', unicodedata.normalize('NFKD', str(text)).lower())


FIELDS = {
    'id': ['Creator ID', 'Influencer ID', 'Partner ID', 'Contact ID', 'Sideqik ID'],
    'name': ['Creator', 'Creator Name', 'Influencer Name', 'Partner Name', 'Contact Name'],
    'market': ['Market', 'Mercado'],
    'account': ['Username', 'Handle', 'Account', 'Social Profile'],
    'net': ['Network', 'Platform', 'Plataforma'],
    'format': ['Post Type', 'Type', 'Format', 'Formato'],
    'day': ['Published At', 'Post Date', 'Date', 'Fecha'],
    'url': ['Permalink', 'Post URL', 'URL', 'Link'],
    'title': ['Text', 'Post Text', 'Title', 'Caption', 'Content'],
    'views': ['Views', 'Video Views', 'Vistas'],
    'interactions': ['Engagements', 'Interactions', 'Interacciones'],
    'avg': ['Average Viewers', 'Avg Viewers', 'Average Concurrent Viewers'],
}


def number(x):
    if x in (None, '', '-', 'N/A'):
        return None
    if isinstance(x, bool) or not re.fullmatch(r'\d+(\.\d+)?', str(x).strip()):
        raise ValueError('invalid metric')
    return float(x)


def read_rows(path):
    if path.suffix.lower() == '.csv':
        with path.open(encoding='utf-8-sig', newline='') as f:
            header = f.readline()
            f.seek(0)
            yield from csv.reader(f, dialect=csv.Sniffer().sniff(header, delimiters=',;\t'))
    else:
        import openpyxl
        book = openpyxl.load_workbook(path, read_only=True, data_only=True, keep_links=False)
        try:
            sheet = book['Posts'] if 'Posts' in book.sheetnames else book.active
            yield from sheet.values
        finally:
            book.close()


def convert(path, market, at):
    rows = iter(read_rows(path))
    head = [norm(x) for x in next(rows)]
    cols = {}
    for key, choices in FIELDS.items():
        matches = [head.index(norm(x)) for x in choices if norm(x) in head]
        if matches:
            cols[key] = matches[0]
    missing = set('id name market account net format day url'.split()) - cols.keys()
    if missing or not {'views','avg','interactions'}.intersection(cols):
        raise ValueError('Missing required columns: '+','.join(sorted(missing))+' / metric')
    creators, seen = {}, set()
    for i, row in enumerate(rows, 2):
        if not any(row):
            continue
        def get(k):
            return row[cols[k]] if k in cols and cols[k] < len(row) else None
        try:
            if not all(str(get(k) or '').strip() for k in ('id','name','account','net','market','format','day','url')):
                raise ValueError()
            if str(get('market')).strip().upper() != market:
                raise ValueError()
            stamp = get('day')
            if not isinstance(stamp, datetime):
                stamp = datetime.fromisoformat(str(stamp).replace('Z','+00:00'))
            if stamp.tzinfo:
                stamp = stamp.astimezone(timezone.utc)
            if stamp.date() > date.fromisoformat(at):
                raise ValueError()
            net = norm(get('net'))
            net = {'x':'twitter','instagramreels':'instagram'}.get(net,net)
            uid = 'sq:'+str(get('id')).strip()
            url = str(get('url')).strip()
            item = creators.setdefault(uid, dict(id=uid, name=str(get('name')).strip(),
                                                  source='Sideqik', at=at, posts=[]))
            fmt = str(get('format')).strip()
            timing = {}
            if norm(fmt) in ('livestream','stream','live','directo'):
                fmt = 'live'
                timing['startedAt'] = int(stamp.replace(tzinfo=timezone.utc).timestamp())
            identity = (net, str(get('account')), timing['startedAt']) if timing else url
            if identity in seen:
                raise ValueError()
            seen.add(identity)
            item['posts'].append(dict(net=net, account=str(get('account')), format=fmt,
                day=stamp.date().isoformat(), url=url, title=str(get('title') or '')[:600], **timing,
                **{k:number(get(k)) for k in ('views','avg','interactions')}))
        except (ValueError,TypeError,OverflowError):
            raise ValueError(f'Invalid row, duplicate URL or market mismatch at line {i}') from None
    if not creators:
        raise ValueError('No rows')
    return list(creators.values())


if __name__ == '__main__':
    print(json.dumps(convert(Path(sys.argv[1]), sys.argv[2], sys.argv[3]), allow_nan=False))
