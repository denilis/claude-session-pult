# Сборщик для панели «Пульт сессий»: читает логи всех сессий Claude Code
# (~/.claude/projects/**/*.jsonl) инкрементально и печатает сводку в JSON.
# Аргументы: [начало 5-часового окна ISO] [процент 5-часового окна] [id этой сессии]
# [процент недельного окна] [сброс недельного окна ISO]
import ctypes
import ctypes.wintypes
import datetime as dt
import glob
import json
import os
import re
import sqlite3
import sys
import time

ROOT = os.path.join(os.path.expanduser("~"), ".claude", "projects")
CACHE = os.path.join(os.path.expanduser("~"), ".claude", "cache", "session-pult.json")
# Учёт стоимости и скиллов за всё время: по строке на запрос модели и на вызов скилла.
# Живёт отдельно от логов: если Claude Code удалит старые логи, суммы проектов останутся
LEDGER = os.path.join(os.path.expanduser("~"), ".claude", "cache", "session-pult-ledger.sqlite")
LEDGER_VERSION = "1"
# Сколько секунд за запуск дочитывать логи: первый подсчёт всей истории идёт частями, панель не ждёт
LEDGER_BUDGET = float(os.environ.get("PULT_LEDGER_BUDGET", "25"))
LOCK_STALE = 180  # замок старше этого брошен упавшим запуском
TOP_PROJECTS = 6
MORE_PROJECTS = 150  # сколько проектов за первыми шестью раскрывает кнопка «Показать все»
MONTH = 30 * 86400
# Цены API в $ за 1 млн токенов: вход, запись кэша 5 минут, запись кэша 1 час, чтение кэша, ответ.
# platform.claude.com/docs/en/about-claude/pricing на 21.12.2026. Порядок важен: сначала точные версии,
# в конце семейства без версии (их берёт и неизвестная новая версия)
F52 = (8, 10, 16, 0.20, 40)
F51 = (10, 12.5, 20, 0.25, 50)
F5 = (10, 12.5, 20, 1, 50)
O55 = (4, 5, 8, 0.20, 20)
O5 = (5, 6.25, 10, 0.5, 25)
O4 = (15, 18.75, 30, 1.5, 75)
S55 = (2, 2.5, 4, 0.10, 10)
S5 = (2, 2.5, 4, 0.20, 10)
S4 = (3, 3.75, 6, 0.3, 15)
H55 = (0.10, 0.125, 0.20, 0.01, 0.50)
H55_LONG = (0.5, 0.625, 1, 0.05, 2.5)  # Haiku 5.5, если в запросе больше 100 000 токенов
H45 = (1, 1.25, 2, 0.1, 5)
PRICES = (
    ("fable-5-2", F52), ("mythos-5-2", F52), ("fable-5-1", F51), ("mythos-5-1", F51), ("fable-5", F5), ("mythos-5", F5),
    ("opus-5-5", O55), ("opus-5", O5), ("opus-4-5", O5), ("opus-4-6", O5), ("opus-4-7", O5), ("opus-4-8", O5), ("opus-4", O4),
    ("sonnet-5-5", S55), ("sonnet-5", S5), ("sonnet-4", S4), ("haiku-5-5", H55), ("haiku-4-5", H45),
    ("fable", F52), ("mythos", F52), ("opus", O55), ("sonnet", S55), ("haiku", H55),
)
SEARCH_USD = 0.01  # веб-поиск: $10 за 1 000
# Встроенные команды и команды самого пульта: это не скиллы
BUILTIN = {
    "add-dir", "agents", "bug", "clear", "compact", "config", "context", "cost", "doctor", "effort", "exit", "export",
    "fast", "help", "hooks", "ide", "init", "login", "logout", "mcp", "memory", "model", "new-sheet", "output-style",
    "permissions", "plugin", "plugins", "pult", "release-notes", "resume", "rewind", "status", "statusline",
    "terminal-setup", "theme", "todos", "upgrade", "usage", "vim",
}
COMMAND = re.compile(rb"<command-name>/?([^<]{1,80})</command-name>")
# Служебные строки лога (снимок запроса с системным промптом и т.п.) бывают по мегабайту; их не разбираем.
# Обычные строки разговора начинаются с parentUuid и проходят
WANTED_TYPES = (b'{"type":"user"', b'{"type":"assistant"', b'{"type":"ai-title"', b'{"type":"custom-title"', b'{"type":"relocated"')
WORKTREE = re.compile(r"[\\/]\.claude[\\/]worktrees[\\/].*$", re.I)
# Откуда известна папка сессии: из лога агента, из первой строки главного лога, из переезда сессии
FROM_AGENT, FROM_MAIN, FROM_MOVE = 0, 1, 2
# Где приложение Claude хранит свои сессии: зависит от способа установки
LOCAL = os.environ.get("LOCALAPPDATA", "")
APP_DIRS = (
    os.path.join(LOCAL, "Claude-Data", "*", "claude-code-sessions"),
    os.path.join(LOCAL, "Packages", "Claude_*", "LocalCache", "Roaming", "Claude", "claude-code-sessions"),
    os.path.join(os.environ.get("APPDATA", ""), "Claude", "claude-code-sessions"),
)
APP_ID = re.compile(r"local_[0-9a-f-]{36}")
CACHE_VERSION = 3
DAY = 86400
# Веса по цене относительно входного токена: запись кэша 5 мин и 1 час, чтение кэша, ответ
W_IN, W_CW5, W_CW1, W_CR, W_OUT = 1.0, 1.25, 2.0, 0.1, 5.0
MODEL_K = {"opus": 1.0, "sonnet": 0.6, "haiku": 0.2}
DEFAULT_CAL = 255_000  # ед. на 1% пятичасового лимита, замер 29.10.2026
# Тариф без 5-часового лимита (Ultra после проверки): проценты считаются от недельного
DEFAULT_CAL_WEEK = 5_500_000  # ед. на 1% недельного лимита Ultra, замер 12.12.2026
WEEK_CAL_DELTA = 8  # столько пунктов недели нужно для замера: сервер отдаёт целые проценты
RUNNING_SEC = 120
COLD_MIN = 60
COOLING_MIN = 40  # с этого простоя пульт показывает, сколько будет стоить опоздание
URGENT_MIN = 15  # за столько минут до остывания сессия поднимается в начало списка
BIG_CTX = 100_000
NOTE_LEN = 140
WEEK = 7 * DAY
WEEK_STEP = 1800  # точка истории недельного лимита раз в полчаса


