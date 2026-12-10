"""Emails people who pressed "Alert me" when their lake's safety status gets WORSE.

    Safe -> Caution, Safe -> Danger or Caution -> Danger  = one email.
    Getting better, or staying the same                    = no email.

Run:
    python pipeline/send_alerts.py --dry-run          # only shows who WOULD get an email
    python pipeline/send_alerts.py --test you@x.com   # sends one sample email to check the setup
    python pipeline/send_alerts.py                    # sends the real alerts

run_all.py calls this at the end (when email settings are filled in), and the GitHub
workflow .github/workflows/lake-alerts.yml runs it every day by itself.

Needs in pipeline/.env (see .env.example):
    SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   (already there for the pipeline)
    SMTP_USER, SMTP_PASSWORD                  (e.g. a Gmail address + its 16-letter App Password)
"""
import argparse
import json
import os
import smtplib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from email.message import EmailMessage
from email.utils import formataddr

from common import load_env, need

load_env()

RANK = {"safe": 0, "caution": 1, "danger": 2}
# Same mapping as src/lib/safety.ts
SAFETY = {"Good": "safe", "Fair": "caution", "Poor": "danger"}

LABEL = {
    "safe": {"en": "Safe", "hi": "सुरक्षित", "kn": "ಸುರಕ್ಷಿತ"},
    "caution": {"en": "Caution", "hi": "सावधान", "kn": "ಎಚ್ಚರಿಕೆ"},
    "danger": {"en": "Danger", "hi": "खतरा", "kn": "ಅಪಾಯ"},
}

SUBJECT = {
    "en": "LakeWatch alert: {lake} is now {status}",
    "hi": "LakeWatch अलर्ट: {lake} की स्थिति अब {status}",
    "kn": "LakeWatch ಎಚ್ಚರಿಕೆ: {lake} ಈಗ {status} ಸ್ಥಿತಿಯಲ್ಲಿದೆ",
}

INTRO = {
    "en": "The satellite check for {lake} ({locality}) shows its condition has got worse: {old} → {new}.",
    "hi": "{lake} ({locality}) की सैटेलाइट जाँच में हालत बिगड़ी है: {old} → {new}।",
    "kn": "{lake} ({locality}) ಕೆರೆಯ ಉಪಗ್ರಹ ಪರಿಶೀಲನೆಯಲ್ಲಿ ಸ್ಥಿತಿ ಹದಗೆಟ್ಟಿದೆ: {old} → {new}.",
}

TIPS = {
    "danger": {
        "en": [
            "Do not swim, bathe or wash clothes in this water.",
            "Do not eat fish caught from this lake.",
            "Do not let pets or cattle drink this water; keep children away from the edge.",
            "Keep away from white foam or a bad smell.",
        ],
        "hi": [
            "इस पानी में न नहाएँ, न तैरें और न कपड़े धोएँ।",
            "इस झील की मछली न खाएँ।",
            "पालतू जानवरों और मवेशियों को यह पानी न पीने दें; बच्चों को किनारे से दूर रखें।",
            "सफ़ेद झाग या बदबू से दूर रहें।",
        ],
        "kn": [
            "ಈ ನೀರಿನಲ್ಲಿ ಈಜಬೇಡಿ, ಸ್ನಾನ ಮಾಡಬೇಡಿ ಅಥವಾ ಬಟ್ಟೆ ತೊಳೆಯಬೇಡಿ.",
            "ಈ ಕೆರೆಯ ಮೀನನ್ನು ತಿನ್ನಬೇಡಿ.",
            "ಸಾಕುಪ್ರಾಣಿಗಳು ಮತ್ತು ಜಾನುವಾರುಗಳಿಗೆ ಈ ನೀರು ಕುಡಿಯಲು ಬಿಡಬೇಡಿ; ಮಕ್ಕಳನ್ನು ಅಂಚಿನಿಂದ ದೂರವಿಡಿ.",
            "ಬಿಳಿ ನೊರೆ ಅಥವಾ ಕೆಟ್ಟ ವಾಸನೆಯಿಂದ ದೂರವಿರಿ.",
        ],
    },
    "caution": {
        "en": [
            "Avoid touching the water. Wash your hands if you do.",
            "Avoid eating fish from this lake.",
            "Do not let pets or cattle drink this water.",
        ],
        "hi": [
            "पानी को छूने से बचें। छू लें तो हाथ धो लें।",
            "इस झील की मछली खाने से बचें।",
            "पालतू जानवरों और मवेशियों को यह पानी न पीने दें।",
        ],
        "kn": [
            "ನೀರನ್ನು ಮುಟ್ಟಬೇಡಿ. ಮುಟ್ಟಿದರೆ ಕೈ ತೊಳೆಯಿರಿ.",
            "ಈ ಕೆರೆಯ ಮೀನು ತಿನ್ನುವುದನ್ನು ತಪ್ಪಿಸಿ.",
            "ಸಾಕುಪ್ರಾಣಿಗಳು ಮತ್ತು ಜಾನುವಾರುಗಳಿಗೆ ಈ ನೀರು ಕುಡಿಯಲು ಬಿಡಬೇಡಿ.",
        ],
    },
}

