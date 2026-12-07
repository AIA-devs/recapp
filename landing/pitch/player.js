(function() {
	function typing(target) {
		const probe = target;
		if (!probe || typeof probe.tagName !== "string") return false;
		if (probe.isContentEditable) return true;
		const tag = probe.tagName;
		return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
	}
	function pressable(target) {
		const probe = target;
		if (!probe || typeof probe.closest !== "function") return false;
		return probe.closest.call(probe, "a[href], button") !== null;
	}
	function focusQuietly(target) {
		try {
			target.focus({ preventScroll: true });
		} catch {}
	}
	function start() {
		const demo = ((window.RECAPP_PITCH || {}).steps || []).filter(function(step) {
			return step && step.demo;
		})[0];
		const recapId = demo && demo.demo && /^[0-9a-f]{8}$/.test(demo.demo) ? demo.demo : null;
		const origin = window.location.origin;
		const frame = document.getElementById("recapp-player");
		const player = document.getElementById("player");
		const deck = document.getElementById("deck");
		let frameLoaded = false;
		let onFrameLoad = [];
		let active = false;
		let timers = [];
		if (!recapId || !frame || !player) return;
		const recap = recapId;
		const embed = frame;
		const stand = player;
		function load() {
			frameLoaded = false;
			embed.src = origin + "/r/" + encodeURIComponent(recap) + "?embed=landing&outro=plain";
		}
		function deckKeys() {
			return window.RecappDeck || null;
		}
		function stopTimers() {
			timers.forEach(clearTimeout);
			timers = [];
		}
		embed.addEventListener("load", function() {
			frameLoaded = true;
			try {
				const inner = embed.contentWindow;
				inner.addEventListener("keydown", function(event) {
					const keys = deckKeys();
					if (keys && keys.key(event)) {
						event.preventDefault();
						event.stopImmediatePropagation();
					}
				}, true);
				[
					"wheel",
					"touchstart",
					"pointerdown"
				].forEach(function(type) {
					inner.addEventListener(type, stopTimers, {
						capture: true,
						passive: true
					});
				});
			} catch {}
			const waiting = onFrameLoad;
			onFrameLoad = [];
			waiting.forEach(function(run) {
				run();
			});
		});
		function whenFrameLoaded(run) {
			if (frameLoaded) run();
			else onFrameLoad.push(run);
		}
		function atPlayer() {
			return Math.abs(stand.getBoundingClientRect().top) < 2;
		}
		function jumpToPlayer() {
			window.scrollTo({
				top: stand.getBoundingClientRect().top + window.scrollY,
				behavior: "instant"
			});
		}
		function holdPlayer() {
			stopTimers();
			[
				100,
				400,
				1e3,
				2e3,
				3500
			].forEach(function(ms) {
				timers.push(setTimeout(function() {
					if (active && !atPlayer()) jumpToPlayer();
				}, ms));
			});
		}
		function focusFrame() {
			if (document.activeElement === embed) return;
			focusQuietly(embed);
		}
		function post(type) {
			if (embed.contentWindow) embed.contentWindow.postMessage({ type }, origin);
		}
		function enter() {
			active = true;
			jumpToPlayer();
			holdPlayer();
			focusFrame();
			if (frameLoaded) post("recapp:play");
			else whenFrameLoaded(function() {
				if (!active) return;
				focusFrame();
				post("recapp:play");
			});
		}
		function leave() {
			active = false;
			stopTimers();
			load();
		}
		["wheel", "touchstart"].forEach(function(type) {
			window.addEventListener(type, stopTimers, {
				capture: true,
				passive: true
			});
		});
		document.addEventListener("keydown", function(event) {
			if (!active || event.defaultPrevented) return;
			if (event.code !== "Space" && event.key !== " ") return;
			if (event.altKey || event.ctrlKey || event.metaKey || typing(event.target) || pressable(event.target)) return;
			event.preventDefault();
			if (event.repeat) return;
			post("recapp:toggle");
		}, true);
		window.addEventListener("message", function(event) {
			if (event.source !== embed.contentWindow || event.origin !== origin) return;
			const data = event.data;
			if (!data || !active) return;
			if (data.type === "recapp:playing" && atPlayer()) focusFrame();
		});
		document.querySelectorAll("[data-action=\"play\"]").forEach(function(button) {
			button.addEventListener("click", function(event) {
				event.preventDefault();
				const keys = deckKeys();
				if (keys) keys.goTo("demo");
				else enter();
			});
		});
		function holdDeckWhileLoading() {
			let holding = true;
			const events = [
				"wheel",
				"touchstart",
				"pointerdown",
				"keydown"
			];
			function release() {
				if (!holding) return;
				holding = false;
				events.forEach(function(type) {
					window.removeEventListener(type, release, true);
				});
				window.removeEventListener("scroll", hold);
			}
			function hold() {
				if (!holding || active || !deck) return;
				const top = deck.getBoundingClientRect().top;
				if (Math.abs(top) >= 1) window.scrollTo({
					top: top + window.scrollY,
					behavior: "instant"
				});
			}
			events.forEach(function(type) {
				window.addEventListener(type, release, {
					capture: true,
					passive: true
				});
			});
			window.addEventListener("scroll", hold);
			whenFrameLoaded(function() {
				setTimeout(release, 6e3);
			});
		}
		window.RecappPitchPlayer = {
			enter,
			leave
		};
		holdDeckWhileLoading();
		load();
	}
	start();
})();
