# Erzeugt Sprachaufnahmen über die ElevenLabs-API (Zugang über den Session-Proxy) und bearbeitet sie mit ffmpeg.
#   node tools/voicelines.mjs && python3 tools/genvoice.py <Ordner für Rohdaten> [id …]
# Ohne IDs werden nur fehlende Zeilen erzeugt, bis das Guthaben (Reserve 20) aufgebraucht ist.
import json, os, re, subprocess, sys, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
RAW, OUT, only = sys.argv[1], 'assets/audio', set(sys.argv[2:])
KEY = {'xi-api-key': 'placeholder'}
lines = json.load(open('tools/out/voicelines.json'))
# Vorgefertigte ElevenLabs-Stimmen (im Gratis-Tarif per API nutzbar)
VOICE = {'fragment': 'cjVigY5qzO86Huf0OWal', 'unknown': 'cjVigY5qzO86Huf0OWal', 'pa': 'EXAVITQu4vr4xnSDxMaL', 'military': 'onwK4e9ZLuTAKqWW03F9', 'news': 'Xb7hH8MSUJpSbSDYk0k2',
         'mine': 'pFZP5JQG7iQjIQuC4Bku', 'ilyas': 'nPczCjzI2devNBz1zQrb', 'kowalski': 'pqHfZKP75CvOlQylNhV4'}
SET = {
  'fragment': {'stability': 0.42, 'similarity_boost': 0.8, 'style': 0.35, 'use_speaker_boost': True},
  'unknown': {'stability': 0.55, 'similarity_boost': 0.8, 'style': 0.15, 'use_speaker_boost': True},
  'pa': {'stability': 0.85, 'similarity_boost': 0.7, 'style': 0.0, 'use_speaker_boost': False},
  'military': {'stability': 0.7, 'similarity_boost': 0.75, 'style': 0.2, 'use_speaker_boost': True},
  'news': {'stability': 0.75, 'similarity_boost': 0.75, 'style': 0.1, 'use_speaker_boost': True},
  'mine': {'stability': 0.36, 'similarity_boost': 0.8, 'style': 0.2, 'use_speaker_boost': True},
  'ilyas': {'stability': 0.4, 'similarity_boost': 0.8, 'style': 0.15, 'use_speaker_boost': True},
  'kowalski': {'stability': 0.42, 'similarity_boost': 0.8, 'style': 0.2, 'use_speaker_boost': True},
}
NAH = 'highpass=f=85,lowpass=f=12000,acompressor=threshold=-20dB:ratio=2.6:attack=6:release=120,loudnorm=I=-18:TP=-2:LRA=9'
FX = {
  # verzerrte Stimme am Telefon: tiefer, Bandpass, Bitcrusher
  'unknown': 'asetrate=44100*0.84,aresample=44100,atempo=1.19,acrusher=bits=7:mode=log:aa=1:mix=0.3,highpass=f=280,lowpass=f=3300,volume=1.8',
  'fragment': 'highpass=f=110,lowpass=f=7500,acompressor=threshold=-18dB:ratio=3,volume=1.2',
  'pa': 'highpass=f=220,lowpass=f=5200,aecho=0.8:0.6:70|140:0.25|0.15,volume=1.3',
  'news': 'highpass=f=180,lowpass=f=6500,acompressor=threshold=-20dB:ratio=3,volume=1.3',   # Fernsehlautsprecher hinter Glas
  'military': 'highpass=f=480,lowpass=f=3600,acrusher=bits=10:mode=log:aa=1:mix=0.2,aecho=0.8:0.7:280|520:0.35|0.2,volume=1.6',
  'mine': NAH, 'ilyas': NAH,
  'kowalski': 'highpass=f=130,lowpass=f=3400,acompressor=threshold=-20dB:ratio=3,loudnorm=I=-18:TP=-2',   # spricht durch die geschlossene Tür
}
FLASH = {'mine', 'ilyas', 'kowalski'}   # halber Preis je Zeichen
SPAET = ['k3b_h', 'i3b_i', 'm2c_q', 'i3b_h', 'm3b_f', 'm3b_j', 'm2_p']   # zuletzt, falls das Guthaben knapp wird
ZAHL = {'017': 'null eins sieben', 'S-17': 'S siebzehn', '03:17': 'drei Uhr siebzehn', '05:20': 'fünf Uhr zwanzig', ' 17': ' siebzehn', 'NEXARAs': 'Nexaras', 'NEXARA': 'Nexara', 'ARGUS': 'Argus', 'EVE-': 'Eve-',
        'ER HAT SIE GEBISSEN': 'Er hat sie gebissen', 'İlyas': 'Ilyas', '„': '', '“': '', '(flüsternd) ': ''}

