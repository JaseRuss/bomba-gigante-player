"use strict";

// ---------- App updates ----------
// The Android app checks the latest GitHub release for a newer APK. The build number is read from the
// APK's file name (BombaGigante-build<N>.apk) because that is what build-apk.ps1 produces; the tag is a fallback.
// The download opens in the phone's browser (MainActivity hands every outside link to it), and Android
// takes it from there. In a desktop browser there's nothing to install, so the whole thing stays hidden.
// The automatic check runs at most once a day; the result is cached so the banner survives restarts in between.
// "Later" hides the banner until the next launch; "Ignore" hides it for that build for good (a newer one shows again).
const Updater = (() => {
  const REPO = "JaseRuss/bomba-gigante-player";
  const IGNORED = "gb_update_ignored";   // highest build the user chose to ignore
  const CHECKED = "gb_update_checked";   // when the last check ran (ms)
  const CACHE = "gb_update_latest";      // what that check found
  const DAY = 24 * 60 * 60 * 1000;
  let latest = null; // { build, url, page, name }
  let later = false; // "Later" tapped this session
  try { latest = JSON.parse(localStorage.getItem(CACHE)) || null; } catch {}
  const ignored = () => { try { return Number(localStorage.getItem(IGNORED)) || 0; } catch { return 0; } };

  function installedBuild() {
    if (!NATIVE) return 0;
    try { return Number(String(GBNative.version()).split(".").pop()) || 0; } catch { return 0; }
  }

  function buildOf(rel, asset) {
    const m = /build(\d+)/i.exec(asset?.name || "") || /(\d+)\s*$/.exec(rel.tag_name || "");
    return m ? Number(m[1]) : 0;
  }

  async function check() {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" }, cache: "no-store",
    });
    if (r.status === 404) return null; // no releases yet
    if (!r.ok) throw new Error(r.status === 403 ? "GitHub rate limit hit, try again later" : "GitHub HTTP " + r.status);
    const rel = await r.json();
    const asset = (rel.assets || []).find((a) => /\.apk$/i.test(a.name));
    if (!asset) return null;
    return { build: buildOf(rel, asset), url: asset.browser_download_url, page: rel.html_url, name: rel.name || rel.tag_name };
  }

  function download() {
    if (!latest) return;
    // A top-level navigation off the app's own host is opened in the system browser by MainActivity.
    location.href = latest.url;
  }

  function render(msg) {
    const have = installedBuild();
    const newer = latest && latest.build > have;
    const skip = newer && ignored() >= latest.build;
    let when = "";
    try { const t = Number(localStorage.getItem(CHECKED)); if (t) when = " Last checked " + new Date(t).toLocaleString() + "."; } catch {}
    $("upd-status").textContent = msg ?? ((newer
      ? `Build ${latest.build} is available (you have build ${have})${skip ? ", ignored" : ""}.`
      : `You're on the latest build (${have}).`) + when);
    $("upd-get").hidden = !newer;
    if (newer) $("upd-get").textContent = `Download build ${latest.build}`;
    $("upd-banner").hidden = !newer || skip || later;
    if (newer) $("upd-text").textContent = `Update available: build ${latest.build}.`;
  }

  async function run(manual) {
    if (manual) render("Checking GitHub…");
    try {
      latest = await check();
      try {
        localStorage.setItem(CHECKED, String(Date.now()));
        localStorage.setItem(CACHE, JSON.stringify(latest));
      } catch {}
      render(latest ? undefined : "No releases with an APK found.");
    } catch (e) {
      if (manual) render("Couldn't check: " + e.message);
    }
  }

  if (NATIVE) {
    $("upd-section").hidden = false;
    $("upd-check").onclick = () => run(true);
    $("upd-get").onclick = download;
    $("upd-banner-get").onclick = download;
    $("upd-banner-later").onclick = () => { later = true; render(); };
    $("upd-banner-ignore").onclick = () => {
      try { localStorage.setItem(IGNORED, String(latest.build)); } catch {}
      render();
    };
    // Show what the last check found straight away; ask GitHub again only once a day,
    // a few seconds after launch so the first page of videos loads first.
    render(latest ? undefined : "Not checked yet.");
    let last = 0;
    try { last = Number(localStorage.getItem(CHECKED)) || 0; } catch {}
    if (Date.now() - last >= DAY) setTimeout(() => run(false), 5000);
  }
  return { check: () => run(true) };
})();
