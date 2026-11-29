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
flow["steps"][1]["callout"] = [{"at": "list", "text": "All the work happens here. Click to go inside"}]

INTRO = [
    "You gave Claude Code, an AI coding agent, a big job. An hour later it answered with pages of text that nobody reads.",
    "recapp turns that into this: the agent that did the work walks you through it, by voice, on the real app. And you can talk back.",
    "Here, it built new features for a coffee company's support inbox.",
]
PAGE = "You opened that yourself. It's the real app, and it's yours to click any time. I'll take Priya's ticket from here."
ASK = "Because it's overdue. Nadia's refund is urgent, and she has waited a day for a reply. The server sorts broken promises to the top."
OPEN = "That's it, you're inside. Four steps run here on every request."
CHANGE = "Noted. It's in your list of changes. In your own project, it goes straight to the agent that built this, which still has the whole context."


def turn(expect, hint, wait, reacts, quiet, **more):
    value = {"expect": expect, "hint": hint, "wait": wait, "skip": 1, "reacts": reacts, **more}
    if quiet:
        value["quiet"] = True
    return value


def show(waits, quiet, hands, short=False, free=None):
    points = [{"title": "What recapp is", "intro": True, "beats": [{"say": line} for line in INTRO]}]
    if not short:
        points.append(copy.deepcopy(table))
    app = [
        {"goto": "/", "text": "Here's your inbox."},
        {"say": "This is the real app, running in your browser. Not a video. Click any ticket. Go on.", "turn": turn("page", "Click any ticket in the inbox", waits[0], PAGE, quiet, place="/tickets/", mark="a.ticket-row")},
        {"click": {"role": "link", "name": "#1054 Charged twice for my November box"}, "text": "I'll open one for you: Priya's."},
        {"say": "She was charged twice, and nobody has it. Give it to Maya: that's you."},
        {"select": {"label": "Assignee"}, "value": "maya", "text": "I assign it to Maya."},
        {"click": {"role": "link", "name": "Back to inbox"}, "text": "Back to the inbox,"},
        {"hover": {"css": ".overdue-badge"}, "text": "Look at the top row."},
        {"say": "Broken promises come first, with how long the customer has waited."},
        {"say": "Now ask me something. Press the microphone, or type: why is this ticket on top?", "turn": turn("ask", "Ask me why this ticket is on top", waits[1], ASK, quiet, question="Why is this ticket on top?")},
        {"say": ASK},
    ]
    points.append({"title": "Your turn: the real app", "beats": app})
    diagram = [
        {"say": "When a picture says it better, I draw one."},
        {"show": 0, "text": "Each filter change is one request, and the server reads the tickets fresh from its file."},
        {"show": 1, "text": "All the work happens in the list endpoint. Let's look inside."},
        {"say": "Diagrams open, too. Click the box to go inside.", "turn": turn("open", "Click the highlighted box to go inside", waits[2], OPEN, quiet, node="list")},
        {"show": 2, "text": "I'll open it. Four steps run inside, on every request."},
        {"show": 3, "text": "Overdue is worked out on every request, never stored: open, the customer wrote last, and waiting past the limit for its priority."},
    ]
    points.append({"title": "Your turn: the diagram", "visual": copy.deepcopy(flow), "beats": diagram})
    last = [
        {"say": "Last thing. Tell me what you'd change in this inbox. Say it, or type it.", "turn": turn("change", "Tell me what you would change", waits[3], CHANGE, quiet, question="Make the overdue badge orange")},
        {"say": "For example: make the overdue badge orange. I'd note it, and hand it to the agent that built this."},
    ]
    if free:
        last = free
    points.append({"title": "Your turn: a change" if not free else "Your turn", "beats": last + [{"say": "That's recapp.", "outro": True}]})
    out = dict(base)
    out["hands"] = hands
    out["points"] = points
    return out


TRIED = {
    "page": "Yes, that's the real app. Click around as much as you like.",
    "open": "You went inside a diagram. Any box with a corner mark opens.",
    "ask": "Good question. I answer from the whole thread, and I show it on the app.",
    "change": "Noted. In your own project, that goes to the agent that built this.",
}

def short_show():
    points = [{"title": "What recapp is", "intro": True, "beats": [{"say": line} for line in INTRO]}]
    points.append({"title": "The real app", "beats": [
        {"goto": "/", "text": "Here's your inbox."},
        {"say": "This is the real app, running in your browser. Not a video. You get your turn in a minute."},
        {"click": {"role": "link", "name": "#1054 Charged twice for my November box"}, "text": "Here's Priya's ticket."},
        {"say": "She was charged twice, and nobody has it. Give it to Maya: that's you."},
        {"select": {"label": "Assignee"}, "value": "maya", "text": "I assign it to Maya."},
        {"click": {"role": "link", "name": "Back to inbox"}, "text": "Back to the inbox,"},
        {"hover": {"css": ".overdue-badge"}, "text": "Look at the top row."},
        {"say": "Broken promises come first, with how long the customer has waited."},
    ]})
    points.append({"title": "How the server does it", "visual": copy.deepcopy(flow), "beats": [
        {"say": "When a picture says it better, I draw one."},
        {"show": 0, "text": "Each filter change is one request, and the server reads the tickets fresh from its file."},
        {"show": 1, "text": "All the work happens in the list endpoint. Let's look inside."},
        {"show": 2, "text": "Inside, four steps run on every request. Diagrams open for you too."},
        {"show": 3, "text": "Overdue is worked out on every request, never stored: open, the customer wrote last, and waiting past the limit for its priority."},
    ]})
    points.append({"title": "Your turn", "beats": [
        {"goto": "/", "text": "Back to your inbox."},
        {"say": "Your turn. Everything here is live: click the app, ask me anything, or tell me what you'd change.", "turn": {"expect": "ask", "free": True, "hint": "Try any of these", "wait": 45000, "skip": 0, "reacts": ASK, "question": "Why is this ticket on top?", "change": "Make the overdue badge orange", "mark": "a.ticket-row"}},
        {"say": "That's recapp.", "outro": True},
    ]})
    out = dict(base)
    out["hands"] = {"signs": True, "checklist": ["page", "open", "ask", "change"], "tried": {**TRIED, "change": CHANGE}}
    out["points"] = points
    return out


variants = {
    "a": show([8000, 9000, 7000, 9000], False, {"signs": True}),
    "b": show([2000, 2000, 2000, 2000], True, {"signs": True}),
    "c": show([2000, 2000, 2000, 2000], True, {"signs": True, "checklist": ["page", "open", "ask", "change"], "tried": TRIED}),
    "d": short_show(),
}
for name, value in variants.items():
    json.dump(value, open(f"landing/demos/hands-on/{name}.json", "w"), indent=2)
    print(name, "ok")
