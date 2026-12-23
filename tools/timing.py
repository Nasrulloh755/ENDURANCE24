import csv
from collections import defaultdict
import pymupdf

def milliseconds(value):
    whole, fraction = value.split(".")
    seconds = 0
    for part in whole.split(":"):
        seconds = seconds * 60 + int(part)
    assert len(fraction) == 3
    return seconds * 1000 + int(fraction)

def classification(page):
    # Doc 230, pages 1 (overall) and 3 (class). Anchor each row by car No.
    words = page.get_text("words")
    result = {}
    for x, y, _, _, number, *_ in words:
        if not (72 < x < 86 and number.isdigit()):
            continue
        row = [(a, w) for a, b, _, _, w, *_ in words if abs(b-y) < 1.3]
        def column(left, right):
            return ' '.join(w for a, w in sorted(row) if left < a < right)
        assert number not in result
        result[number] = (column(59,71), int(column(498,509)), int(column(389,407)), column(522,534))
    assert len(result) == 62
    return result

def pit_stops(doc):
    # Stop numbers continue across the left and right columns, then pages.
    stops = defaultdict(list)
    for page in doc:
        for block in page.get_text("dict")["blocks"]:
            for line in block.get("lines", []):
                for span in line["spans"]:
                    text = span["text"].strip()
                    x, y = span["bbox"][:2]
                    if not text.isdigit():
                        continue
                    if span["size"] == 18:
                        number = text
                    elif span["size"] == 6 and (56 < x < 63 or 317 < x < 324) and y > 200:
                        stops[number].append(int(text))
    return stops

def enrich(cars, root):
    final = pymupdf.open(root/'doc230.pdf')
    overall, category = classification(final[0]), classification(final[2])
    stops = pit_stops(pymupdf.open(root/'stops.pdf'))
    laps = defaultdict(list)
    with (root/'analysis.CSV').open(encoding='utf-8-sig') as f:
        for row in csv.DictReader(f, delimiter=';', skipinitialspace=True):
            laps[row['NUMBER']].append(row)
    assert set(stops) == set(laps) == set(overall) == set(category) == {c['number'] for c in cars}
    series = {}
    for c in cars:
        n = c['number']
        pos, pits, count, best = overall[n]
        assert pos == str(c['overall'] or '') and count == c['laps'] and best == c['best'], (n,overall[n])
        assert category[n] == (str(c['classPosition'] or ''), pits, count, best), (n,category[n])
        # Seven retirements have a final pit entry with no completed exit.
        incomplete = len(stops[n]) != pits
        if incomplete:
            assert c['status'] == 'Retired' and laps[n][-1]['CROSSING_FINISH_LINE_IN_PIT'] == 'B'
        assert stops[n] == list(range(1, pits + 1 - int(incomplete))), (n, pits, stops[n])
        assert sum(r['CROSSING_FINISH_LINE_IN_PIT']=='B' for r in laps[n]) == pits, n
        assert len(stops[n]) - sum(bool(r['PIT_TIME']) for r in laps[n]) == (n == '27'), n
        c['openPit'] = incomplete
        c['pits'] = pits
        times = []
        elapsed = 0
        for i, r in enumerate(laps[n], start=1):
            assert i == int(r['LAP_NUMBER']) and r['CLASS'] == c['class'].upper(), (n,i)
            time = milliseconds(r['LAP_TIME'])
            elapsed += time
            assert elapsed == milliseconds(r['ELAPSED']), (n,i,elapsed,r['ELAPSED'])
            assert (r['LAP_IMPROVEMENT'] in ('2','3')) == (i == c['bestLap']), (n,i)
            times.append(time)
        assert len(times) == count and times[c['bestLap']-1] == milliseconds(best)
        series[n] = times
    assert sum(map(len,series.values())) == 20163
    print('Doc 230 and lap timing verified:', len(series), 'cars,', sum(c['pits'] for c in cars),'stops')
    return series