def model_k(model):
    for name, k in MODEL_K.items():
        if name in (model or ""):
            return k
    return 1.0


def ts_epoch(ts):
    try:
        return dt.datetime.fromisoformat(ts.replace("Z", "+00:00")).timestamp()
    except Exception:
        return 0.0


def load_cache():
    try:
        with open(CACHE, encoding="utf-8") as fh:
            data = json.load(fh)
        if data.get("v") == CACHE_VERSION:
            return data
    except Exception:
        pass
    return {"v": CACHE_VERSION, "files": {}, "cal": None}


def save_cache(data):
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    # Несколько панелей пишут кэш одновременно: у каждой свой временный файл. Если Windows не дала подменить
    # занятый файл, кэш запишет следующий запуск
    tmp = f"{CACHE}.{os.getpid()}.tmp"
    # Временные файлы запусков, убитых посреди записи, иначе копились бы
    for old in glob.glob(glob.escape(CACHE) + ".*.tmp"):
        try:
            if old != tmp and time.time() - os.path.getmtime(old) > 600:
                os.remove(old)
        except OSError:
            pass
    # Только ASCII: одиночный суррогат в названии сессии иначе ронял бы запись
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=True)
    try:
        os.replace(tmp, CACHE)
    except PermissionError:
        try:
            os.remove(tmp)
        except OSError:
            pass


def app_in_front():
    """Активно ли окно Claude. Пока оно в фоне, баннер о конце хода показывает само приложение."""
    try:
        user, kernel = ctypes.windll.user32, ctypes.windll.kernel32
    except AttributeError:
        return False
    w = ctypes.wintypes
    user.GetForegroundWindow.restype = w.HWND
    user.GetWindowThreadProcessId.argtypes = [w.HWND, ctypes.POINTER(w.DWORD)]
    kernel.OpenProcess.restype = w.HANDLE
    kernel.OpenProcess.argtypes = [w.DWORD, w.BOOL, w.DWORD]
    kernel.QueryFullProcessImageNameW.argtypes = [w.HANDLE, w.DWORD, w.LPWSTR, ctypes.POINTER(w.DWORD)]
    kernel.CloseHandle.argtypes = [w.HANDLE]
    pid = w.DWORD()
    user.GetWindowThreadProcessId(user.GetForegroundWindow(), ctypes.byref(pid))
    proc = kernel.OpenProcess(0x1000, False, pid.value)  # PROCESS_QUERY_LIMITED_INFORMATION
    if not proc:
        return False
    name = ctypes.create_unicode_buffer(1024)
    size = w.DWORD(1024)
    ok = kernel.QueryFullProcessImageNameW(proc, 0, name, ctypes.byref(size))
    kernel.CloseHandle(proc)
    return bool(ok) and os.path.basename(name.value).lower() == "claude.exe"


def week_forecast(cache, pct, reset, now):
    """История недельного окна и прогноз: темп за последние сутки, а пока их нет, средний с начала окна."""
    hist = cache.get("week") or {}
    if abs(hist.get("reset", 0) - reset) > 3600:
        hist = {"reset": reset, "points": []}
    points = hist["points"]
    if not points or now - points[-1][0] >= WEEK_STEP:
        points.append([round(now), pct])
    cache["week"] = hist
    start = reset - WEEK
    day_ago = [p for p in points if p[0] <= now - DAY * 0.8]
    base = day_ago[-1] if day_ago else [start, 0]
    span = now - base[0]
    per_sec = (pct - base[1]) / span if span >= 6 * 3600 else None
    hit = now + (100 - pct) / per_sec if per_sec and per_sec > 0 and pct < 100 else None
    return {
        "start": round(start * 1000),
        "reset": round(reset * 1000),
        "points": [[p[0] * 1000, p[1]] for p in points],
        "perDay": round(per_sec * DAY, 1) if per_sec is not None else None,
        "hitAt": round(hit * 1000) if hit and hit < reset else None,
        "endPct": round(pct + per_sec * (reset - now)) if per_sec is not None else None,
    }


