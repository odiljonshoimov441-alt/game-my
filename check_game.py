#!/usr/bin/env python3
"""Smoke check for a browser game folder (index.html + optional config.js / src files).

Usage:
  python3 check_game.py <game-folder> [--shot out.png] [--keys "Enter ArrowRight:1.5 Space wait:1"]
                        [--size 1280x720] [--no-browser]

Two parts:
  1. STATIC  (always runs, needs nothing): emoji used as art, Math.random in game code,
     timers driving game logic, tuning values outside config.js, the check hooks
     (window.game, fixed step), screens a game of this kind needs.
  2. BROWSER (runs only if Playwright + a Chromium are installed): boots the page, collects
     console/page errors, takes a screenshot, plays the keys, and compares the game state
     with and without input to see that it responds.

It prints one row per finding: `<status> <row> <detail>` where status is
pass | fail | warn | not_assessed. It never "fixes" anything and never judges fun.
A row that could not run is `not_assessed` with the reason - never silently a pass.
"""
import argparse, json, os, re, sys

EMOJI = re.compile(
    "[\U0001F300-\U0001FAFF\U00002600-\U000027BF\U0001F000-\U0001F2FF\U0001F900-\U0001F9FF]"
)
TEXT_EXT = {".html", ".htm", ".js", ".mjs", ".ts", ".css"}
SKIP_DIRS = {"node_modules", "vendor", "dist", "evidence", ".git", "assets"}

rows = []


def row(status, name, detail=""):
    rows.append((status, name, detail))
    print(f"{status:13} {name:14} {detail}")


def read_files(root):
    out = {}
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS]
        for f in files:
            p = os.path.join(d, f)
            if os.path.splitext(f)[1].lower() in TEXT_EXT:
                try:
                    with open(p, encoding="utf-8", errors="replace") as fh:
                        out[os.path.relpath(p, root)] = fh.read()
                except OSError:
                    pass
    return out


def strip_comments(s):
    s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
    return re.sub(r"(^|[^:])//[^\n]*", r"\1", s)


def static_checks(root, have_html=False):
    files = read_files(root)
    if not files:
        row("fail", "files", f"no html/js/ts/css found under {root}")
        return files
    if have_html:
        row("pass", "index", "page given with --html; folder scanned as source")
    elif not any(os.path.basename(p) == "index.html" for p in files):
        row("fail", "index", "no index.html: the game must open from one file")
    else:
        row("pass", "index", "index.html present")

    # emoji as art
    hits = []
    for p, s in files.items():
        code = strip_comments(s)
        for m in EMOJI.finditer(code):
            line = code.count("\n", 0, m.start()) + 1
            hits.append(f"{p}:{line}")
            if len(hits) >= 8:
                break
    if hits:
        row("fail", "emoji", "emoji/symbol glyphs in code (draw the art instead): " + ", ".join(hits))
    else:
        row("pass", "emoji", "no emoji in code")

    code_all = {p: strip_comments(s) for p, s in files.items() if not p.endswith(".css")}
    # Math.random
    mr = [p for p, s in code_all.items() if "Math.random" in s]
    if mr:
        row("warn", "random", "Math.random in " + ", ".join(mr) + " (use a seeded rng() so runs repeat)")
    else:
        row("pass", "random", "no Math.random")

    # timers driving logic
    tm = [p for p, s in code_all.items() if re.search(r"\bset(Timeout|Interval)\s*\(", s)]
    if tm:
        row("warn", "timers", "setTimeout/setInterval in " + ", ".join(tm) + " (game logic should run on the fixed step)")
    else:
        row("pass", "timers", "no timers driving logic")

    # config
    has_cfg = any(os.path.basename(p) in ("config.js", "config.ts", "config.json") for p in files) or \
        os.path.exists(os.path.join(root, "data", "config.json"))
    joined = "\n".join(code_all.values())
    if has_cfg and re.search(r"CONFIG|tune\.", joined):
        row("pass", "config", "config file present and read")
    else:
        row("warn", "config", "no config.js / data/config.json read through tune./CONFIG (tuning values should live in one place)")

    # hooks
    if "window.game" in joined:
        row("pass", "hook", "window.game present")
    else:
        row("warn", "hook", "no window.game hook (scene, state, press, hold, step): browser checks will be limited")
    if re.search(r"\bSTEP\b|fixedStep|FIXED_STEP|dt\s*=\s*1\s*/\s*\d+", joined):
        row("pass", "step", "fixed step found")
    else:
        row("warn", "step", "no fixed step found (motion should be per second, logic on a fixed step)")

    # day-one screens (heuristic keyword scan)
    low = joined.lower()
    screens = {
        "start": ["start", "play", "title"],
        "pause": ["pause", "paused"],
        "gameover": ["game over", "gameover", "you lose", "defeat", "results", "restart"],
        "mute": ["mute", "volume", "sound"],
    }
    missing = [k for k, kws in screens.items() if not any(w in low for w in kws)]
    if missing:
        row("warn", "screens", "no sign of: " + ", ".join(missing) + " (build those that fit the brief's fail state)")
    else:
        row("pass", "screens", "start / pause / end / mute all mentioned")
    return files


