// Range l'application dans le téléphone. En ligne, tout est chiffré : seule la phrase secrète permet de l'ouvrir.
// Utilisé par la page d'entrée (index.html de ce dossier) et par l'application, pour ses mises à jour.
window.Coffre = (() => {
  const dec = new TextDecoder(), hex = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const propre = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim(); // accents, majuscules et tirets ne comptent pas
  const base = f => new Promise((ok, non) => { const o = indexedDB.open("coffre", 1); o.onupgradeneeded = () => o.result.createObjectStore("cles"); o.onerror = () => non(o.error); o.onsuccess = () => { const t = o.result.transaction("cles", "readwrite"), r = f(t.objectStore("cles")); t.oncomplete = () => { ok(r.result); o.result.close(); }; t.onerror = () => non(t.error); }; });
  const enLigne = async () => { const r = await fetch("version.json", { cache: "no-store" }); if (!r.ok) throw Error("reseau"); return r.json(); };
  const versions = async () => (await caches.keys()).filter(n => /^carnet-\d+$/.test(n)).sort((a, b) => b.slice(7) - a.slice(7));
  async function rangee() { for (const n of await versions()) if (await (await caches.open(n)).match("pret")) return n; return null; }
  async function cle(phrase, v) {
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(propre(phrase)), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: hex(v.sel), iterations: v.tours }, k, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  }
  async function piece(nom, k) {
    const r = await fetch("coffre/" + nom + ".bin"); if (!r.ok) throw Error("reseau"); const o = await r.arrayBuffer();
    try { return await crypto.subtle.decrypt({ name: "AES-GCM", iv: o.slice(0, 12) }, k, o.slice(12)); } catch { throw Error("phrase"); }
  }
  async function range(v, k, suivi = () => {}) {
    const liste = JSON.parse(dec.decode(await piece(v.index, k))), avant = await rangee(), c = await caches.open("carnet-" + v.v), vieux = avant && await caches.open(avant), total = liste.reduce((s, f) => s + f.n, 0);
    let fait = 0, coupe = false; const file = [...liste];
    const equipe = async () => { for (let f; !coupe && (f = file.shift());) {
      const meme = async x => { const r = x && await x.match(f.p); return r && r.headers.get("x-nom") === f.f ? r : null; }; // déjà là, ou inchangé depuis la version d'avant
      if (!await meme(c)) await c.put(f.p, await meme(vieux) || new Response(await piece(f.f, k), { headers: { "Content-Type": f.t, "x-nom": f.f } }));
      fait += f.n; if (!coupe) suivi(fait / total);
    } };
    await Promise.all([equipe(), equipe(), equipe(), equipe()]).catch(x => { coupe = true; throw x; });
    await c.put("pret", new Response("oui"));
  }
  return {
    rangee,
    async installer(phrase, suivi) { const v = await enLigne(), k = await cle(phrase, v); await range(v, k, suivi); await base(s => s.put(k, "cle")); navigator.storage?.persist?.().catch(() => {}); },
    // Rend true si une version plus récente vient d'être rangée. Elle s'ouvre au prochain lancement.
    async miseAJour() { const ici = await rangee(); if (!ici) return false; const v = await enLigne(); if (v.v <= +ici.slice(7)) return false; const k = await base(s => s.get("cle")); if (!k) return false; await range(v, k); return true; },
    async menage() { const ici = await rangee(); if (ici) for (const n of await versions()) if (n !== ici && +n.slice(7) < +ici.slice(7)) await caches.delete(n); }
  };
})();