def week_cal(points, pct, now, spent, ref):
    """Единиц на 1% недели: расход от давнего показания до нынешнего, делённый на рост процента.
    Простаивающая сессия могла записать старое, заниженное показание, а настоящий процент не падает,
    поэтому у точки берётся наибольшее из показаний до неё. spent: [время, ед.] всех ответов за сутки"""
    top = 0
    base = None
    for ts, p in points:
        top = max(top, p)
        if ts >= now - DAY:
            base = (ts, top)
            break
    if not base or pct - base[1] < WEEK_CAL_DELTA:
        return None
    units = sum(u for ts, u in spent if ts >= base[0])
    cal = units / (pct - base[1])
    # Процент недели считает весь аккаунт, а логи только этот компьютер: работа на другом ПК или в чате на сайте
    # может только занизить замер. Поэтому не берём замер меньше половины прежнего (ref); выше бывает, если подняли лимит
    return cal if cal >= ref / 2 else None


def app_sessions():
    """Сессии приложения по id лога: ссылка, название из боковой панели, архив и что нужно от человека."""
    found = {}
    for base in APP_DIRS:
        for path in glob.iglob(os.path.join(base, "*", "*", "local_*.json")):
            try:
                with open(path, encoding="utf-8") as fh:
                    d = json.load(fh)
            except (OSError, ValueError):
                continue
            cli, sid = d.get("cliSessionId"), d.get("sessionId") or ""
            if cli and APP_ID.fullmatch(sid):
                # Вопрос к человеку верен только для последнего ответа сессии
                summary = (d.get("postTurnSummary") or {}) if d.get("postTurnSummaryFor") == d.get("lastAssistantUuid") else {}
                need = (summary.get("needs_action") or "").strip()
                wrap = ((d.get("turnWrapUp") or {}).get("description") or "").strip()
                note = need or wrap
                found[cli] = {
                    "id": sid,
                    "link": f"claude://claude.ai/epitaxy/{sid}",
                    "title": d.get("title"),
                    "archived": bool(d.get("isArchived")),
                    "focus": d.get("lastFocusedAt") or 0,
                    "needs": bool(need),
                    "note": note[: NOTE_LEN - 1] + "…" if len(note) > NOTE_LEN else note,
                }
    return found


def describe(path):
    rel = os.path.relpath(path, ROOT).split(os.sep)
    session = os.path.splitext(rel[1])[0] if len(rel) == 2 else rel[1]
    return session, "main" if len(rel) == 2 else "sub"


def read_new(path, st, since):
    size = os.path.getsize(path)
    if size < st["off"]:
        st.update(off=0, ev=[], ids=[])
    if size == st["off"]:
        return
    with open(path, "rb") as fh:
        fh.seek(st["off"])
        chunk = fh.read()
    end = chunk.rfind(b"\n")
    if end < 0:
        return
    st["off"] += end + 1
    ids = set(st["ids"])
    for raw in chunk[: end + 1].splitlines():
        try:
            d = json.loads(raw)
        except Exception:
            continue
        kind = d.get("type")
        if kind == "ai-title":
            st["title"] = d.get("aiTitle") or st.get("title")
        elif kind == "custom-title":
            st["ctitle"] = d.get("customTitle") or st.get("ctitle")
        if d.get("cwd"):
            st["cwd"] = d["cwd"]
        if kind not in ("user", "assistant") or d.get("isMeta"):
            continue
        ts = ts_epoch(d.get("timestamp", ""))
        msg = d.get("message") or {}
        if kind == "user":
            content = msg.get("content")
            is_result = isinstance(content, list) and any(
                isinstance(c, dict) and c.get("type") == "tool_result" for c in content
            )
            st["last"] = {"role": "user", "ts": ts, "result": is_result}
            continue
        text = json.dumps(msg.get("content", ""), ensure_ascii=False)
        st["last"] = {
            "role": "assistant",
            "ts": ts,
            "stop": msg.get("stop_reason"),
            "limit": "hit your" in text and "limit" in text,
        }
        usage = msg.get("usage")
        if not usage or msg.get("model") == "<synthetic>":
            continue
        key = f'{msg.get("id")}|{d.get("requestId")}'
        if key in ids:
            continue
        ids.add(key)
        cc = usage.get("cache_creation") or {}
        cw5 = cc.get("ephemeral_5m_input_tokens")
        cw1 = cc.get("ephemeral_1h_input_tokens")
        if cw5 is None and cw1 is None:
            cw5, cw1 = usage.get("cache_creation_input_tokens", 0), 0
        inp, cr, out = usage.get("input_tokens", 0), usage.get("cache_read_input_tokens", 0), usage.get("output_tokens", 0)
        ctx = inp + (cw5 or 0) + (cw1 or 0) + cr
        st["ctx"] = ctx
        if ts < since:
            continue
        units = (inp * W_IN + (cw5 or 0) * W_CW5 + (cw1 or 0) * W_CW1 + cr * W_CR + out * W_OUT) * model_k(msg.get("model"))
        st["ev"].append([round(ts), round(units), ctx + out, out, (msg.get("model") or "?").replace("claude-", ""), key])
    st["ids"] = list(ids)[-400:]


def model_short(model):
    """Имя модели без claude-, даты и пометки окна: claude-haiku-4-5-20251001 как haiku-4-5"""
    m = re.sub(r"\[[^\]]*\]$", "", str(model or "?").lower().strip())
    return re.sub(r"-\d{8}$", "", m).replace("claude-", "", 1) or "?"


def price_of(model):
    """Цена модели из PRICES; None, если модели в прайсе нет (не Claude)"""
    m = model_short(model)
    for key, p in PRICES:
        if m == key or m.startswith(key + "-"):
            return p
    return None


