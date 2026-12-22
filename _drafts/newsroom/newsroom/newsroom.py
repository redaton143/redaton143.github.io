import os, re, json, base64, datetime, requests
import feedparser, trafilatura, anthropic

client = anthropic.Anthropic()

# ---------- CONFIG (change via env vars in the workflow) ----------
MIN_IMPORTANCE = int(os.environ.get("MIN_IMPORTANCE", "8"))
DAILY_LIMIT = int(os.environ.get("DAILY_LIMIT", "10"))
AUTO_PUBLISH = os.environ.get("AUTO_PUBLISH", "false").lower() == "true"
AUDIENCE = os.environ.get(
    "AUDIENCE",
    "readers interested in the Middle East, North Africa (especially Morocco) and major world events")

HERE = os.path.dirname(__file__)
with open(os.path.join(HERE, "feeds.txt"), encoding="utf-8") as f:
    FEEDS = [l.strip() for l in f if l.strip() and not l.startswith("#")]

# ---------- PUBLISHER (the only host-specific part) ----------
class GitHubPublisher:
    def __init__(self):
        self.repo = os.environ["GITHUB_REPOSITORY"]
        self.headers = {"Authorization": f"Bearer {os.environ['PUBLISH_TOKEN']}",
                        "Accept": "application/vnd.github+json"}

    def _list(self, folder):
        r = requests.get(f"https://api.github.com/repos/{self.repo}/contents/{folder}",
                         headers=self.headers)
        return r.json() if r.status_code == 200 else []

    def count_today(self):
        today = datetime.date.today().isoformat()
        return sum(1 for folder in ("_posts", "_drafts")
                   for i in self._list(folder) if i["name"].startswith(today))

    def recent_titles(self):
        titles = []
        for folder in ("_posts", "_drafts"):
            for i in self._list(folder):
                name = re.sub(r"^\d{4}-\d{2}-\d{2}-", "", i["name"]).removesuffix(".md")
                titles.append(name.replace("-", " "))
        return titles[-60:]

    def publish(self, edited, ready, importance):
        slug = re.sub(r"[^a-z0-9]+", "-", edited["headline"].lower()).strip("-")[:60]
        today = datetime.date.today().isoformat()
        folder = "_posts" if (ready and AUTO_PUBLISH) else "_drafts"
        path = f"{folder}/{today}-{slug}.md"
        tags = [t.strip() for t in edited["tags"].split(",")]
        front = ("---\nlayout: post\n"
                 f"title: {json.dumps(edited['headline'])}\n"
                 f"date: {today}\n"
                 f"description: {json.dumps(edited['summary'])}\n"
                 f"tags: {json.dumps(tags)}\n"
                 f"importance: {importance}\n"
                 f"needs_review: {str(not ready).lower()}\n---\n\n")
        content = front + edited["body"]
        r = requests.put(
            f"https://api.github.com/repos/{self.repo}/contents/{path}", headers=self.headers,
            json={"message": f"Add article: {edited['headline']}",
                  "content": base64.b64encode(content.encode()).decode()})
        print("GitHub:", r.status_code, "->", path)
        if r.status_code not in (200, 201):
            print(r.text)
            raise SystemExit(1)

PUB = GitHubPublisher()

# ---------- HELPERS ----------
def ask(model, system, user, max_tokens=1500):
    r = client.messages.create(model=model, max_tokens=max_tokens, system=system,
                               messages=[{"role": "user", "content": user}])
    return "".join(b.text for b in r.content if b.type == "text")

def parse_json(raw):
    return json.loads(re.sub(r"```json|```", "", raw).strip())

def tag(name, text):
    m = re.search(rf"<{name}>(.*?)</{name}>", text, re.S)
    return m.group(1).strip() if m else None

# ---------- SCOUT (scores importance) ----------
SCOUT_PROMPT = f"""You are the news desk's scout for {AUDIENCE}.
From the ITEMS, find the single most important story covered by at least two
different sources that is NOT in the ALREADY COVERED list.
Score its importance from 1 to 10:
10 = historic or world-changing (major war escalation, head-of-state change, catastrophic disaster)
8-9 = major international or regional development with large human, political or economic impact
5-7 = notable but routine, or narrowly relevant
1-4 = minor, soft news, entertainment
Be strict: most days have few or no stories above 7.
Reply with JSON only, no backticks:
{{"topic": "short description", "importance": 7, "reason": "one sentence", "urls": ["link1", "link2"]}}
Use only links from the items. If there is no new suitable story, reply
{{"topic": null, "importance": 0, "reason": "", "urls": []}}."""

