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
	function recapUrl(origin, id, params, viewerKey) {
		const query = new URLSearchParams(params);
		if (viewerKey) query.set("k", viewerKey);
		const search = query.toString();
		return origin + "/r/" + encodeURIComponent(String(id)) + (search ? "?" + search : "");
	}
	function start() {
		const config = window.RECAPP_LANDING || {};
		const origin = String(config.recappOrigin || "").replace(/\/+$/, "");
		const frame = document.getElementById("recapp-player");
		const player = document.getElementById("player");
		const cta = document.getElementById("cta");
		const bar = document.querySelector(".bar");
		const inputs = [
			"wheel",
			"touchstart",
			"keydown",
			"pointerdown"
		];
		const frameInputs = [
			"wheel",
			"touchstart",
			"keydown"
		];
		let frameLoaded = false;
		let onFrameLoad = [];
		function show(id, params) {
			frameLoaded = false;
			frame.src = recapUrl(origin, id, params, config.viewerKey);
		}
		frame.addEventListener("load", function() {
			frameLoaded = true;
			try {
				const inner = frame.contentWindow;
				frameInputs.forEach(function(type) {
					inner.addEventListener(type, viewerInput, {
						capture: true,
						passive: true
					});
				});
				inner.addEventListener("keydown", function(event) {
					const key = event;
					if (key.key !== "ArrowUp" && key.key !== "ArrowDown") return;
					if (key.altKey || key.ctrlKey || key.metaKey || typing(key.target)) return;
					key.preventDefault();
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
			return Math.abs(player.getBoundingClientRect().top) < 2;
		}
		function jumpToPlayer() {
			window.scrollTo({
				top: player.getBoundingClientRect().top + window.scrollY,
				behavior: "instant"
			});
		}
		let guardUntil = 0;
		let guardTimers = [];
		let guardQuiet;
		let scrolling = null;
		function stopGuard() {
			guardUntil = 0;
			clearTimeout(guardQuiet);
			guardTimers.forEach(clearTimeout);
			guardTimers = [];
		}
		function guardCheck() {
			if (guardUntil && Date.now() < guardUntil && !atPlayer()) jumpToPlayer();
		}
		function guardPlayer() {
			stopGuard();
			guardUntil = Date.now() + 8e3;
			[
				100,
				400,
				1e3,
				2e3,
				3500,
				5500,
				7900
			].forEach(function(ms) {
				guardTimers.push(setTimeout(guardCheck, ms));
			});
		}
		function viewerInput() {
			stopGuard();
			stopEndGuard();
			if (scrolling) scrolling.moved = true;
		}
		inputs.forEach(function(type) {
			window.addEventListener(type, viewerInput, {
				capture: true,
				passive: true
			});
		});
		window.addEventListener("scroll", function() {
			if (!guardUntil) return;
			clearTimeout(guardQuiet);
			guardQuiet = setTimeout(guardCheck, 120);
		});
		function scrollToPlayer(done) {
			stopEndGuard();
			if (scrolling) scrolling.cancel();
			if (atPlayer()) {
				guardPlayer();
				done();
				return;
			}
			const run = {
				moved: false,
				cancel
			};
			scrolling = run;
			let finished = false;
			let quiet;
			const cap = setTimeout(finish, 3e3);
			function detach() {
				finished = true;
				clearTimeout(quiet);
				clearTimeout(cap);
				window.removeEventListener("scrollend", finish);
				window.removeEventListener("scroll", settle);
				if (scrolling === run) scrolling = null;
			}
			function cancel() {
				if (!finished) detach();
			}
			function finish() {
				if (finished) return;
				detach();
				if (!run.moved) {
					if (!atPlayer()) jumpToPlayer();
					guardPlayer();
				}
				done();
			}
			function settle() {
				clearTimeout(quiet);
				quiet = setTimeout(finish, 150);
			}
			window.addEventListener("scrollend", finish);
			window.addEventListener("scroll", settle);
			player.scrollIntoView({
				behavior: "smooth",
				block: "start"
			});
		}
		function focusFrame() {
			if (document.activeElement === frame) return;
			focusQuietly(frame);
		}
		let endUntil = 0;
		let endTimers = [];
		function stopEndGuard() {
			endUntil = 0;
			endTimers.forEach(clearTimeout);
			endTimers = [];
		}
		function goToEnd() {
			cta.scrollIntoView({
				behavior: "smooth",
				block: "start"
			});
		}
		function atEnd() {
			return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2 || Math.abs(cta.getBoundingClientRect().top - bar.offsetHeight) < 2;
		}
		function endCheck() {
			if (endUntil && Date.now() < endUntil && !atEnd()) goToEnd();
		}
		function scrollToEnd() {
			if (scrolling) scrolling.cancel();
			stopGuard();
			stopEndGuard();
			endUntil = Date.now() + 5e3;
			[
				1200,
				2500,
				4e3
			].forEach(function(ms) {
				endTimers.push(setTimeout(endCheck, ms));
			});
			goToEnd();
		}
		function holdScrollWhileLoading() {
			const navigation = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
			if (location.hash || navigation && navigation.type !== "navigate") return;
			let holding = true;
			const events = [
				"wheel",
				"touchstart",
				"keydown",
				"pointerdown"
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
				if (holding && window.scrollY !== 0) window.scrollTo({
					top: 0,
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
		const picked = new URLSearchParams(location.search).get("demo");
		if (picked && /^[0-9a-f]{8}$/.test(picked)) config.tourRecapId = picked;
		if (config.tourRecapId !== void 0 && (config.stages || []).indexOf(config.tourRecapId) >= 0) {
			show(config.tourRecapId, {
				embed: "landing",
				autoplay: "force"
			});
			jumpToPlayer();
			guardPlayer();
			whenFrameLoaded(function() {
				if (!atPlayer()) jumpToPlayer();
				focusFrame();
			});
		} else {
			holdScrollWhileLoading();
			show(config.tourRecapId, { embed: "landing" });
		}
		function postPlay() {
			if (frame.contentWindow) frame.contentWindow.postMessage({ type: "recapp:play" }, origin || "*");
		}
		function play() {
			scrollToPlayer(function() {
				focusFrame();
				const loading = !frameLoaded;
				postPlay();
				if (loading) whenFrameLoaded(postPlay);
			});
		}
		document.querySelectorAll("[data-action=\"play\"]").forEach(function(button) {
			button.addEventListener("click", function(event) {
				event.preventDefault();
				play();
			});
		});
		let pageAskedAt = 0;
		document.addEventListener("keydown", function(event) {
			if (event.code !== "Space" && event.key !== " ") return;
			if (event.altKey || event.ctrlKey || event.metaKey || typing(event.target) || pressable(event.target)) return;
			event.preventDefault();
			if (event.repeat) return;
			pageAskedAt = Date.now();
			if (frame.contentWindow) frame.contentWindow.postMessage({ type: "recapp:toggle" }, origin || "*");
		}, true);
		window.addEventListener("message", function(event) {
			if (event.source !== frame.contentWindow) return;
			if (origin && event.origin !== origin) return;
			const data = event.data;
			if (!data) return;
			if (data.type === "recapp:ended") scrollToEnd();
			if (data.type === "recapp:playing") {
				if (atPlayer()) focusFrame();
				else if (data.from === "ended" || data.viewer === true || Date.now() - pageAskedAt < 2e3) scrollToPlayer(focusFrame);
			}
		});
	}
	start();
})();
