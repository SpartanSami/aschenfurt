# Erzeugt Geräusche, Raumatmosphären und Musikflächen über die ElevenLabs-API (Zugang über den Session-Proxy),
# prüft sie automatisch (Pegel, Stille, störende Dauertöne) und legt sie als MP3 in assets/sfx ab.
# Aufruf: python3 tools/gensfx.py <rohdaten-ordner> [id …]
import json, os, subprocess, sys, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
import numpy as np

RAW = sys.argv[1]
OUT = 'assets/sfx'
ONLY = set(a for a in sys.argv[2:] if not a.startswith('--'))
os.makedirs(RAW, exist_ok=True); os.makedirs(OUT, exist_ok=True)
NM = 'no music, no speech, '
S = []
def add(id, text, dur, n=1, kind='shot', infl=0.5):
    for i in range(n): S.append(dict(id=f'{id}_{i+1}' if n > 1 or kind != 'loop' else id, text=text, dur=dur, kind=kind, infl=infl))

# Zombies
add('z_idle', 'Single undead zombie idly groaning, low wet guttural breath, raspy throat, close dry recording, ' + NM, 3.5, 5)
add('z_search', 'Zombie curious searching moan with raspy sniffing breath, slow, close, ' + NM, 3, 3)
add('z_alert', 'Zombie suddenly noticing prey, sharp guttural snarling gasp, close, ' + NM, 1.8, 3)
add('z_chase', 'Aggressive hungry zombie growling moan while lurching forward, raspy, menacing, close, ' + NM, 2.5, 4)
add('z_attack', 'Zombie lunging bite attack snarl, wet vicious, close, ' + NM, 1.5, 3)
add('z_death', 'Zombie dying, gurgling wet groan fading out as body collapses, ' + NM, 2.5, 3)
add('z_feed', 'Zombie eating flesh, wet chewing and tearing, close, ' + NM, 6, 1, 'loop')
add('z_horde', 'Large crowd of zombies moaning behind a closed door, muffled ominous horde, ' + NM, 14, 1, 'loop')
add('k_roar', 'Huge mutated monster roaring, deep bass guttural bellow in a concrete hall, terrifying, ' + NM, 3.5, 2)
add('k_hurt', 'Huge mutated beast grunting in pain, deep, ' + NM, 2, 2)
add('k_death', 'Huge mutated beast dying, long deep bellow collapsing heavily to the ground, ' + NM, 4.5, 1)
add('k_step', 'One heavy giant footstep thud on concrete with deep impact, ' + NM, 1, 2)
# Waffe
add('gun', 'Single 9mm pistol gunshot fired in an empty hospital corridor, loud crack with short indoor reverb, ' + NM, 1.8, 3)
add('reload', 'Pistol reload foley: magazine ejected, new magazine inserted, slide racked, close, ' + NM, 1.8, 1)
add('dryfire', 'Pistol dry fire click, close foley, ' + NM, 0.6, 1)
add('casing', 'Brass bullet casing falling and bouncing on a tiled floor, close, ' + NM, 1.2, 2)
add('stab', 'Knife stabbing into flesh, wet thud, close foley, ' + NM, 0.8, 2)
add('flesh', 'Bullet impact into flesh, short wet thud, ' + NM, 0.7, 2)
add('ricochet', 'Bullet hitting a concrete wall, chips and short ricochet, ' + NM, 0.9, 2)
# Spieler
add('breath_run', 'Man breathing heavily after sprinting, exhausted, close microphone, steady rhythm, ' + NM, 5, 1, 'loop')
add('pain', 'Man grunting in sudden pain, short, close, ' + NM, 0.9, 3)
add('gasp', 'Man sharp frightened gasp, close, ' + NM, 0.9, 1)
add('heart', 'Slow deep heartbeat, muffled, close, steady, ' + NM, 4, 1, 'loop')
# Schritte (Folgen, werden in Einzelschritte zerlegt)
for sid, d in [('st_tile', 'hard rubber sole shoes on a hospital tile floor'), ('st_concrete', 'boots on a concrete floor'), ('st_metal', 'boots on a hollow metal grating'),
               ('st_water', 'legs wading slowly through shallow water, splashing'), ('st_gravel', 'boots on wet asphalt with small gravel'), ('st_wood', 'boots on old creaking wooden floorboards')]:
    add(sid, f'Eight slow single footsteps, {d}, evenly spaced with silence between, dry close foley, ' + NM, 5.5, 1, 'steps', 0.7)