def cost(usage, model):
    """Токены запроса и его условная цена в $ по прайсу API; цена None, если модели нет в прайсе"""
    cc = usage.get("cache_creation") or {}
    cw5 = cc.get("ephemeral_5m_input_tokens")
    cw1 = cc.get("ephemeral_1h_input_tokens")
    if cw5 is None and cw1 is None:
        cw5, cw1 = usage.get("cache_creation_input_tokens"), 0
    inp, cw5, cw1 = usage.get("input_tokens") or 0, cw5 or 0, cw1 or 0
    cr, out = usage.get("cache_read_input_tokens") or 0, usage.get("output_tokens") or 0
    tokens = inp + cw5 + cw1 + cr + out
    p = price_of(model)
    if p is None:
        return tokens, None
    # Haiku 5.5 дороже, если весь запрос (с кэшем) длиннее 100 000 токенов
    if p is H55 and inp + cw5 + cw1 + cr > 100_000:
        p = H55_LONG
    usd = (inp * p[0] + cw5 * p[1] + cw1 * p[2] + cr * p[3] + out * p[4]) / 1e6
    # Быстрый режим: вход и ответ вдвое дороже, кэш считается от этих цен. Вывод только в США: x1,1
    if usage.get("speed") == "fast":
        usd *= 2
    if usage.get("inference_geo") == "us":
        usd *= 1.1
    return tokens, usd + ((usage.get("server_tool_use") or {}).get("web_search_requests") or 0) * SEARCH_USD


def project_of(cwd):
    """Папка проекта: ворктри относится к папке репозитория, ссылки и junction сводятся к настоящему пути"""
    path = WORKTREE.sub("", cwd.strip())
    try:
        path = os.path.realpath(path)
    except (OSError, ValueError):
        pass
    return path.rstrip("\\/") or path


def ledger_open():
    os.makedirs(os.path.dirname(LEDGER), exist_ok=True)
    con = sqlite3.connect(LEDGER, timeout=10)
    con.execute("PRAGMA journal_mode=WAL")
    con.execute("CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)")
    row = con.execute("SELECT v FROM meta WHERE k = 'version'").fetchone()
    if row and row[0] == LEDGER_VERSION:
        return con
    # Учёт собран более новой версией пульта (вторая панель ещё на старой): его не трогаем
    if row and str(row[0]).isdigit() and int(row[0]) > int(LEDGER_VERSION):
        raise RuntimeError(f"учёт версии {row[0]}, а сборщик знает только {LEDGER_VERSION}")
    # Устройство учёта поменялось: собираем заново из логов, что ещё лежат на диске
    for table in ("files", "sessions", "requests", "skills"):
        con.execute(f"DROP TABLE IF EXISTS {table}")
    con.executescript("""
        CREATE TABLE files(path TEXT PRIMARY KEY, off INTEGER NOT NULL);
        CREATE TABLE sessions(sid TEXT PRIMARY KEY, project TEXT, src INTEGER, atitle TEXT, ctitle TEXT);
        CREATE TABLE requests(id TEXT PRIMARY KEY, sid TEXT, ts REAL, model TEXT, tok INTEGER, usd REAL);
        CREATE TABLE skills(id TEXT PRIMARY KEY, sid TEXT, ts REAL, name TEXT);
        CREATE INDEX requests_ts ON requests(ts);
        CREATE INDEX requests_sid ON requests(sid);
        CREATE INDEX skills_sid ON skills(sid);
    """)
    con.execute("INSERT OR REPLACE INTO meta VALUES('version', ?)", (LEDGER_VERSION,))
    con.execute("INSERT OR REPLACE INTO meta VALUES('progress', '0')")
    con.commit()
    return con


def take_lock():
    """Дочитывает логи одна панель за раз. Замок нужен только ради экономии: повторы отсекает ключ записи"""
    lock = LEDGER + ".lock"
    try:
        if time.time() - os.path.getmtime(lock) > LOCK_STALE:
            os.remove(lock)
    except OSError:
        pass
    try:
        os.close(os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY))
        return lock
    except OSError:
        return None


def first_text(content):
    """Текст сообщения человека; у ответа инструмента его нет"""
    if isinstance(content, str):
        return content
    if isinstance(content, list) and content and isinstance(content[0], dict) and content[0].get("type") == "text":
        return content[0].get("text") or ""
    return ""


