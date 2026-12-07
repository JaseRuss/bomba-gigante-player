"use strict";

// ---------- App updates ----------
// The Android app checks the latest GitHub release for a newer APK. The build number is read from the
// APK's file name (BombaGigante-build<N>.apk) because that is what build-apk.ps1 produces; the tag is a fallback.
// The download opens in the phone's browser (MainActivity hands every outside link to it), and Android
// takes it from there. In a desktop browser there's nothing to install, so the whole thing stays hidden.
const Updater = (() => {
  const REPO = "JaseRuss/bomba-gigante-player";
  const DISMISS = "gb_update_dismissed";
  let latest = null; // { build, url, page, name }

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
    $("upd-status").textContent = msg ?? (newer
      ? `Build ${latest.build} is available (you have build ${have}).`
      : `You're on the latest build (${have}).`);
    $("upd-get").hidden = !newer;
    if (newer) $("upd-get").textContent = `Download build ${latest.build}`;
    let dismissed = 0;
    try { dismissed = Number(localStorage.getItem(DISMISS)) || 0; } catch {}
    $("upd-banner").hidden = !newer || dismissed >= latest.build;
    if (newer) $("upd-text").textContent = `Update available: build ${latest.build}.`;
  }

  async function run(manual) {
    if (manual) render("Checking GitHub…");
    try {
      latest = await check();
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
    $("upd-banner-later").onclick = () => {
      try { localStorage.setItem(DISMISS, String(latest.build)); } catch {}
      $("upd-banner").hidden = true;
    };
    // Quietly on launch, after the first page of videos has had a chance to load.
    setTimeout(() => run(false), 5000);
  }
  return { check: () => run(true) };
})();
