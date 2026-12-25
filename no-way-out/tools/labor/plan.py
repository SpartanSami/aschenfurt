# plan.py <ausgabe> <kapitel> – liest Zeilen "x z yaw [pitch] [f] [js…]" von stdin und schreibt den Ansichtenplan für shot.mjs
import sys, json
out, ch = sys.argv[1:3]; v = []
for l in sys.stdin.read().strip().splitlines():
    l = l.strip()
    if not l or l[0] == '#': continue
    head, _, js = l.partition('|'); p = head.split(); d = dict(x=float(p[0]), z=float(p[1]), yaw=float(p[2]))
    if len(p) > 3 and p[3] != 'f': d['pitch'] = float(p[3])
    d['flash'] = 'f' in p[3:]
    if js.strip(): d['js'] = js.strip(); d['n'] = 3
    v.append(d)
json.dump({ch: v}, open(out, 'w'))