def scout(covered):
    lines = []
    for url in FEEDS:
        feed = feedparser.parse(url)
        source = feed.feed.get("title", url)
        for e in feed.entries[:5]:
            lines.append(f"- [{source}] {e.title}\n  {e.get('summary', '')[:300]}\n  {e.link}")
    user = "ALREADY COVERED:\n" + "\n".join(covered) + "\n\nITEMS:\n" + "\n".join(lines)
    for _ in range(2):
        try:
            return parse_json(ask("claude-haiku-5-5", SCOUT_PROMPT, user, 1500))
        except json.JSONDecodeError:
            pass
    raise SystemExit("Scout returned invalid JSON twice.")

# ---------- REPORTER ----------
REPORTER_PROMPT = """You are a news reporter. Write an original article of about
400 words in your own words, using only facts present in the sources provided.
Never copy phrasing. Attribute contested claims to their source ('according to X')
and say so when sources disagree. Give a headline, then the article, then a
'Sources' list with the links. If the sources don't support a claim, leave it out."""

def gather_sources(pick):
    out = []
    for url in pick["urls"]:
        html = trafilatura.fetch_url(url)
        text = trafilatura.extract(html) if html else None
        if text:
            out.append(f"SOURCE: {url}\n{text[:5000]}")
        else:
            print("Could not fetch:", url)
    return "\n\n".join(out)

def write_article(sources, feedback=None):
    user = sources
    if feedback:
        user += f"\n\nA fact-checker flagged these problems in your previous draft. Fix them:\n{feedback}"
    return ask("claude-sonnet-5-5", REPORTER_PROMPT, user, 2000)

# ---------- FACT-CHECKER ----------
CHECKER_PROMPT = """You are a strict fact-checker. You receive SOURCES and an
ARTICLE. Check every factual claim (names, numbers, dates, quotes, causes) against
the sources only. Reply with JSON only, no backticks:
{"verdict": "pass" or "fail",
 "issues": [{"claim": "...", "problem": "unsupported | contradicted | overstated"}]}
Use "fail" if any claim is unsupported or contradicted by the sources."""

def fact_check(sources, article):
    raw = ask("claude-opus-5-5", CHECKER_PROMPT,
              f"SOURCES:\n{sources}\n\nARTICLE:\n{article}", 1500)
    try:
        return parse_json(raw)
    except json.JSONDecodeError:
        return {"verdict": "fail", "issues": []}

# ---------- EDITOR ----------
STYLE_GUIDE = """- Neutral, factual tone; no sensationalism or opinion.
- Clear lead paragraph answering who, what, when, where.
- Short paragraphs (2-3 sentences).
- Headline under 80 characters, no clickbait.
- Write in English, plain language."""

EDITOR_PROMPT = f"""You are the editor of a news website. Improve the headline,
lead, structure, clarity and flow of this fact-checked article, following this style guide:
{STYLE_GUIDE}

Strict rules: do NOT add, remove or change any fact, number, name, date or claim.
Never add information from your own knowledge. Keep the Sources list.

Reply in exactly this format:
<headline>...</headline>
<summary>one or two sentences, max 200 characters</summary>
<tags>3 to 5 comma-separated tags</tags>
<body>
the full article in Markdown, without the headline, ending with the Sources list
</body>"""

def editor(article):
    raw = ask("claude-sonnet-5-5", EDITOR_PROMPT, article, 2500)
    return {k: tag(k, raw) for k in ["headline", "summary", "tags", "body"]}

# ---------- MAIN ----------
def main():
    done = PUB.count_today()
    if done >= DAILY_LIMIT:
        return print(f"Daily limit reached ({done}/{DAILY_LIMIT}).")

    pick = scout(PUB.recent_titles())
    importance = pick.get("importance") or 0
    print(f"Scout: {pick.get('topic')} | importance {importance} | {pick.get('reason')}")
    if not pick.get("urls") or importance < MIN_IMPORTANCE:
        return print("Nothing important enough right now.")

    sources = gather_sources(pick)
    if not sources:
        return print("No sources could be fetched.")

    article = write_article(sources)
    report = fact_check(sources, article)
    if report["verdict"] == "fail":
        feedback = "\n".join(f"- {i['claim']} ({i['problem']})" for i in report.get("issues", []))
        article = write_article(sources, feedback)
        report = fact_check(sources, article)
    print("Fact-check:", report["verdict"])

    edited = editor(article)
    if not all(edited.values()):
        raise SystemExit("Editor output was malformed.")
    recheck = fact_check(sources, f"# {edited['headline']}\n\n{edited['body']}")
    print("Post-edit fact-check:", recheck["verdict"])

    ready = report["verdict"] == "pass" and recheck["verdict"] == "pass"
    PUB.publish(edited, ready, importance)

main()
