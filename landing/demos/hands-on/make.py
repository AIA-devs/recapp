import copy
import json
import sys

src = json.load(open("landing/demos/support-inbox/show.json"))
base = {k: src[k] for k in ["language", "requests", "knowledge", "product", "brief"]}
table = copy.deepcopy(src["points"][1])
table["visual"]["steps"] = table["visual"]["steps"][:3]
table["beats"] = [table["beats"][1], table["beats"][2], table["beats"][3], table["beats"][4]]
flow = copy.deepcopy(src["points"][5]["visual"])
flow["steps"] = [flow["steps"][i] for i in (0, 1, 2, 4)]
flow["steps"][1]["callout"] = [{"at": "list", "text": "All the sorting happens here. Click to go inside"}]

INTRO = [
    "This is recapp. When an AI coding agent finishes a big job, it shows you what it built: by voice, on the real app.",
    "It's for founders, designers and developers who hand big jobs to Claude Code, and get back pages of text nobody reads.",
]
PAGE = "You opened that yourself. It's the real app, and it's yours to click any time. I'll take Priya's ticket from here."
ASK = "Good question. Nadia's refund is overdue: it's urgent, we promise an answer within an hour, and she has waited a day. Broken promises go on top."
ASK_SELF = "Here's the answer: it's overdue. Nadia's refund is urgent, and she has waited a day for a reply."
OPEN = "That's it, you're inside. Four steps run here every time you open the inbox."
CHANGE = "Noted. It's on your list of changes, on the right. In your own project, it goes straight to the agent that built this, with the whole context."
DIAGRAM = [
    {"say": "When a picture says it better, I draw one."},
    {"show": 0, "text": "Here's what happens behind the screen when you open the inbox."},
    {"show": 1, "text": "All the sorting happens in this one box."},
]
ROW = "a.ticket-row, a.ticket-row .overdue-badge"
OFFLINE = "That one needs the full agent, and this demo page doesn't run it. In your own project, I answer anything, from the whole thread. Try the suggested question."
MATCH = ["top", "first", "overdue", "nadia", "refund", "sort", "urgent", "late", "wait", "1038", "priority", "above"]
TRIED = {
    "page": "Yes, that's the real app. Click around as much as you like.",
    "open": "You went inside a diagram. Any box with a corner mark opens.",
    "ask": "Good question. I answer from the whole thread, and I show it on the app.",
    "change": "Noted. In your own project, that goes to the agent that built this.",
}
DIAGRAM_END = {"show": 3, "text": "This step spots broken promises: urgent tickets get an hour, high ones four hours, normal ones a day."}


def turn(expect, hint, wait, reacts, quiet, **more):
    value = {"expect": expect, "hint": hint, "wait": wait, "skip": 1, "reacts": reacts, **more}
    if quiet:
        value["quiet"] = True
        value.pop("auto", None)
    return value


