import { useEffect, useRef, useState } from "react";

// ---- small helpers ---------------------------------------------------------
const PIPELINE = ["Asset queued", "Reading the frame", "Rendering motion", "Finishing the cut"];

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Could not read file"));
    r.readAsDataURL(file);
  });
}

// localStorage gallery (single-user, phase 1). fal hosts the actual MP4s.
const GAL_KEY = "monarq_reel_gallery";
function loadGallery() {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(GAL_KEY) || "[]"); } catch { return []; }
}
function saveGallery(items) {
  try { localStorage.setItem(GAL_KEY, JSON.stringify(items.slice(0, 60))); } catch {}
}

export default function Home() {
  const [authed, setAuthed] = useState(false);
  const [password, setPassword] = useState("");
  const [loginErr, setLoginErr] = useState("");

  const [cfg, setCfg] = useState(null);
  const [tab, setTab] = useState("create"); // create | gallery

  // form state
  const [imageData, setImageData] = useState("");
  const [preview, setPreview] = useState("");
  const [product, setProduct] = useState("");
  const [idea, setIdea] = useState("");
  const [motion, setMotion] = useState("");
  const [model, setModel] = useState("");
  const [duration, setDuration] = useState(null);

  const [jobs, setJobs] = useState([]); // running jobs
  const [gallery, setGallery] = useState([]);
  const [error, setError] = useState("");
  const [spend, setSpend] = useState(null);
  const pollers = useRef({});

  // ---- boot ---------------------------------------------------------------
  useEffect(() => {
    fetch("/api/config").then((r) => r.json()).then((c) => {
      setCfg(c);
      setModel(c.defaultModel);
    });
    setGallery(loadGallery());
    // probe auth by hitting a protected endpoint
    fetch("/api/spend").then((r) => { if (r.ok) { setAuthed(true); r.json().then(setSpend); } });
  }, []);

  useEffect(() => {
    const m = cfg?.models?.find((x) => x.key === model);
    if (m) setDuration(m.durations[0]);
  }, [model, cfg]);

  function estLine() {
    // rough client-side hint; server is the source of truth
    return null;
  }

  async function doLogin() {
    setLoginErr("");
    const r = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (r.ok) {
      setAuthed(true);
      fetch("/api/spend").then((x) => x.json()).then(setSpend);
    } else {
      const j = await r.json().catch(() => ({}));
      setLoginErr(j.error || "Login failed.");
    }
  }

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const data = await fileToDataUrl(file);
    setImageData(data);
    setPreview(data);
  }

  async function generate() {
    setError("");
    if (!imageData) return setError("Add a product image first.");
    if (!idea.trim()) return setError("Write a campaign angle / core idea.");

    const res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: imageData, idea, motion, product, model, duration }),
    });
    const j = await res.json();
    if (!res.ok) return setError(j.error || "Generation failed.");

    const job = {
      id: j.requestId, endpoint: j.endpoint, model: j.model, duration: j.duration,
      prompt: j.prompt, estCost: j.estCost, step: 0, startedAt: Date.now(),
      thumb: preview, idea,
    };
    setJobs((prev) => [job, ...prev]);
    fetch("/api/spend").then((x) => x.json()).then(setSpend).catch(() => {});
    startPolling(job);
  }

  function startPolling(job) {
    let step = 0;
    const tick = async () => {
      // advance the visual pipeline gently while we wait
      step = Math.min(step + 1, PIPELINE.length - 1);
      setJobs((prev) => prev.map((x) => (x.id === job.id ? { ...x, step } : x)));

      const url = `/api/status?id=${encodeURIComponent(job.id)}&endpoint=${encodeURIComponent(job.endpoint)}`;
      try {
        const r = await fetch(url);
        const j = await r.json();
        if (j.status === "COMPLETED" && j.videoUrl) {
          clearInterval(pollers.current[job.id]);
          delete pollers.current[job.id];
          const done = { ...job, videoUrl: j.videoUrl, finishedAt: Date.now() };
          setJobs((prev) => prev.filter((x) => x.id !== job.id));
          setGallery((prev) => {
            const next = [done, ...prev];
            saveGallery(next);
            return next;
          });
        }
      } catch {}
    };
    pollers.current[job.id] = setInterval(tick, 5000);
    tick();
  }

  // ---- login screen -------------------------------------------------------
  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6">
        <div className="w-full max-w-sm animate-rise">
          <p className="font-body text-xs tracking-[0.35em] text-gold uppercase mb-3">Monarq Omni</p>
          <h1 className="font-display text-5xl leading-none text-ivory mb-1">Reel Engine</h1>
          <p className="font-body text-smoke text-sm mb-8">Turn a product still into a 9:16 ad.</p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && doLogin()}
            placeholder="Password"
            className="w-full bg-charcoal border border-white/10 rounded-lg px-4 py-3 text-ivory placeholder-smoke/60 focus:outline-none focus:border-gold/60"
          />
          {loginErr && <p className="text-red-400 text-sm mt-2">{loginErr}</p>}
          <button
            onClick={doLogin}
            className="mt-4 w-full bg-gold text-obsidian font-body font-semibold rounded-lg py-3 hover:bg-gold-soft transition"
          >
            Enter studio
          </button>
        </div>
      </div>
    );
  }

  const models = cfg?.models || [];
  const activeModel = models.find((m) => m.key === model);

  // ---- dashboard ----------------------------------------------------------
  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* sidebar */}
      <aside className="md:w-64 border-b md:border-b-0 md:border-r border-white/10 p-6 flex md:flex-col gap-6 md:gap-10">
        <div>
          <p className="font-body text-[10px] tracking-[0.35em] text-gold uppercase">Monarq Omni</p>
          <h1 className="font-display text-3xl text-ivory leading-tight">Reel Engine</h1>
        </div>
        <nav className="flex md:flex-col gap-1 md:gap-2 text-sm font-body ml-auto md:ml-0">
          {[["create", "Create"], ["gallery", "Lookbook"]].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`text-left px-3 py-2 rounded-md transition ${
                tab === key ? "bg-gold/10 text-gold" : "text-smoke hover:text-ivory"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
        {spend && (
          <div className="md:mt-auto font-body text-xs text-smoke leading-relaxed">
            <p className="text-ivory/80">Today</p>
            <p>Spent ~${(spend.spentToday || 0).toFixed(2)}{spend.dailyCap ? ` / $${spend.dailyCap.toFixed(2)}` : ""}</p>
            <p className="opacity-60 mt-1">Cap per run ${spend.maxCostPerRun?.toFixed(2)}</p>
          </div>
        )}
      </aside>

      {/* main */}
      <main className="flex-1 p-6 md:p-10 max-w-5xl">
        {tab === "create" && (
          <div className="grid lg:grid-cols-2 gap-8">
            {/* left: inputs */}
            <section className="space-y-6 animate-rise">
              <Field label="Product image">
                <label className="block cursor-pointer">
                  <div className="aspect-[9/16] max-h-80 w-full rounded-xl border border-dashed border-white/15 bg-charcoal overflow-hidden flex items-center justify-center hover:border-gold/50 transition">
                    {preview ? (
                      <img src={preview} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <span className="text-smoke text-sm">Tap to upload PNG / JPEG</span>
                    )}
                  </div>
                  <input type="file" accept="image/png,image/jpeg" onChange={onFile} className="hidden" />
                </label>
              </Field>

              <Field label="Product name (optional)">
                <input value={product} onChange={(e) => setProduct(e.target.value)}
                  placeholder="e.g. Monarq Copper hoodie"
                  className="inp" />
              </Field>

              <Field label="Campaign angle / core idea">
                <textarea value={idea} onChange={(e) => setIdea(e.target.value)} rows={3}
                  placeholder="What the clip is about. e.g. Hero shot of the hoodie on a rotating pedestal, drop teaser."
                  className="inp resize-none" />
              </Field>

              <Field label="Visual motion directives (optional)">
                <input value={motion} onChange={(e) => setMotion(e.target.value)}
                  placeholder="cinematic slow zoom, luxury studio light, premium"
                  className="inp" />
                {cfg && (
                  <p className="text-[11px] text-smoke mt-2">
                    Try: {cfg.directives.camera.slice(0, 4).join(", ")} · {cfg.directives.lighting.slice(0, 3).join(", ")}
                  </p>
                )}
              </Field>
            </section>

            {/* right: controls */}
            <section className="space-y-6 animate-rise">
              <Field label="Engine">
                <div className="space-y-2">
                  {models.map((m) => (
                    <button key={m.key} onClick={() => setModel(m.key)}
                      className={`w-full text-left p-3 rounded-lg border transition ${
                        model === m.key ? "border-gold/60 bg-gold/5" : "border-white/10 hover:border-white/25"
                      }`}>
                      <p className="font-body text-sm text-ivory">{m.label}</p>
                      <p className="font-body text-xs text-smoke">{m.blurb}</p>
                    </button>
                  ))}
                </div>
              </Field>

              {activeModel && activeModel.durations.length > 1 && (
                <Field label="Duration">
                  <div className="flex gap-2">
                    {activeModel.durations.map((d) => (
                      <button key={d} onClick={() => setDuration(d)}
                        className={`px-4 py-2 rounded-lg font-body text-sm border transition ${
                          duration === d ? "border-gold/60 bg-gold/10 text-gold" : "border-white/10 text-smoke hover:text-ivory"
                        }`}>{d}s</button>
                    ))}
                  </div>
                </Field>
              )}

              {error && <p className="text-red-400 text-sm">{error}</p>}

              <button onClick={generate}
                className="w-full bg-gold text-obsidian font-body font-semibold rounded-lg py-4 hover:bg-gold-soft transition shadow-gold">
                Generate campaign video
              </button>
              <p className="text-[11px] text-smoke text-center">Cost is drawn from your fal balance. The server confirms the exact price before rendering.</p>
            </section>
          </div>
        )}

        {/* running jobs */}
        {jobs.length > 0 && tab === "create" && (
          <div className="mt-12">
            <h2 className="font-display text-2xl text-ivory mb-4">Rendering</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {jobs.map((j) => (
                <div key={j.id} className="rounded-xl border border-white/10 bg-charcoal p-4 flex gap-4">
                  {j.thumb && <img src={j.thumb} alt="" className="w-16 h-28 object-cover rounded-md" />}
                  <div className="flex-1 min-w-0">
                    <p className="font-body text-sm text-ivory truncate">{j.idea}</p>
                    <p className="font-body text-xs text-smoke mb-3">{j.model} · {j.duration}s · ~${j.estCost?.toFixed(2)}</p>
                    <ol className="space-y-1.5">
                      {PIPELINE.map((label, i) => (
                        <li key={i} className={`flex items-center gap-2 text-xs font-body ${
                          i < j.step ? "text-gold/80" : i === j.step ? "text-ivory" : "text-smoke/50"
                        }`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${
                            i < j.step ? "bg-gold" : i === j.step ? "bg-gold animate-pulse" : "bg-white/15"
                          }`} />
                          {label}
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* gallery */}
        {tab === "gallery" && (
          <div className="animate-rise">
            <h2 className="font-display text-3xl text-ivory mb-6">Lookbook</h2>
            {gallery.length === 0 ? (
              <p className="text-smoke font-body">No reels yet. Make your first one in Create.</p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {gallery.map((g) => (
                  <div key={g.id} className="rounded-xl overflow-hidden border border-white/10 bg-charcoal">
                    <video src={g.videoUrl} controls playsInline className="w-full aspect-[9/16] object-cover bg-black" />
                    <div className="p-3">
                      <p className="font-body text-sm text-ivory truncate">{g.idea}</p>
                      <p className="font-body text-[11px] text-smoke mb-2">{g.model} · {g.duration}s</p>
                      <a href={g.videoUrl} download
                        className="block text-center text-xs font-body font-semibold text-gold border border-gold/40 rounded-md py-2 hover:bg-gold/10 transition">
                        Download MP4
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <style jsx global>{`
        .inp {
          width: 100%;
          background: #16161a;
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 0.5rem;
          padding: 0.75rem 1rem;
          color: #f4f0e6;
          font-family: Inter, sans-serif;
          font-size: 0.9rem;
        }
        .inp::placeholder { color: rgba(138, 138, 146, 0.6); }
        .inp:focus { outline: none; border-color: rgba(201, 162, 75, 0.6); }
      `}</style>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="block font-body text-xs tracking-wide uppercase text-smoke mb-2">{label}</label>
      {children}
    </div>
  );
}
