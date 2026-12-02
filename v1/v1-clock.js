// V1 clock (standard HUD component, Chris 16 Nov 2026): "it needs to cut my eye when I'm working".
// - Main clock: large, solid contrasting plate, follows the device's own time zone (macOS sets it from
//   location when "Set time zone automatically" is on) — never a hard-coded city.
// - Extra clocks: compact chips (city or a custom label such as a client's name) with offset and a
//   day/night mark; added with "+ Clock", removed with ×, remembered per device. Pages can also pass
//   clocks in (e.g. each client's time zone) via opts.extra.
// - Contrast guard: after every theme change the time's colour is checked against its plate and
//   forced to whichever of near-black / near-white gives ≥ 7:1 if the theme ever falls short.
//
//   V1Clock.mount(document.getElementById("clock"), { extra: [{ tz: "Asia/Dubai", label: "Dubai" }] });
(function (root) {
  const KEY = "v1-clocks";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null") || []; } catch (e) { return []; } };
  const save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* private mode: session only */ } };
  const city = (tz) => (tz.split("/").pop() || tz).replace(/_/g, " ");
  const zones = () => { try { return Intl.supportedValuesOf("timeZone"); } catch (e) { return ["UTC", "Europe/London", "Europe/Paris", "Asia/Dubai", "Asia/Bangkok", "Asia/Shanghai", "America/New_York", "America/Los_Angeles", "Australia/Sydney"]; } };
  const parts = (tz, d, h12) => Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: !!h12, weekday: "short", day: "numeric", month: "short", timeZoneName: "shortOffset" }).formatToParts(d).map((p) => [p.type, p.value]));
  const minutesOf = (tz, d) => { const p = parts(tz, d, false); return (+p.hour % 24) * 60 + +p.minute; };
  function offsetLabel(tz, base, d) {
    const a = new Date(d.toLocaleString("en-US", { timeZone: tz })), b = new Date(d.toLocaleString("en-US", { timeZone: base }));
    const h = Math.round((a - b) / 36e5 * 2) / 2;
    return h === 0 ? "same time" : (h > 0 ? "+" : "−") + Math.abs(h) + "h";
  }
  function lum(rgb) { const c = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  function mount(host, opts = {}) {
    const base = Intl.DateTimeFormat().resolvedOptions().timeZone;
    let h12 = false, open = false;
    const fixed = (opts.extra || []).map((c) => ({ ...c, fixed: true }));
    host.classList.add("jv-clock");
    host.innerHTML =
      '<div class="jv-clock-plate" role="timer" aria-live="off">' +
        '<button type="button" class="jv-clock-time" title="Switch 12 / 24 hour"><span class="hm"></span><span class="ap"></span></button>' +
        '<div class="jv-clock-meta"><span class="place"></span><span class="date"></span></div>' +
      '</div>' +
      '<div class="jv-clock-extra"><div class="chips"></div><button type="button" class="jv-clock-add" aria-expanded="false">+ Clock</button></div>' +
      '<div class="jv-clock-pop jv-panel" hidden><label class="jv-mono" for="jv-clock-tz">Time zone or city</label>' +
        '<input class="jv-input" id="jv-clock-tz" list="jv-clock-zones" placeholder="e.g. Dubai, Bangkok, New York" autocomplete="off">' +
        '<label class="jv-mono" for="jv-clock-label">Label (optional)</label><input class="jv-input" id="jv-clock-label" placeholder="e.g. Nick · Bali" maxlength="24">' +
        '<div class="row"><button type="button" class="jv-btn primary" data-a="add">Add clock</button><button type="button" class="jv-btn" data-a="close">Close</button></div><p class="err" hidden></p></div>' +
      '<datalist id="jv-clock-zones"></datalist>';
    const $ = (s) => host.querySelector(s);
    $("#jv-clock-zones").append(...zones().map((z) => { const o = document.createElement("option"); o.value = z; o.label = city(z); return o; }));

    function resolveZone(q) {
      q = q.trim(); if (!q) return null;
      const all = zones();
      if (all.includes(q)) return q;
      const n = q.toLowerCase().replace(/\s+/g, "_");
      return all.find((z) => z.toLowerCase().endsWith("/" + n)) || all.find((z) => z.toLowerCase().includes(n)) || null;
    }
    function chips(now) {
      const box = $(".chips"); box.replaceChildren();
      for (const c of [...fixed, ...load()]) {
        const p = parts(c.tz, now, h12), m = minutesOf(c.tz, now), day = m >= 360 && m < 1140;
        const chip = document.createElement("span"); chip.className = "jv-clock-chip";
        chip.title = `${c.tz} · ${p.weekday} ${p.day} ${p.month}`;
        const dot = document.createElement("span"); dot.className = "dn " + (day ? "day" : "night"); dot.setAttribute("aria-label", day ? "daytime" : "night-time");
        const lab = document.createElement("span"); lab.className = "lab"; lab.textContent = c.label || city(c.tz);
        const t = document.createElement("span"); t.className = "t"; t.textContent = `${p.hour}:${p.minute}${h12 ? " " + (p.dayPeriod || "") : ""}`;
        const off = document.createElement("span"); off.className = "off"; off.textContent = offsetLabel(c.tz, base, now);
        chip.append(dot, lab, t, off);
        if (!c.fixed) { const x = document.createElement("button"); x.type = "button"; x.className = "x"; x.setAttribute("aria-label", "Remove " + (c.label || city(c.tz))); x.textContent = "×"; x.onclick = () => { save(load().filter((y) => !(y.tz === c.tz && y.label === c.label))); lastMin = -1; tick(); }; chip.append(x); }
        box.append(chip);
      }
    }
    let lastMin = -1;
    function tick() {
      const now = new Date(), p = parts(base, now, h12);
      $(".hm").textContent = `${p.hour}:${p.minute}`; $(".ap").textContent = h12 ? (p.dayPeriod || "").toUpperCase() : "";
      $(".place").textContent = (opts.placeLabel || city(base)); $(".date").textContent = `${p.weekday} ${p.day} ${p.month} · ${p.timeZoneName}`;
      if (now.getMinutes() !== lastMin) { if (lastMin !== -1 && !matchMedia("(prefers-reduced-motion: reduce)").matches) { host.classList.remove("jv-clock-tickflash"); void host.offsetWidth; host.classList.add("jv-clock-tickflash"); } lastMin = now.getMinutes(); chips(now); }
    }
    function guard() {
      const plate = $(".jv-clock-plate"), t = $(".jv-clock-time");
      t.style.color = "";
      const bg = getComputedStyle(plate).backgroundColor, fg = getComputedStyle(t).color;
      if (ratio(fg, bg) < 7) { t.style.color = lum(bg) > 0.18 ? "#05080b" : "#ffffff"; }
    }
    $(".jv-clock-time").onclick = () => { h12 = !h12; lastMin = -1; tick(); };
    const pop = $(".jv-clock-pop"), addBtn = $(".jv-clock-add");
    const setOpen = (v) => { open = v; pop.hidden = !v; addBtn.setAttribute("aria-expanded", String(v)); if (v) $("#jv-clock-tz").focus(); };
    addBtn.onclick = () => setOpen(!open);
    pop.addEventListener("click", (e) => {
      const a = e.target.closest("[data-a]"); if (!a) return;
      if (a.dataset.a === "close") return setOpen(false);
      const tz = resolveZone($("#jv-clock-tz").value), err = pop.querySelector(".err");
      if (!tz) { err.hidden = false; err.textContent = "Not a time zone I know. Try a city such as Dubai or a zone such as Asia/Bangkok."; return; }
      err.hidden = true;
      const list = load(); list.push({ tz, label: $("#jv-clock-label").value.trim() }); save(list.slice(-8));
      $("#jv-clock-tz").value = ""; $("#jv-clock-label").value = ""; setOpen(false); lastMin = -1; tick();
    });
    pop.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); pop.querySelector('[data-a="add"]').click(); } });
    document.addEventListener("keydown", (e) => { if (open && e.key === "Escape") { e.stopPropagation(); setOpen(false); addBtn.focus(); } }, true);
    document.addEventListener("pointerdown", (e) => { if (open && !host.contains(e.target)) setOpen(false); });
    new MutationObserver(guard).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    tick(); guard(); setInterval(tick, 1000);
    return { refresh: () => { lastMin = -1; tick(); guard(); } };
  }
  root.V1Clock = { mount };
})(window);
