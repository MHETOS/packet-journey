# 📦 Packet Journey

**Watch a packet get wrapped — and unwrapped — through all seven OSI layers, right in your browser.**

Packet Journey is an interactive OSI encapsulation/decapsulation visualizer built with
pure HTML, CSS and JavaScript. No build step, no framework, no CDN: clone it, open
`index.html`, and it runs — online or offline.

## Why

The OSI model is usually taught as a static table to memorise. But encapsulation is a
*process*: each layer wraps the data it receives in its own header, and the receiving
host strips those headers off in reverse. Seeing the packet travel, grow, and shrink —
with your own payload inside — makes PDUs, headers and layer roles click much faster
than a slide deck. I built this as a Computer Science & Networks student to revise the
model by playing with it, and to have something I can show in class.

## Features

- **Animated journey** — press Play and the packet travels Layer 7 → 1
  (encapsulation) or Layer 1 → 7 (decapsulation), highlighting each layer as it acts.
- **Your own payload** — type any message (try `GET /index.html`, or Arabic text) and
  watch the headers stack around it: `Ethernet | IPv4 | TCP | Session | TLS | HTTP | payload`.
- **Live "on the wire" view** — the wrapper stack and approximate size update at every
  step, using the classic teaching header sizes (TCP 20 B, IPv4 20 B, Ethernet 14 B + 4 B FCS).
- **Step, pause, speed control** — walk one layer at a time for explanations, or play
  it fast for a recap.
- **Layer inspector** — click any layer for its role, PDU name, typical protocols,
  header fields and the device that works at that layer (switch, router, …).
- **Quiz mode** — 10 questions on PDUs, devices, ports and encapsulation order, with
  an explanation after every answer and a running score.
- **Accessible & responsive** — keyboard-focusable layers, `aria-live` status updates,
  `prefers-reduced-motion` support, and a layout that works on a phone.

## Quickstart

No install, no server required:

```bash
git clone https://github.com/MHETOS/packet-journey.git
cd packet-journey
# then just open index.html in your browser, e.g.:
xdg-open index.html        # Linux
open index.html            # macOS
start index.html           # Windows
```

Prefer a local server? Any static server works, for example:

```bash
python3 -m http.server 8000
# visit http://localhost:8000
```

### Run the tests

The core logic (layer data, encapsulation, quiz scoring) lives in `js/core.js` with
no DOM dependencies, so Node can test exactly the code the page runs:

```bash
node tests/self-check.js
```

Expected output ends with:

```text
packet-journey self-check
  ok - there are exactly 7 layers, numbered 7 down to 1
  ok - every layer has a name, PDU, protocols and header fields
  ...
All 11 checks passed ✅
```

## What it looks like

A dark, terminal-inspired page: controls at the top (payload field, direction toggle,
Play/Step/Reset, speed), the seven OSI layers stacked on the left with a 📦 marker
travelling down them and a `+ TCP` / `+ IPv4` / `+ Ethernet` chip appearing as each
header is added, and a detail panel on the right describing the active layer plus the
current header stack "on the wire". The quiz sits below with instant feedback.

## How it works

| File | Role |
|---|---|
| `index.html` | Page structure |
| `css/styles.css` | All styling (no external fonts or images) |
| `js/core.js` | Pure logic: layer data, `encapsulate()` / `decapsulate()`, quiz + scoring. Runs in the browser *and* under Node. |
| `js/app.js` | DOM wiring: animation, controls, quiz UI |
| `tests/self-check.js` | Node assertions over `js/core.js` |

## Tech

- HTML5, CSS3 (grid, custom properties, transitions), vanilla JavaScript (ES5-style,
  no modules, so `file://` just works)
- Node.js only for the optional self-check test — not needed to use the app

## Roadmap

- [ ] TCP vs UDP toggle at Layer 4 (segment vs datagram, header size change)
- [ ] IPv6 header option at Layer 3
- [ ] "Two hosts" mode: sender stack, wire, receiver stack side by side
- [ ] French/Arabic language toggle for classmates
- [ ] More quiz questions with difficulty levels

## License

MIT © 2026 WAHBI Mohamed Amine — see [LICENSE](LICENSE).