TEXT = {
    "tips": {"en": "What this means for you:", "hi": "आपके लिए इसका मतलब:", "kn": "ನಿಮಗೆ ಇದರ ಅರ್ಥ:"},
    "see": {"en": "See the lake on the map:", "hi": "झील को मैप पर देखें:", "kn": "ಕೆರೆಯನ್ನು ನಕ್ಷೆಯಲ್ಲಿ ನೋಡಿ:"},
    "note": {
        "en": "This is an estimate from satellite images, not a lab test.",
        "hi": "यह सैटेलाइट तस्वीरों पर आधारित अंदाज़ा है, लैब टेस्ट नहीं।",
        "kn": "ಇದು ಉಪಗ್ರಹ ಚಿತ್ರಗಳ ಆಧಾರಿತ ಅಂದಾಜು, ಪ್ರಯೋಗಾಲಯ ಪರೀಕ್ಷೆಯಲ್ಲ.",
    },
    "stop": {
        "en": "Don't want these emails? Unsubscribe:",
        "hi": "ये ईमेल नहीं चाहिए? यहाँ से बंद करें:",
        "kn": "ಈ ಇಮೇಲ್‌ಗಳು ಬೇಡವೇ? ಇಲ್ಲಿ ನಿಲ್ಲಿಸಿ:",
    },
}


def build_email(lake, old, new, lang, token, site):
    lang = lang if lang in ("en", "hi", "kn") else "en"
    lake_url = f"{site}/?lake={urllib.parse.quote(lake['id'])}"
    stop_url = f"{site}/unsubscribe?token={token}"
    subject = SUBJECT[lang].format(lake=lake["name"], status=LABEL[new][lang])
    lines = [
        INTRO[lang].format(lake=lake["name"], locality=lake["locality"], old=LABEL[old][lang], new=LABEL[new][lang]),
        "",
        TEXT["tips"][lang],
        *[f"  • {t}" for t in TIPS.get(new, {}).get(lang, [])],
        "",
        f"{TEXT['see'][lang]} {lake_url}",
        "",
        TEXT["note"][lang],
        "",
        "— LakeWatch Bengaluru",
        "",
        f"{TEXT['stop'][lang]} {stop_url}",
    ]
    return subject, "\n".join(lines), stop_url


def rest(url, key, method, path, body=None):
    headers = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{url}/rest/v1/{path}", data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            text = r.read().decode()
            return json.loads(text) if text else None
    except urllib.error.HTTPError as e:
        raise SystemExit(f"Supabase said {e.code} for {method} {path}: {e.read().decode()}")


