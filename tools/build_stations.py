# 从“报站分轨”文件夹生成 stations.json
# 用法：python tools/build_stations.py "<报站分轨文件夹>"
import os, re, sys, json, subprocess

src = sys.argv[1]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
audio = os.path.join(root, 'audio')

idx = open(os.path.join(src, '00_总表.txt'), encoding='utf-8-sig').read()
elev = set()
for line in idx.splitlines():
    m = re.match(r'^(\d\d)[AB]?\s+(\S+)', line)
    if m and '高架' in line:
        elev.add(int(m.group(1)))

def ts(t):
    h, m, s = t.split(':')
    return round(int(h) * 3600 + int(m) * 60 + float(s), 2)

def parse(path):
    t = open(path, encoding='utf-8-sig').read().replace('\r\n', '\n').replace('\r', '\n')
    t = t.split('-----')[0]
    out = []
    for blk in re.split(r'\n(?=\d\d:\d\d:\d\d\.\d+-)', t):
        m = re.match(r'(\d\d:\d\d:\d\d\.\d+)-(\d\d:\d\d:\d\d\.\d+):', blk.strip())
        if not m:
            continue
        e = {'s': ts(m.group(1)), 'e': ts(m.group(2)), 'zh': '', 'yue': '', 'en': '', 'miss': []}
        for line in blk.splitlines():
            mm = re.match(r'^(普|粤|EN)(＊)?：(.*)$', line.strip())
            if not mm:
                continue
            k = {'普': 'zh', '粤': 'yue', 'EN': 'en'}[mm.group(1)]
            e[k] = mm.group(3).strip()
            if mm.group(2):
                e['miss'].append(k)
        out.append(e)
    return out

stations = []
for d in sorted(os.listdir(src)):
    m = re.match(r'^(\d\d)_(.+)$', d)
    if not m or not os.path.isdir(os.path.join(src, d)) or m.group(1) == '38':
        continue
    n = int(m.group(1))
    name = re.sub(r'\(.*\)|（.*）', '', m.group(2))
    name = re.sub(r'站$', '', name)
    files = [f for f in os.listdir(os.path.join(src, d)) if f.endswith('字幕.txt')]
    sub = parse(os.path.join(src, d, [f for f in files if f.startswith('01B')][0] if n == 1 else files[0]))
    zh = ' '.join(e['zh'] for e in sub)
    en = ''
    for e in sub:
        mm = re.search(r'The next station is (.+?)(?:\.\s|, the interchange|\.$)', e['en'])
        if mm:
            en = mm.group(1).strip()
    if n == 1:
        a = parse(os.path.join(src, d, [f for f in files if f.startswith('01A')][0]))
        for e in a:
            mm = re.search(r'The next station is (.+?)\.', e['en'])
            if mm:
                en = mm.group(1)
    side = 'L'
    if '左门' in zh and '右门' in zh:
        side = 'B'
    elif '右门' in zh:
        side = 'R'
    x = []
    for k, v in [('广州7号线', 'GZ7'), ('广佛线', 'GF'), ('2号线', 'L2'), ('高铁', 'HSR'), ('城际', 'IC')]:
        if k in zh and v not in x:
            x.append(v)
    if n == 1:
        x = ['IC']
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', os.path.join(audio, '%02d.m4a' % n)]).decode().strip())
    stations.append({'n': n, 'zh': name, 'en': en, 'side': side, 'x': x, 'elev': n in elev, 'dur': round(dur, 2), 'sub': sub})

json.dump(stations, open(os.path.join(root, 'stations.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
for s in stations:
    print(s['n'], s['zh'], '|', s['en'], s['side'], s['x'], '高架' if s['elev'] else '', len(s['sub']), s['dur'])