def ledger_read(con, path, off, places, started, budget):
    """Дочитывает один лог с позиции off: запросы с ценой, вызовы скиллов, папку и название сессии.
    Возвращает позицию, до которой прочитано: незаконченную строку и всё после конца времени читаем в следующий раз"""
    sid, kind = describe(path)
    is_main = kind == "main"

    def place(src, cwd):
        old = places.get(sid)
        # Папка из первой строки главного лога сильнее папки агента; переезд сессии сильнее всего, берётся последний
        if old and not (src > old[1] or src == FROM_MOVE):
            return
        places[sid] = (project_of(cwd), src)
        con.execute(
            "INSERT INTO sessions(sid, project, src) VALUES(?, ?, ?) "
            "ON CONFLICT(sid) DO UPDATE SET project = excluded.project, src = excluded.src",
            (sid, places[sid][0], src),
        )

    def take(d, wants_cwd):
        kind_of = d.get("type")
        if kind_of in ("ai-title", "custom-title", "relocated"):
            if not is_main:
                return
            if kind_of == "relocated":
                if d.get("relocatedCwd"):
                    place(FROM_MOVE, d["relocatedCwd"])
                return
            col, value = ("atitle", d.get("aiTitle")) if kind_of == "ai-title" else ("ctitle", d.get("customTitle"))
            if value:
                con.execute(
                    f"INSERT INTO sessions(sid, {col}) VALUES(?, ?) ON CONFLICT(sid) DO UPDATE SET {col} = excluded.{col}",
                    (sid, str(value)[:200]),
                )
            return
        if wants_cwd and isinstance(d.get("cwd"), str) and d["cwd"]:
            place(FROM_MAIN if is_main else FROM_AGENT, d["cwd"])
        ts = ts_epoch(d.get("timestamp") or "")
        msg = d.get("message") if isinstance(d.get("message"), dict) else {}
        if kind_of == "assistant":
            usage = msg.get("usage")
            key = d.get("requestId") or msg.get("id")
            if isinstance(usage, dict) and isinstance(key, str) and key and msg.get("model") != "<synthetic>":
                tokens, usd = cost(usage, msg.get("model"))
                con.execute("INSERT OR IGNORE INTO requests VALUES(?, ?, ?, ?, ?, ?)", (key, sid, ts, model_short(msg.get("model")), tokens, usd))
            content = msg.get("content")
            for c in content if isinstance(content, list) else []:
                if isinstance(c, dict) and c.get("type") == "tool_use" and c.get("name") == "Skill" and isinstance(c.get("id"), str):
                    args = c.get("input")
                    name = args.get("skill") if isinstance(args, dict) else None
                    if name:
                        con.execute("INSERT OR IGNORE INTO skills VALUES(?, ?, ?, ?)", (c["id"], sid, ts, str(name)[:80]))
        elif kind_of == "user" and isinstance(d.get("uuid"), str):
            # Слэш-команда человека: только в начале его сообщения, не в выводе инструментов
            text = first_text(msg.get("content")).lstrip()
            found = COMMAND.search(text[:400].encode("utf-8", "replace")) if text.startswith("<command-") else None
            name = found.group(1).decode("utf-8", "replace").strip().lstrip("/") if found else ""
            if name and name.lower() not in BUILTIN:
                con.execute("INSERT OR IGNORE INTO skills VALUES(?, ?, ?, ?)", (d["uuid"], sid, ts, name[:80]))

    pos = checked = off
    lines = 0
    with open(path, "rb") as fh:
        fh.seek(off)
        for raw in fh:
            if not raw.endswith(b"\n"):
                break
            lines += 1
            # Время проверяем через 2 000 строк или 64 МБ: служебные строки бывают по мегабайту
            if lines % 2000 == 0 or pos - checked > 64 << 20:
                checked = pos
                if time.monotonic() - started >= budget:
                    break
            pos += len(raw)
            if raw.startswith(b'{"type":"') and not raw.startswith(WANTED_TYPES):
                continue
            old = places.get(sid)
            wants_cwd = old is None or (is_main and old[1] < FROM_MAIN)
            if not (
                (wants_cwd and b'"cwd"' in raw)
                or b'"usage"' in raw
                or b'"name":"Skill"' in raw
                or b"<command-name>" in raw
                or raw.startswith(WANTED_TYPES[2:])
            ):
                continue
            try:
                d = json.loads(raw)
            except ValueError:
                continue
            if not isinstance(d, dict):
                continue
            # Строка необычного вида пропускается: иначе каждый запуск падал бы на ней и учёт встал бы навсегда
            try:
                take(d, wants_cwd)
            except (TypeError, AttributeError, ValueError, KeyError, sqlite3.InterfaceError, sqlite3.ProgrammingError):
                continue
    return pos


def ledger_scan(con, logs, budget):
    """Дочитывает все логи с места, где остановились, старые первыми: копия истории в возобновлённой сессии
    достаётся той, где ответ был впервые. Пишет долю прочитанного; 1, если дочитали всё"""
    started = time.monotonic()
    offs = dict(con.execute("SELECT path, off FROM files"))
    places = {sid: (project, src) for sid, project, src in con.execute("SELECT sid, project, src FROM sessions WHERE project IS NOT NULL")}
    todo = []
    for path, size, born, _ in logs:
        off = offs.get(path, 0)
        if off > size:
            off = 0  # лог переписан: читаем заново, повторы отсечёт ключ
        if off < size:
            todo.append((born, path, off))
    todo.sort()
    for _, path, off in todo:
        if time.monotonic() - started >= budget:
            break
        try:
            pos = ledger_read(con, path, off, places, started, budget)
        except OSError:
            continue
        con.execute("INSERT OR REPLACE INTO files VALUES(?, ?)", (path, pos))
        con.commit()
        offs[path] = pos
    # Лог бросаем недочитанным, только когда кончилось время: не кончилось, значит дочитали всё
    if time.monotonic() - started < budget:
        progress = 1.0
    else:
        total = sum(size for _, size, _, _ in logs)
        progress = min(0.99, sum(min(offs.get(path, 0), size) for path, size, _, _ in logs) / total) if total else 1.0
    con.execute("INSERT OR REPLACE INTO meta VALUES('progress', ?)", (str(round(progress, 3)),))
    con.commit()