class Mailer:
    """Sends through any SMTP server (Gmail with an App Password works for small numbers)."""

    def __init__(self):
        self.host = os.environ.get("SMTP_HOST", "smtp.gmail.com")
        self.port = int(os.environ.get("SMTP_PORT", "587"))
        self.user = need("SMTP_USER", "Add SMTP_USER=your.alert.address@gmail.com to pipeline/.env")
        self.password = need("SMTP_PASSWORD", "Add SMTP_PASSWORD=<16-letter Gmail App Password> to pipeline/.env")
        self.sender = os.environ.get("ALERT_FROM", self.user)
        self.smtp = None

    def __enter__(self):
        self.smtp = smtplib.SMTP(self.host, self.port, timeout=60)
        self.smtp.starttls()
        self.smtp.login(self.user, self.password)
        return self

    def __exit__(self, *exc):
        if self.smtp:
            self.smtp.quit()

    def send(self, to, subject, body, unsubscribe_url):
        msg = EmailMessage()
        msg["From"] = formataddr(("LakeWatch Bengaluru", self.sender))
        msg["To"] = to
        msg["Subject"] = subject
        msg["List-Unsubscribe"] = f"<{unsubscribe_url}>"
        msg.set_content(body)
        self.smtp.send_message(msg)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--dry-run", action="store_true", help="show who would get an email; send and change nothing")
    parser.add_argument("--test", metavar="EMAIL", help="send one sample 'danger' email to this address and stop")
    args = parser.parse_args()

    site = os.environ.get("SITE_URL", "https://lakewatch-iota.vercel.app").rstrip("/")

    if args.test:
        sample = {"id": "bellandur", "name": "Bellandur Lake", "locality": "Bellandur"}
        subject, body, stop = build_email(sample, "caution", "danger", "en", "test-only", site)
        with Mailer() as mailer:
            mailer.send(args.test, "[TEST] " + subject, body, stop)
        print(f"Sample email sent to {args.test}. Check the inbox (and the spam folder).")
        return

    url = need("SUPABASE_URL", "Add SUPABASE_URL to pipeline/.env").rstrip("/")
    key = need("SUPABASE_SERVICE_ROLE_KEY", "Add SUPABASE_SERVICE_ROLE_KEY to pipeline/.env")

    lakes = {l["id"]: l for l in rest(url, key, "GET", "lakes?select=id,name,locality,condition&hidden=eq.false")}
    signups = rest(
        url, key, "GET",
        "lake_alert_signups?select=id,lake_id,email,lang,status_at_signup,last_alerted_status,unsubscribe_token",
    )

    to_send, quiet_updates = [], []
    for s in signups:
        lake = lakes.get(s["lake_id"])
        if not lake or lake.get("condition") not in SAFETY:
            continue
        now = SAFETY[lake["condition"]]
        before = s.get("last_alerted_status") or s.get("status_at_signup")
        if before is None or RANK[now] < RANK[before]:
            # First look, or the lake got better: remember the new level without emailing,
            # so a later drop from here sends an alert.
            quiet_updates.append((s, now))
        elif RANK[now] > RANK[before]:
            to_send.append((s, lake, before, now))

    print(f"{len(signups)} sign-ups, {len(to_send)} to email, {len(quiet_updates)} quiet updates.")
    if args.dry_run:
        for s, lake, before, now in to_send:
            print(f"  would email {s['email']}: {lake['name']} {before} -> {now} ({s['lang']})")
        print("Dry run: nothing sent or changed.")
        return

    stamp = datetime.now(timezone.utc).isoformat()
    for s, now in quiet_updates:
        rest(url, key, "PATCH", f"lake_alert_signups?id=eq.{s['id']}", {"last_alerted_status": now})

    if not to_send:
        return
    sent = failed = 0
    with Mailer() as mailer:
        for s, lake, before, now in to_send:
            subject, body, stop = build_email(lake, before, now, s["lang"], s["unsubscribe_token"], site)
            try:
                mailer.send(s["email"], subject, body, stop)
            except smtplib.SMTPException as e:
                failed += 1
                print(f"  could not email {s['email']}: {e}", file=sys.stderr)
                continue
            rest(url, key, "PATCH", f"lake_alert_signups?id=eq.{s['id']}", {"last_alerted_status": now, "last_alerted_at": stamp})
            sent += 1
            time.sleep(1)  # be gentle with the mail server
    print(f"Sent {sent} alert emails" + (f", {failed} failed." if failed else "."))


if __name__ == "__main__":
    main()