# Türen, Gegenstände
add('door_open', 'Old wooden hospital door creaking open slowly, close, ' + NM, 1.6, 2)
add('door_close', 'Wooden door closing with a soft latch click, ' + NM, 1.2, 2)
add('door_metal', 'Heavy metal fire door opening with squeaking hinges, ' + NM, 1.8, 1)
add('door_slam', 'Heavy door slammed shut with corridor echo, ' + NM, 1.6, 1)
add('door_bash', 'Something heavy slamming against a wooden door from the other side, wood rattling, ' + NM, 1.2, 3)
add('door_break', 'Wooden door bursting open and splintering, ' + NM, 1.8, 1)
add('locked', 'Locked door handle rattled twice, ' + NM, 1, 1)
add('unlock', 'Key turning in a lock with a click, ' + NM, 1, 1)
add('locker', 'Metal locker door opening quietly with a creak, ' + NM, 1.3, 1)
add('key_beep', 'Short electronic keypad button beep, ' + NM, 0.5, 1)
add('key_ok', 'Electronic access granted, soft two-tone confirmation, ' + NM, 0.8, 1)
add('key_bad', 'Electronic access denied, short low buzzer, ' + NM, 0.8, 1)
add('pickup', 'Picking up a small object from a table, soft cloth and plastic rustle, ' + NM, 0.7, 2)
add('paper', 'Unfolding a sheet of paper, close, ' + NM, 0.9, 1)
add('bandage', 'Wrapping a cloth bandage around an arm, tearing tape, close, ' + NM, 1.8, 1)
add('pills', 'Shaking pills out of a small plastic bottle, ' + NM, 1, 1)
add('glass_break', 'Glass bottle shattering on a tile floor, ' + NM, 1.3, 2)
add('glass_wall', 'Large window pane shattering, many shards falling, ' + NM, 2.4, 1)
# Maschinen, Alarme
add('elevator', 'Old freight elevator motor running and cabin moving, deep mechanical hum, ' + NM, 10, 1, 'loop')
add('ding', 'Old elevator arrival bell, single ding, ' + NM, 1.2, 1)
add('generator', 'Diesel emergency generator running steadily, low rumble, ' + NM, 10, 1, 'loop')
add('steam', 'High pressure steam leaking from a pipe, steady hiss, ' + NM, 6, 1, 'loop')
add('steam_burst', 'Sudden burst of steam from a valve, ' + NM, 1.6, 1)
add('alarm', 'Facility emergency alarm siren, low two tone, distant and muffled, ' + NM, 8, 1, 'loop')
add('caralarm', 'Car alarm ringing in an underground parking garage, ' + NM, 8, 1, 'loop')
# Ferne Ereignisse
add('thunder', 'Distant thunder rolling, ' + NM, 5, 2)
add('scream_far', 'Distant scream of a person echoing through an empty building, ' + NM, 3, 1)
add('bang_far', 'Distant heavy metallic bang echoing through a large building, ' + NM, 2.5, 2)
add('creak', 'Old building metal structure groaning and creaking, distant, ' + NM, 3, 2)
add('siren', 'Distant police siren in a city at night, faint and far away, ' + NM, 12, 1, 'loop')
# Hochhaus Nordring und Tresore
add('heli', 'Military transport helicopter hovering close overhead, heavy rotor blades chopping, turbine whine low in the mix, steady, ' + NM, 8, 1, 'loop')
add('explosion', 'Huge helicopter crash explosion down in a city street, heavy low boom, debris raining, long rumbling tail, ' + NM, 5, 1)
add('cable', 'Thick steel cable jerking under load and a metal platform lurching to a stop, metallic twang and clank, ' + NM, 2.4, 1)
add('knock', 'Knuckles knocking three times on a wooden apartment door in a stairwell, ' + NM, 1.4, 1)
add('safe_open', 'Small steel safe: heavy handle turned, bolts retract, door swings open, close, ' + NM, 1.6, 1)
add('bodyfall', 'Heavy body falling from great height and hitting wet concrete, single dull thud, ' + NM, 1.2, 1)
# Raumatmosphären (Endlosschleifen)
A = [('amb_hospital', 'Inside a large empty old building at night, soft airflow from ventilation ducts, occasional distant metal creak and water drip with echo, broad noisy air'),
     ('amb_lab', 'Underground research laboratory, low electrical room tone, quiet air circulation, far machinery'),
     ('amb_pump', 'Underground flooded pump station, dripping water with echoes, low rumble'),
     ('amb_garage', 'Empty underground parking garage, distant wind, occasional metal creak, large echoing space'),
     ('amb_subway', 'Abandoned subway tunnel, low wind, far metallic groans, water drips, echo'),
     ('amb_mall', 'Abandoned shopping mall at night, echoing air, faint buzzing sign, distant creak'),
     ('amb_city', 'Rainy deserted city street at night, steady rain, wind, very distant sirens'),
     ('amb_house', 'Old apartment building stairwell at night, soft creaking wood, wind at windows, faint muffled neighbour sounds'),
     ('amb_roof', 'High rooftop of a tower block at night, strong cold wind gusts, light rain on metal, far away sirens and rumbling city below'),
     ('amb_deep', 'Dark flooded underground chamber, very deep rumble, slow drips, something large breathing far away')]