def ledger_report(con, now, midnight, titles):
    """Проекты за всё время, 30 дней и сегодня: деньги, токены, сессии, скиллы, модели и последние сессии"""
    def base(p):
        return os.path.basename(p) or p

    paths = [p for (p,) in con.execute("SELECT DISTINCT project FROM sessions WHERE project IS NOT NULL")]
    same = {}
    for p in paths:
        same[base(p)] = same.get(base(p), 0) + 1

    def name_of(p):
        if not p:
            return None
        parent = os.path.basename(os.path.dirname(p))
        # Одинаковые имена папок в разных местах различаем по папке выше
        return f"{base(p)} ({parent})" if same.get(base(p), 0) > 1 and parent else base(p)

    def title_of(sid, atitle, ctitle):
        return titles.get(sid) or ctitle or atitle or sid[:8]

    periods = {}
    for key, since in (("all", 0), ("month", now - MONTH), ("today", midnight)):
        rows = con.execute(
            "SELECT s.project, SUM(r.usd), SUM(r.tok), COUNT(DISTINCT r.sid) FROM requests r "
            "LEFT JOIN sessions s ON s.sid = r.sid WHERE r.ts >= ? GROUP BY s.project",
            (since,),
        ).fetchall()
        rows.sort(key=lambda r: (-(r[1] or 0), -(r[2] or 0)))
        listed = rows[:TOP_PROJECTS + MORE_PROJECTS]
        wanted = {r[0] for r in listed}
        skills, models = {}, {}
        for project, name, count in con.execute(
            "SELECT s.project, k.name, COUNT(*) FROM skills k LEFT JOIN sessions s ON s.sid = k.sid "
            "WHERE k.ts >= ? GROUP BY s.project, k.name ORDER BY 3 DESC, 2",
            (since,),
        ):
            if project in wanted:
                skills.setdefault(project, []).append([name, count])
        for project, model, usd in con.execute(
            "SELECT s.project, r.model, SUM(r.usd) FROM requests r LEFT JOIN sessions s ON s.sid = r.sid "
            "WHERE r.ts >= ? GROUP BY s.project, r.model",
            (since,),
        ):
            if project in wanted and usd:
                # Учёт мог записать имя с датой (haiku-4-5-20251001): складываем с той же моделью без даты
                bucket = models.setdefault(project, {})
                bucket[model_short(model)] = bucket.get(model_short(model), 0) + usd
        # Последние сессии всех проектов одним проходом по запросам, а не по запросу на проект
        recent = {}
        for project, sid, u, last, at, ct in con.execute(
            "SELECT s.project, r.sid, SUM(r.usd), MAX(r.ts), s.atitle, s.ctitle FROM requests r "
            "LEFT JOIN sessions s ON s.sid = r.sid WHERE r.ts >= ? GROUP BY r.sid",
            (since,),
        ):
            if project in wanted:
                recent.setdefault(project, []).append((last, sid, u, at, ct))
        out = []
        for project, usd, tok, count in listed:
            last3 = sorted(recent.get(project, []), reverse=True)[:3]
            by_model = sorted(models.get(project, {}).items(), key=lambda kv: -kv[1])
            used = skills.get(project, [])
            out.append({
                "name": name_of(project),
                "path": project,
                "usd": round(usd or 0, 2),
                "tok": tok or 0,
                "sessions": count,
                "skills": used[:30],
                # Разных скиллов и вызовов в проекте целиком: в списке не больше 30
                "skillKinds": len(used),
                "skillCalls": sum(n for _, n in used),
                "models": [[m, round(v, 2)] for m, v in by_model[:6]],
                "recent": [{"title": title_of(sid, at, ct), "usd": round(u or 0, 2), "at": round(last * 1000)} for last, sid, u, at, ct in last3],
            })
        rest = rows[TOP_PROJECTS:]
        # Разных скиллов за период во всех проектах: с этим числом сравнивается список одного проекта
        kinds = con.execute("SELECT COUNT(DISTINCT name) FROM skills WHERE ts >= ?", (since,)).fetchone()[0]
        periods[key] = {
            "usd": round(sum(r[1] or 0 for r in rows), 2),
            "tok": sum(r[2] or 0 for r in rows),
            "count": len(rows),
            "skillKinds": kinds,
            "top": out[:TOP_PROJECTS],
            # Остальные проекты с теми же подробностями: их раскрывает «Показать все»
            "more": out[TOP_PROJECTS:],
            "rest": {"count": len(rest), "usd": round(sum(r[1] or 0 for r in rest), 2)},
        }
    first = con.execute("SELECT MIN(ts) FROM requests").fetchone()[0]
    progress = con.execute("SELECT v FROM meta WHERE k = 'progress'").fetchone()
    return {
        "since": round(first * 1000) if first else None,
        "progress": float(progress[0]) if progress else 0.0,
        "periods": periods,
    }


def ledger_sessions(con, sids):
    """Цена и токены сессий целиком, с их агентами и с первого сообщения"""
    sids = list(sids)
    if not sids:
        return {}
    marks = ",".join("?" * len(sids))
    return {
        sid: (usd, tok, first)
        for sid, usd, tok, first in con.execute(
            f"SELECT sid, SUM(usd), SUM(tok), MIN(ts) FROM requests WHERE sid IN ({marks}) GROUP BY sid", sids
        )
    }


