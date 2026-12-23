"""Rebuild the dashboard from the supplied transcription and official results."""
import csv
import json
from pathlib import Path
from urllib.request import Request, urlopen
from timing import enrich
from bs4 import BeautifulSoup

Path("work/hour24").mkdir(exist_ok=True, parents=True)
sources = json.loads(Path("data/sources.json").read_text(encoding="utf8"))["sources"]
for name, url in sources.items():
    dest = Path("work/hour24") / name
    if not dest.exists():
        with urlopen(Request(url, headers={"User-Agent":"Endurance24/1.0 educational project"}), timeout=45) as response:
            dest.write_bytes(response.read())

def save(file, data):
    Path(file).write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n',encoding='utf8')

def rows(filename):
    return BeautifulSoup(Path(filename).read_bytes(),'html.parser').select('table')

def cells(tr):
    return [td.get_text(' ',strip=True) for td in tr.select('td')]

raw = json.loads(Path('data/transcription.json').read_text('utf8'))
classes = {'Hypercar':18, 'LMP2':19, 'LMGT3':25}
wec = []
for category, table in zip(classes, rows('work/hour24/wec')):
    for tr in table.select('tr')[1:]:
        pos, _, num, team, _, laps, gap, interval, best, lap = cells(tr)
        wec.append(dict(rank=int(pos), number=num[1:], team=team, laps=int(laps),
                        gap=gap, interval=interval, best=best, bestLap=int(lap), **{'class':category}))
assert raw == wec, [(a,b) for a,b in zip(raw,wec) if a!=b]
fia = {}
for tr in rows('work/hour24/fia')[0].select('tr')[1:]:
    c=cells(tr)
    if len(c)==15:
        fia[c[2].split()[0]]=c
with open('work/hour24/race.CSV',encoding='utf-8-sig') as f:
    timing={r['NUMBER']:r for r in csv.DictReader(f,delimiter=';')}
assert len(wec)==len(timing)==len(set(x['number'] for x in wec))==62
assert all(sum(x['class']==k for x in wec)==v for k,v in classes.items())
out=[]
for x in wec:
    n=x['number']
    t=timing[n]
    assert t['CLASS']==x['class'].upper() and t['TEAM'].upper()==x['team'], n
    assert int(t['LAPS'])==x['laps'] and int(t['FL_LAPNUM'])==x['bestLap'] and t['FL_TIME'].replace("'",':')==x['best'], n
    official=fia.get(n)
    retired=t['STATUS']=='Retired'
    if official:
        assert official[0]==t['STATUS'] and official[7]==t['LAPS'] and official[12]==t['FL_LAPNUM'] and official[13]==x['best'],n
        assert retired or int(official[1])==int(t['POSITION'])
    m,s=x['best'].split(':')
    drivers=[t[f'DRIVER_{j}'] for j in range(1,4)]
    assert all(drivers)
    out.append({**x, 'team':t['TEAM'], 'model':t['VEHICLE'].replace('07 - Gibson','07-Gibson'),
                'drivers':drivers, 'seconds':round(60*int(m)+float(s),3),
                'status':t['STATUS'], 'overallOrder':int(t['POSITION']),
                'overall':None if retired else int(t['POSITION']),
                'classPosition':None if retired else x['rank'], 'fiaTable':bool(official)})
series = enrich(out, Path('work/hour24'))
save('public/results.json',out)
Path('public/laps.json').write_text(json.dumps(series,separators=(',',':'))+'\n', encoding='utf8')
print('All WEC fields matched for',len(out),'entries. Al Kamel matches:',len(timing),'FIA matches:',sum(x['fiaTable'] for x in out))