for aid, d in A: add(aid, f'{d}, calm steady seamless loop, natural recording, ' + NM + 'no high pitched whine', 20, 1, 'loop', 0.4)
# Musikflächen
M = [('mus_explore', 'Dark ambient underscore, warm deep pads, sparse soft low piano notes, melancholic, slow, quiet'),
     ('mus_tension', 'Suspense underscore, low pulsing cello and soft deep bass drum, restrained, dark'),
     ('mus_chase', 'Horror chase music, fast driving deep taiko drums and distorted bass ostinato, intense'),
     ('mus_boss', 'Dark epic boss fight music, heavy drums, low brass swells, relentless'),
     ('mus_menu', 'Lonely melancholic theme, slow piano and solo cello, dark cinematic, sad')]
for mid, d in M: add(mid, f'{d}, seamless loop, no high pitched screeching strings, no vocals', 20, 1, 'loop', 0.35)
add('sting', 'Short horror stinger, sudden deep low brass and drum hit with reverb tail, no high screech, no vocals', 2.6, 3, 'shot', 0.4)
add('ui_save', 'Soft short confirmation chime, calm, low, ' + NM, 0.8, 1)

def gen(e):
    raw = os.path.join(RAW, e['id'] + '.mp3')
    if os.path.exists(raw): return
    body = {'text': e['text'], 'duration_seconds': e['dur'], 'prompt_influence': e['infl'], 'model_id': 'eleven_text_to_sound_v2'}
    if e['kind'] == 'loop': body['loop'] = True
    for attempt in range(6):
        try:
            req = urllib.request.Request('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'xi-api-key': 'placeholder'})
            with urllib.request.urlopen(req, timeout=180) as r: data = r.read()
            open(raw, 'wb').write(data); print('erzeugt', e['id'], flush=True); return
        except urllib.error.HTTPError as err:
            msg = err.read()[:200]
            if err.code in (429, 500, 502, 503): time.sleep(4 * (attempt + 1)); continue
            print('FEHLER', e['id'], err.code, msg, flush=True); return
        except Exception as ex: time.sleep(3)
    print('AUFGEGEBEN', e['id'], flush=True)

def pcm(path, ch=1):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', str(ch), '-ar', '44100', '-f', 'f32le', '-'], capture_output=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, ch)

def write(path, x, br):
    ch = x.shape[1]
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', '44100', '-ac', str(ch), '-i', '-', '-b:a', br, path], input=x.astype(np.float32).tobytes(), check=True)

def tonal(x):
    # hörbarer schmalbandiger Dauerton über 900 Hz: nur wenn er sich deutlich abhebt UND laut genug ist
    m = x.mean(axis=1); n = 8192
    if len(m) < n * 2: return (0.0, 0.0)
    fr = np.lib.stride_tricks.sliding_window_view(m, n)[::n // 2]
    sp = (np.abs(np.fft.rfft(fr * np.hanning(n), axis=1)) ** 2).mean(axis=0); f = np.fft.rfftfreq(n, 1 / 44100); tot = sp.sum() + 1e-12
    env = np.convolve(sp, np.ones(101) / 101, 'same') + 1e-15; lo, hi = np.searchsorted(f, 900), np.searchsorted(f, 9000)
    lvl = 10 * np.log10((sp[lo:hi] * 3) / tot + 1e-12); prom = 10 * np.log10(sp[lo:hi] / env[lo:hi])
    score = np.where(lvl > -40, prom, 0); k = int(np.argmax(score)); return (float(score[k]), float(f[lo + k]))

def af(x, chain):
    ch = x.shape[1]
    r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', '44100', '-ac', str(ch), '-i', '-', '-af', chain, '-ar', '44100', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, ch).copy()

def lufs(x):
    ch = x.shape[1]
    r = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', '44100', '-ac', str(ch), '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True)
    v = [l for l in r.stderr.decode().splitlines() if l.strip().startswith('I:')]
    try: return float(v[-1].split('I:')[1].split('LUFS')[0])
    except Exception: return -30.0

def notch(x, hz):
    # schmale Kerbe bei hz (und eine weiche obere Grenze), damit kein Pfeifton stehen bleibt
    ch = x.shape[1]
    r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', '44100', '-ac', str(ch), '-i', '-', '-af', f'bandreject=f={hz:.0f}:t=q:w=3', '-f', 'f32le', '-'], input=x.astype(np.float32).tobytes(), capture_output=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, ch).copy()

def proc(e):
    raw = os.path.join(RAW, e['id'] + '.mp3')
    if not os.path.exists(raw): return None
    kind = e['kind']; ch = 2 if kind == 'loop' and e['id'].startswith(('amb_', 'mus_')) else 1
    x = pcm(raw, ch).copy()
    if not len(x): return ('leer', e['id'])
    if kind == 'steps':
        m = np.abs(x[:, 0]); w = 441; envl = np.convolve(m, np.ones(w) / w, 'same')
        thr = envl.max() * 0.25; hits = []; i = 0
        while i < len(envl):
            if envl[i] > thr:
                j = max(0, i - 600); hits.append(j); i += int(0.32 * 44100)
            else: i += 100
        segs = []
        for h in hits:
            s = x[h:h + int(0.36 * 44100)].copy()
            if len(s) < 0.15 * 44100: continue
            n = len(s); f = int(0.12 * 44100); s[-f:, 0] *= np.linspace(1, 0, f); p = np.abs(s).max()
            if p > 0.02: segs.append(s / p * 0.7)
        for k, s in enumerate(segs[:6]): write(os.path.join(OUT, f"{e['id'][:-2]}_{k+1}.mp3"), s, '64k')
        return (f'{len(segs)} Schritte', e['id'])
    if kind == 'shot':
        m = np.abs(x).max(axis=1); idx = np.where(m > max(0.0012, 0.006 * m.max()))[0]
        if len(idx): x = x[max(0, idx[0] - 200):min(len(x), idx[-1] + 2200)]
        f = min(len(x) // 3, int(0.12 * 44100)); x[-f:] *= np.linspace(1, 0, f)[:, None]
        x = x / max(1e-4, np.abs(x).max()) * 0.8
        write(os.path.join(OUT, e['id'] + '.mp3'), x, '64k')
        return (f'{len(x)/44100:.2f}s', e['id'])
    # Schleifen: Pegel angleichen, Übergang glätten (Ende in Anfang überblenden)
    n = int(0.6 * 44100)
    if len(x) > 4 * n:
        t = np.linspace(0, 1, n)[:, None]; x[:n] = x[:n] * np.sqrt(t) + x[-n:] * np.sqrt(1 - t); x = x[:-n]
    cut = 0
    if e['id'] not in ('alarm', 'caralarm', 'siren'):
        while cut < 12:
            db, hz = tonal(x)
            if db < 10: break
            x = notch(x, hz); cut += 1
    # Lautheit nach Gehör (LUFS) angleichen; Raum- und Musikflächen bekommen weniger Tiefbass, damit sie auf
    # Handy-Lautsprechern hörbar bleiben und mit Kopfhörern nicht dröhnen
    n0 = len(x)
    x = af(x, ('highpass=f=45,bass=g=-7:f=160:w=0.8' if e['id'].startswith('amb_') else 'highpass=f=40,bass=g=-5:f=140:w=0.8') if ch == 2 else 'highpass=f=35')
    g = (-25 if e['id'].startswith('amb_') else -22) - lufs(x)
    x = af(x, f'volume={min(40, g):.2f}dB,alimiter=limit=0.7:level=disabled')
    x = x[:n0]
    if len(x) < n0: x = np.vstack([x, np.zeros((n0 - len(x), ch), np.float32)])
    write(os.path.join(OUT, e['id'] + '.mp3'), x, '80k' if ch == 2 else '64k')
    db, hz = tonal(x); note = (f' {cut} Kerben' if cut else '') + (f' ACHTUNG Dauerton {hz:.0f} Hz +{db:.0f} dB' if db > 12 else '')
    return (f'{len(x)/44100:.1f}s{note}', e['id'])

todo = [e for e in S if not ONLY or e['id'] in ONLY or any(e['id'].startswith(o) for o in ONLY)]
print('Umfang', sum(e['dur'] for e in todo), 'Sekunden,', len(todo), 'Klänge', flush=True)
if '--proc' not in sys.argv:
    with ThreadPoolExecutor(3) as ex: list(ex.map(gen, todo))
with ThreadPoolExecutor(4) as ex: rep = list(ex.map(proc, todo))
bad = [r for r in rep if r and 'ACHTUNG' in r[0]]
miss = [e['id'] for e, r in zip(todo, rep) if r is None]
print('fertig', len([r for r in rep if r]), '| fehlt', miss, '| auffällig', bad)