def parse_keys(spec):
    steps = []
    for tok in (spec or "").split():
        if tok.startswith("wait:"):
            steps.append(("wait", float(tok.split(":", 1)[1])))
        elif tok.startswith("click:"):
            steps.append(("click", tok.split(":", 1)[1]))
        else:
            key, _, dur = tok.partition(":")
            steps.append(("key", key, float(dur) if dur else 0.0))
    return steps


def play(page, steps):
    for s in steps:
        if s[0] == "wait":
            page.wait_for_timeout(int(s[1] * 1000))
        elif s[0] == "click":
            page.click(s[1])
        else:
            _, key, dur = s
            page.keyboard.down(key)
            page.wait_for_timeout(int(max(dur, 0.05) * 1000))
            page.keyboard.up(key)


def snapshot_state(page):
    try:
        return page.evaluate("() => window.game ? JSON.stringify({scene: window.game.scene, state: window.game.state}) : null")
    except Exception:
        return None


def browser_checks(root, shot, keys, size, query="render=cheap", html=None):
    try:
        from playwright.sync_api import sync_playwright
    except Exception as e:  # noqa
        row("not_assessed", "browser", f"playwright not installed ({e.__class__.__name__}): pip install playwright && playwright install chromium")
        return
    index = os.path.abspath(html or os.path.join(root, "index.html"))
    if not os.path.exists(index):
        row("not_assessed", "browser", "no index.html to open")
        return
    w, h = (int(x) for x in size.split("x"))
    steps = parse_keys(keys)
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
            errors, console = [], []

            def run_once(with_keys):
                ctx = browser.new_context(viewport={"width": w, "height": h})
                page = ctx.new_page()
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.on("console", lambda m: console.append(m.text) if m.type == "error" else None)
                page.goto("file://" + index + "?seed=1" + ("&" + query if query else ""))
                page.wait_for_timeout(800)
                if with_keys:
                    play(page, steps)
                else:
                    play(page, [("wait", sum(s[1] if s[0] == "wait" else (s[2] if s[0] == "key" else 0.1) for s in steps) or 1.0)])
                st = snapshot_state(page)
                if with_keys and shot:
                    os.makedirs(os.path.dirname(os.path.abspath(shot)), exist_ok=True)
                    page.screenshot(path=shot)
                ctx.close()
                return st

            with_state = run_once(True)
            without_state = run_once(False)
            browser.close()
    except Exception as e:  # noqa
        row("not_assessed", "browser", f"could not run a browser: {str(e).splitlines()[0][:160]}")
        return

    if errors or console:
        row("fail", "boot", f"{len(errors)} page error(s), {len(console)} console error(s): " + "; ".join((errors + console)[:3])[:300])
    else:
        row("pass", "boot", "opened and played with no errors")
    if shot:
        row("pass", "shot", f"screenshot at {shot}: LOOK at it against the brief's Look")
    if with_state is None:
        row("not_assessed", "responds", "no window.game hook, cannot compare state")
    elif with_state == without_state:
        row("fail", "responds", "game state identical with and without input: the keys changed nothing")
    else:
        row("pass", "responds", "state differs with input")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("folder")
    ap.add_argument("--shot")
    ap.add_argument("--keys", default="Enter ArrowRight:1.5 Space wait:1")
    ap.add_argument("--size", default="1280x720")
    ap.add_argument("--no-browser", action="store_true")
    ap.add_argument("--html", help="page to open in the browser when it is not <folder>/index.html (the folder is then only scanned statically)")
    ap.add_argument("--query", default="render=cheap", help="query string appended to the page URL (default asks for the cheap renderer)")
    a = ap.parse_args()
    if not os.path.isdir(a.folder):
        print(f"fail          folder         {a.folder} is not a directory")
        sys.exit(2)
    static_checks(a.folder, bool(a.html))
    if a.no_browser:
        row("not_assessed", "browser", "skipped by --no-browser")
    else:
        browser_checks(a.folder, a.shot, a.keys, a.size, a.query, a.html)
    fails = [r for r in rows if r[0] == "fail"]
    print(f"\nsummary: {sum(r[0]=='pass' for r in rows)} pass, {len(fails)} fail, "
          f"{sum(r[0]=='warn' for r in rows)} warn, {sum(r[0]=='not_assessed' for r in rows)} not_assessed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
