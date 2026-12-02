# Генерирует короткие тихие звуки интерфейса (моно, 22 050 Гц, 16 бит) — без сторонних ассетов и лицензий.
# Запуск: python3 scripts/make-sounds.py
import numpy as np, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sounds')
os.makedirs(OUT, exist_ok=True)

def env(n, attack=0.005, release=0.12):
    t = np.arange(n) / SR
    a = np.clip(t / attack, 0, 1)
    r = np.exp(-t / release)
    return a * r

def tone(freq, dur, vol=0.25, harm=(1.0, 0.3, 0.1), release=0.12):
    n = int(SR * dur); t = np.arange(n) / SR
    s = sum(h * np.sin(2 * np.pi * freq * (i + 1) * t) for i, h in enumerate(harm))
    return vol * s / sum(harm) * env(n, release=release)

def save(name, x):
    x = np.clip(x, -1, 1)
    pcm = (x * 32767 * 0.8).astype('<i2')
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())

def seq(*parts, gap=0.0):
    out = []
    for p in parts:
        out.append(p); out.append(np.zeros(int(SR * gap)))
    return np.concatenate(out)

def mix(parts):
    """parts: список (смещение в отсчётах, сигнал)."""
    n = max(off + len(p) for off, p in parts); out = np.zeros(n)
    for off, p in parts:
        out[off:off + len(p)] += p
    return out

# Мягкий «тык» (кнопка): короткий пузырёк.
n = int(SR * 0.09); t = np.arange(n) / SR
save('tap.wav', 0.22 * np.sin(2 * np.pi * (700 + 900 * t / 0.09) * t) * env(n, release=0.03))
# Затвор камеры: шум + щелчок.
n = int(SR * 0.12); noise = np.random.default_rng(1).normal(0, 1, n)
save('shutter.wav', 0.18 * noise * env(n, attack=0.001, release=0.02) + tone(1800, 0.12, 0.08, release=0.02))
# Перезвон открытия карточки (до-ми-соль).
save('chime.wav', seq(tone(523, 0.16, 0.2), tone(659, 0.16, 0.2), tone(784, 0.4, 0.22, release=0.25), gap=0.0))
# Успех «новый вид»: восходящее арпеджио до верхнего до.
save('success.wav', seq(tone(523, 0.1), tone(659, 0.1), tone(784, 0.1), tone(1047, 0.5, 0.24, release=0.3)))
# Искорки (легендарная карточка): высокие колокольчики вразнобой.
parts = []
rng = np.random.default_rng(7)
for i, f in enumerate([1568, 2093, 1760, 2349, 2637, 2093]):
    parts.append((int(SR * 0.07 * i), tone(f, 0.35, 0.12, harm=(1.0, 0.2), release=0.15)))
save('sparkle.wav', mix(parts))
print('ok')