def show(waits, quiet, hands):
    points = [{"title": "What recapp is", "intro": True, "beats": [{"say": line} for line in INTRO]}]
    app = [
        {"goto": "/", "text": "Here's what it built: a support inbox for a coffee company."},
        {"say": "This is the real app, running in your browser. Not a video. Click any ticket. Go on.", "turn": turn("page", "Click any ticket in the inbox", waits[0], PAGE, quiet, place="/tickets/", mark="a.ticket-row")},
        {"click": {"role": "link", "name": "#1054 Charged twice for my November box"}, "text": "I'll open one for you: Priya's."},
        {"say": "Stop me any time, by voice or by typing. Ask why something works, ask me to show you something, or ask for a change.", "mic": True},
        {"say": "She was charged twice, and nobody has it. I'll give it to Maya: that's you."},
        {"select": {"label": "Assignee"}, "value": "maya", "text": "I assign it to Maya."},
        {"click": {"role": "link", "name": "Back to inbox"}, "text": "Back to the inbox,"},
        {"hover": {"css": ".overdue-badge"}, "text": "Look at the top row.", "mark": ROW},
        {"say": "Broken promises come first, with how long the customer has waited.", "mark": ROW},
        {"say": "Now ask me something. Press the microphone, or type: why is this ticket on top?", "turn": turn("ask", "Ask me why this ticket is on top", waits[1], ASK, quiet, question="Why is this ticket on top?", match=MATCH, mark=ROW)},
        {"say": ASK_SELF, "mark": ROW},
    ]
    points.append({"title": "Your turn: the real app", "beats": app})
    diagram = copy.deepcopy(DIAGRAM) + [
        {"say": "Diagrams open, too. Click the box to go inside.", "turn": turn("open", "Click the highlighted box to go inside", waits[2], OPEN, quiet, node="list")},
        {"show": 2, "text": "I'll open it. Inside, four steps run every time you open the inbox."},
        copy.deepcopy(DIAGRAM_END),
    ]
    points.append({"title": "Your turn: the diagram", "visual": copy.deepcopy(flow), "beats": diagram})
    last = [
        {"say": "Last thing. Tell me what you'd change in this inbox. Say it, or type it.", "turn": turn("change", "Tell me what you would change", waits[3], CHANGE, quiet, question="Make the overdue badge orange", auto=True)},
        {"say": "For example: make the overdue badge orange. I'd note it, and hand it to the agent that built this."},
    ]
    points.append({"title": "Your turn: a change", "beats": last + [{"say": "That's recapp.", "outro": True}]})
    out = dict(base)
    out["hands"] = {**hands, "offline": OFFLINE}
    out["points"] = points
    return out


def short_show():
    points = [{"title": "What recapp is", "intro": True, "beats": [{"say": line} for line in INTRO]}]
    points.append({"title": "The real app", "beats": [
        {"goto": "/", "text": "Here's what it built: a support inbox for a coffee company."},
        {"say": "This is the real app, running in your browser. Not a video. You get your turn in a minute."},
        {"click": {"role": "link", "name": "#1054 Charged twice for my November box"}, "text": "Here's Priya's ticket."},
        {"say": "She was charged twice, and nobody has it. I'll give it to Maya: that's you."},
        {"select": {"label": "Assignee"}, "value": "maya", "text": "I assign it to Maya."},
        {"click": {"role": "link", "name": "Back to inbox"}, "text": "Back to the inbox,"},
        {"hover": {"css": ".overdue-badge"}, "text": "Look at the top row.", "mark": ROW},
        {"say": "Broken promises come first, with how long the customer has waited.", "mark": ROW},
    ]})
    points.append({"title": "How it works inside", "visual": copy.deepcopy(flow), "beats": copy.deepcopy(DIAGRAM) + [
        {"show": 2, "text": "Inside, four steps run every time you open the inbox. Diagrams open for you too."},
        copy.deepcopy(DIAGRAM_END),
    ]})
    points.append({"title": "Your turn", "beats": [
        {"goto": "/", "text": "Back to your inbox."},
        {"say": "Your turn. Everything here is live: click the app, ask me anything, or tell me what you'd change.", "turn": {"expect": "ask", "free": True, "hint": "Try any of these", "wait": 45000, "skip": 0, "reacts": ASK, "question": "Why is this ticket on top?", "match": MATCH, "change": "Make the overdue badge orange", "mark": "a.ticket-row"}},
        {"say": "That's recapp.", "outro": True},
    ]})
    out = dict(base)
    out["hands"] = {"signs": True, "checklist": ["page", "open", "ask", "change"], "tried": {**TRIED, "change": CHANGE}, "offline": OFFLINE}
    out["points"] = points
    return out


variants = {
    "a": show([8000, 6000, 6000, 6000], False, {"signs": True}),
    "b": show([2000, 2000, 2000, 2000], True, {"signs": True}),
    "c": show([2000, 2000, 2000, 2000], True, {"signs": True, "checklist": ["page", "open", "ask", "change"], "tried": TRIED}),
    "d": short_show(),
}
for name, value in variants.items():
    json.dump(value, open(f"landing/demos/hands-on/{name}.json", "w"), indent=2)
    print(name, "ok")