def ledger(logs, now, midnight, titles, sids):
    """Дочитывает учёт и отдаёт проекты и цены сессий. Сбой учёта не должен ломать остальной пульт"""
    try:
        con = ledger_open()
        try:
            lock = take_lock()
            if lock:
                try:
                    ledger_scan(con, logs, LEDGER_BUDGET)
                finally:
                    try:
                        os.remove(lock)
                    except OSError:
                        pass
            return ledger_report(con, now, midnight, titles), ledger_sessions(con, sids)
        finally:
            con.close()
    except Exception as err:  # учёт добавлен к пульту сверху: любой его сбой показываем в блоке, остальное работает
        return {"since": None, "progress": 0.0, "periods": None, "error": f"{type(err).__name__}: {err}"[:200]}, {}


def main():
    now = time.time()
    win_start = ts_epoch(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1] else 0
    win_pct = float(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2] else None
    self_id = sys.argv[3] if len(sys.argv) > 3 else ""
    week_pct = float(sys.argv[4]) if len(sys.argv) > 4 and sys.argv[4] else None
    week_reset = ts_epoch(sys.argv[5]) if len(sys.argv) > 5 and sys.argv[5] else 0
    midnight = dt.datetime.combine(dt.date.today(), dt.time()).timestamp()
    # Недельный лимит пришёл, а 5-часового нет: на этом тарифе его сняли, проценты считаем от недели.
    # Для замера нужен расход за сутки
    per_week = win_pct is None and week_pct is not None and bool(week_reset)

    cache = load_cache()
    files = cache["files"]
    # В кэше мог остаться расход только за последние часы: один раз перечитываем логи за сутки
    # и дальше держим сутки всегда, чтобы пропажа лимитов на минуту не обрезала их снова
    if per_week and not cache.get("dayKept"):
        for st in files.values():
            st.update(off=0, ev=[], ids=[])
        cache["dayKept"] = True
    keep_from = min(midnight, win_start or midnight, now - (DAY if cache.get("dayKept") else 6 * 3600))
    seen_paths = set()
    # Все логи за всё время: [путь, размер, создан, изменён]. Сводка за сутки берёт свежие, учёт стоимости все
    logs = []
    for dirpath, _, names in os.walk(ROOT):
        for name in names:
            if name.endswith(".jsonl"):
                path = os.path.join(dirpath, name)
                try:
                    info = os.stat(path)
                except OSError:
                    continue
                logs.append((path, info.st_size, info.st_ctime, info.st_mtime))
    for path, _, born, mtime in logs:
        if mtime < now - DAY:
            continue
        seen_paths.add(path)
        st = files.setdefault(path, {"off": 0, "ev": [], "ids": [], "born": born})
        st["mtime"] = mtime
        try:
            read_new(path, st, keep_from)
        except OSError:
            continue
        st["ev"] = [e for e in st["ev"] if e[0] >= keep_from]
    for path in list(files):
        if path not in seen_paths:
            del files[path]

    sessions = {}
    today = {"units": 0, "tokens": 0, "out": 0, "models": {}}
    since_win = last30 = 0
    hours = [0] * 24
    win_buckets = [0] * 30  # окно 5 часов по 10 минут
    # Возобновлённая сессия копирует историю в новый файл: ответ считаем один раз,
    # за тем файлом, что создан раньше
    counted = set()
    spent = []  # [время, ед.] каждого ответа без повторов: для недельной калибровки
    for path, st in sorted(files.items(), key=lambda kv: kv[1].get("born", 0)):
        sid, kind = describe(path)
        s = sessions.setdefault(sid, {"id": sid, "agents": 0, "units": 0, "mtime": 0})
        s["mtime"] = max(s["mtime"], st["mtime"])
        if kind == "main":
            s["title"] = st.get("ctitle") or st.get("title")
            s["cwd"] = st.get("cwd")
            s["ctx"] = st.get("ctx", 0)
            s["last"] = st.get("last")
        elif now - st["mtime"] < RUNNING_SEC:
            s["agents"] += 1
        for ts, units, tokens, out, model, key in st["ev"]:
            if key in counted:
                continue
            counted.add(key)
            spent.append((ts, units))
            if ts >= midnight:
                today["units"] += units
                today["tokens"] += tokens
                today["out"] += out
                today["models"][model] = today["models"].get(model, 0) + units
                s["units"] += units
                hours[dt.datetime.fromtimestamp(ts).hour] += units
            if win_start and ts >= win_start:
                since_win += units
                win_buckets[min(29, int((ts - win_start) // 600))] += units
            if ts >= now - 1800:
                last30 += units

    week = week_forecast(cache, week_pct, week_reset, now) if week_pct is not None and week_reset else None
    day = None
    if per_week:
        ref = cache.get("calWeek") or DEFAULT_CAL_WEEK
        measured = week_cal(cache["week"]["points"], week_pct, now, spent, ref)
        if measured:
            cache["calWeek"] = measured
        cal = measured or ref
        # Бюджет дня: остаток недели поровну на дни до сброса; в последние сутки можно тратить весь остаток.
        # Если окно началось сегодня, вчерашнее ушло на прошлую неделю
        day_from = max(midnight, week_reset - WEEK)
        day_pct = sum(u for ts, u in spent if ts >= day_from) / cal
        left_days = max(1.0, (week_reset - day_from) / DAY)
        day = {"pct": round(day_pct, 1), "budget": round((100 - max(0.0, week_pct - day_pct)) / left_days, 1)}
    else:
        cal = cache.get("cal") or DEFAULT_CAL
        if win_pct and win_pct >= 5 and since_win > 0:
            cal = since_win / win_pct
            cache["cal"] = cal
    save_cache(cache)
    digits = 3 if per_week else 1

    # Те же копии истории дают две строки одной сессии: склеиваем по названию и папке
    apps = app_sessions()
    # На экране та сессия, в которую заходили последней: о ней уведомлять незачем
    on_screen = max(apps.values(), key=lambda a: a["focus"], default={}).get("id")
    merged = {}
    for s in sorted(sessions.values(), key=lambda s: s["mtime"]):
        if "last" not in s or not s.get("cwd"):
            continue
        s["app"] = apps.get(s["id"])
        s["sids"] = [s["id"]]
        key = (s.get("title"), s["cwd"])
        if key in merged:
            s["units"] += merged[key]["units"]
            s["agents"] += merged[key]["agents"]
            s["app"] = s["app"] or merged[key]["app"]
            s["sids"] += merged[key]["sids"]
        merged[key] = s
    titles = {cli: a["title"] for cli, a in apps.items() if a.get("title")}
    # Цена строки: все её копии вместе с агентами. Учёт дочитывает логи в пределах LEDGER_BUDGET секунд
    projects, priced = ledger(logs, now, midnight, titles, {sid for s in merged.values() for sid in s["sids"]})

    rows = []
    archived = set()
    for s in merged.values():
        idle = (now - s["mtime"]) / 60
        last = s["last"] or {}
        if idle * 60 < RUNNING_SEC or s["agents"]:
            status = "running"
        elif last.get("limit"):
            status = "limit"
        elif last.get("role") == "assistant" and last.get("stop") != "tool_use":
            status = "waiting"
        else:
            status = "stopped"
        if s["mtime"] < midnight and status != "running":
            continue
        ctx = s.get("ctx", 0)
        app = s["app"] or {}
        if app.get("archived"):
            archived.add(s["id"][:8])
        big = ctx >= BIG_CTX
        done_at = round((last.get("ts") or s["mtime"]) * 1000)
        bill = [priced[sid] for sid in s["sids"] if sid in priced]
        starts = [first for _, _, first in bill if first]
        rows.append({
            "id": s["id"][:8],
            "title": app.get("title") or s.get("title") or os.path.basename(s["cwd"]),
            "project": os.path.basename(s["cwd"].rstrip("\\/")),
            "link": app.get("link"),
            "note": (app.get("note") or None) if status in ("waiting", "limit") else None,
            "needs": status == "waiting" and bool(app.get("needs")),
            "doneAt": done_at,
            "seen": app.get("focus", 0) >= done_at or app.get("id") == on_screen,
            "status": status,
            "idleMin": round(idle),
            "ctx": ctx,
            "agents": s["agents"],
            "units": s["units"],
            # Вся сессия с первого сообщения по ценам API, $; None, пока учёт её не дочитал
            "usd": round(sum(usd or 0 for usd, _, _ in bill), 2) if bill else None,
            "tok": sum(tok or 0 for _, tok, _ in bill) if bill else None,
            "since": round(min(starts) * 1000) if starts else None,
            # Сколько процентов лимита съест следующий ответ, если кэш остынет или уже остыл
            "coldPct": round(ctx * W_CW1 / cal, digits) if idle >= COOLING_MIN and big else None,
            "coldInMin": max(1, round(COLD_MIN - idle)) if COOLING_MIN <= idle < COLD_MIN and big else None,
            "urgent": big and COLD_MIN - URGENT_MIN <= idle < COLD_MIN,
        })
    order = {"running": 0, "waiting": 1, "limit": 2, "stopped": 3}
    # Сначала те, что вот-вот остынут: ближайшая к остыванию первой
    rows.sort(key=lambda r: (0, -r["idleMin"]) if r["urgent"] else (1 + order[r["status"]], r["idleMin"]))

    # Последнее сообщение этой сессии: по нему пульт видит, остыл ли кэш после перерыва
    me = None
    for path, st in files.items():
        if self_id and os.path.basename(path) == self_id + ".jsonl":
            last_ts = (st.get("last") or {}).get("ts")
            me = {"id": self_id[:8], "lastTs": round(last_ts * 1000) if last_ts else None, "ctx": st.get("ctx", 0)}

    print(json.dumps({
        "at": round(now * 1000),
        "tzOffsetMin": round(dt.datetime.now().astimezone().utcoffset().total_seconds() / 60),
        "today": today,
        "todayPct": round(today["units"] / cal, 1),
        "sinceWindow": since_win,
        "rate30Pct": round(last30 / cal, 2),
        "hours": [round(u / cal, digits) for u in hours],
        "winStart": round(win_start * 1000) if win_start else None,
        "winBuckets": [round(u / cal, 2) for u in win_buckets] if win_start else [],
        "cal": round(cal),
        # От какого лимита считаны все проценты сводки; у недельного ещё сегодняшний расход и бюджет дня
        "limitKind": "seven_day" if per_week else "five_hour",
        "day": day,
        "agents": sum(r["agents"] for r in rows),
        "self": me,
        "week": week,
        "appInFront": app_in_front(),
        # Архивные не ждут ответа, но их расход остаётся в итогах и лидерах
        "sessions": [r for r in rows if r["id"] not in archived][:12],
        "top": sorted(
            ({"title": r["title"], "pct": round(r["units"] / cal, digits)} for r in rows if r["units"]),
            key=lambda r: -r["pct"],
        )[:3],
        # Деньги и скиллы по папкам проектов за всё время, 30 дней и сегодня
        "projects": projects,
    }, ensure_ascii=True))


if __name__ == "__main__":
    main()