def flash(l): return l['s'] in FLASH or l['id'].startswith('heli_') or l['id'].startswith('pa_c')
def text(l):
  t = l['t']
  for a, b in ZAHL.items(): t = t.replace(a, b)
  return re.sub(r'^… ', '', t) if flash(l) else t.replace('…', '...')

def credits():
  with urllib.request.urlopen(urllib.request.Request('https://api.elevenlabs.io/v1/user/subscription', headers=KEY), timeout=60) as r: d = json.load(r)
  return d['character_limit'] - d['character_count']

def holen(l):
  raw = os.path.join(RAW, l['id'] + '.mp3')
  if os.path.exists(raw): return None
  body = {'text': text(l), 'model_id': 'eleven_flash_v2_5' if flash(l) else 'eleven_multilingual_v2', 'voice_settings': SET[l['s']]}
  if flash(l): body['language_code'] = 'de'
  req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE[l['s']]}?output_format=mp3_44100_64", data=json.dumps(body).encode(), headers={**KEY, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
  try:
    with urllib.request.urlopen(req, timeout=120) as r: data = r.read()
  except urllib.error.HTTPError as e: return f"{l['id']}: {e.code} {e.read()[:200]!r}"
  open(raw, 'wb').write(data); return None

def mischen(l):
  raw = os.path.join(RAW, l['id'] + '.mp3')
  if not os.path.exists(raw): return
  fx = FX[l['s']]
  if l['id'] in ('c5_final_c', 'c5_final_d', 'c5_final_e'): fx = 'highpass=f=160,lowpass=f=6500,volume=1.2'
  if l['id'] == 'c2_pa_contact': fx = FX['unknown'] + ',aecho=0.8:0.6:90|180:0.3|0.2'
  if l['id'].startswith('heli_'): fx = 'highpass=f=420,lowpass=f=3300,acrusher=bits=9:mode=log:aa=1:mix=0.25,acompressor=threshold=-20dB:ratio=4,loudnorm=I=-17:TP=-2'   # Funkgerät
  if '(flüsternd)' in l['t']: fx = 'highpass=f=260,treble=g=5:f=4200,' + NAH + ',volume=0.62'
  enc = ['-ar', '32000', '-b:a', '40k'] if flash(l) else ['-b:a', '56k']
  # Stille am Anfang und Ende abschneiden, damit Untertitel und Mund passen
  cut = 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.12,areverse,' if flash(l) else ''
  subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af', cut + fx, '-ac', '1', *enc, os.path.join(OUT, l['id'] + '.mp3')], check=True)

os.makedirs(OUT, exist_ok=True); os.makedirs(RAW, exist_ok=True)
todo = [l for l in lines if (l['id'] in only if only else not os.path.exists(os.path.join(OUT, l['id'] + '.mp3')))]
rang = {i: n for n, i in enumerate(SPAET)}
todo.sort(key=lambda l: rang.get(l['id'], -1))
rest, los = credits() - 20, []
print('Guthaben', rest + 20)
for l in todo:
  k = 0 if os.path.exists(os.path.join(RAW, l['id'] + '.mp3')) else -(-len(text(l)) // (2 if flash(l) else 1))
  if k <= rest: rest -= k; los.append(l)
  else: print('kein Guthaben mehr für', l['id'], k)
with ThreadPoolExecutor(3) as ex:
  for e in ex.map(holen, los):
    if e: print('FEHLER', e)
with ThreadPoolExecutor(3) as ex: list(ex.map(mischen, los))
print('fertig', len(los), 'Zeilen · Guthaben jetzt', credits())
