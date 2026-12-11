import { useCallback, useEffect, useMemo, useState } from "react";
import imageCompression from "browser-image-compression";
import {
  ArrowRight, Camera, Copy, Gift, LogOut, ShieldCheck,
  Sparkles, Users, WandSparkles, X
} from "lucide-react";
import { supabase, EVENT_CODE, PHOTO_BUCKET } from "./lib/supabase";

type Tab = "home" | "join" | "people" | "result" | "admin";
type Participant = { id: string; name: string; wish: string | null; photo_url: string | null };
type AdminParticipant = { id: string; name: string; wish: string | null; photo_path: string | null; created_at: string };
type EventStatus = { valid: boolean; status?: "registration" | "drawn"; count?: number };
const normaliseError = (error: unknown) => error instanceof Error ? error.message : "Սխալ տեղի ունեցավ։ Կրկին փորձեք։";
const explainFunctionError = async (error: unknown) => {
  if (error && typeof error === "object" && "context" in error) {
    const context = (error as { context?: unknown }).context;
    if (context instanceof Response) {
      if (context.status === 429) return "Շատ փորձեր են կատարվել։ Սպասեք 10 րոպե և կրկին փորձեք։";
      try {
        const payload = await context.clone().json();
        if (payload?.error === "rate_limited") return "Շատ փորձեր են կատարվել։ Սպասեք 10 րոպե և կրկին փորձեք։";
        if (payload?.error === "not_drawn") return "Վիճակահանությունը դեռ չի կատարվել։";
        if (payload?.error === "invalid_code") return "Հրավերի կոդը կամ անունը չի գտնվել։";
      } catch { /* Keep the generic server error below. */ }
    }
  }
  return humanError(normaliseError(error));
};
const humanError = (message: string) => {
  const m = message.toLowerCase();
  if (m.includes("name_taken") || m.includes("duplicate key")) return "Այս անունով մասնակից արդեն գրանցված է։";
  if (m.includes("invalid_code")) return "Հրավերի կոդը սխալ է։";
  if (m.includes("registration_closed")) return "Գրանցումն արդեն փակ է։";
  if (m.includes("invalid_photo")) return "Լուսանկարը չհաջողվեց վերբեռնել։ Փորձեք մեկ այլ նկար։";
  if (m.includes("wish_too_long")) return "Ցանկությունը պետք է լինի մինչև 300 նիշ։";
  if (m.includes("invalid_name")) return "Մուտքագրեք անուն և ազգանուն։";
  if (m.includes("invalid_setup_key")) return "Կազմակերպչի ակտիվացման բանալին սխալ է։";
  if (m.includes("already_initialized")) return "Կազմակերպչի հաշիվն արդեն ստեղծված է։ Մուտք գործեք։";
  if (m.includes("invalid login credentials")) return "Էլ․ փոստը կամ գաղտնաբառը սխալ է։";
  return message;
};

export default function App() {
  const [tab, setTab] = useState<Tab>("home");
  const [event, setEvent] = useState<EventStatus>({ valid: false });
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [name, setName] = useState("");
  const [wish, setWish] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [lookupName, setLookupName] = useState("");
  const [result, setResult] = useState<Participant | null>(null);
  const adminEmail = "thovhannisyan184@gmail.com";
  const [adminPassword, setAdminPassword] = useState("");
  const [adminUser, setAdminUser] = useState<string | null>(null);
  const [adminPeople, setAdminPeople] = useState<AdminParticipant[]>([]);
  const [adminStatus, setAdminStatus] = useState<"registration" | "drawn">("registration");

  useEffect(() => {
    if (!photo) { setPhotoPreview(""); return; }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const selectPhoto = (file?: File) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { show("Ընտրեք JPG, PNG կամ WebP լուսանկար։"); return; }
    if (file.size > 10 * 1024 * 1024) { show("Լուսանկարը պետք է լինի մինչև 10 ՄԲ։"); return; }
    setPhoto(file);
  };

  const show = useCallback((message: string) => setNotice(message), []);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const refreshStatus = useCallback(async () => {
    const { data, error } = await supabase.rpc("get_event_status", { p_code: EVENT_CODE });
    if (error) { show("Չհաջողվեց կապվել խաղի սերվերի հետ։"); return; }
    setEvent(data as EventStatus);
  }, [show]);

  const refreshGallery = useCallback(async () => {
    const { data, error } = await supabase.functions.invoke("santa", {
      body: { action: "gallery", code: EVENT_CODE }
    });
    if (error) { show(await explainFunctionError(error)); return; }
    if (data?.error) { show(data.error === "rate_limited" ? "Շատ հարցումներ են կատարվել։ Սպասեք 10 րոպե։" : "Մասնակիցների ցանկը բեռնել չհաջողվեց։"); return; }
    setParticipants((data.participants ?? []) as Participant[]);
    setEvent((current) => ({ ...current, valid: true, status: data.status, count: data.participants?.length ?? 0 }));
  }, [show]);

  useEffect(() => {
    void refreshStatus();
    void refreshGallery();
  }, [refreshStatus, refreshGallery]);

  const sorted = useMemo(() => [...participants].sort((a, b) => a.name.localeCompare(b.name, "hy")), [participants]);

  const register = async () => {
    if (busy) return;
    const cleanName = name.trim().replace(/\s+/g, " ");
    if (cleanName.length < 2) { show("Մուտքագրեք ձեր անունն ու ազգանունը։"); return; }
    if (wish.length > 300) { show("Ցանկությունը պետք է լինի մինչև 300 նիշ։"); return; }
    setBusy(true);
    try {
      let photoPath: string | null = null;
      if (photo) {
        const compressed = await imageCompression(photo, {
          maxSizeMB: 0.35, maxWidthOrHeight: 512, useWebWorker: true, fileType: "image/webp"
        });
        const fileName = `${crypto.randomUUID()}.webp`;
        const { data: uploaded, error: uploadError } = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(fileName, compressed, { contentType: "image/webp", upsert: false });
        if (uploadError) throw uploadError;
        photoPath = uploaded.path;
      }
      const { data, error } = await supabase.rpc("register_participant", {
        p_code: EVENT_CODE,
        p_name: cleanName,
        p_wish: wish.trim() || null,
        p_photo_path: photoPath
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setName(""); setWish(""); setPhoto(null); setTab("home");
      show("Գրանցումը հաջողվեց։ Քո տվյալները պահպանված են ընդհանուր խաղում։");
      await refreshStatus();
      await refreshGallery();
    } catch (error) {
      show(humanError(normaliseError(error)));
    } finally {
      setBusy(false);
    }
  };

  const reveal = async () => {
    if (!lookupName.trim() || busy) { show("Մուտքագրեք ձեր անունը։"); return; }
    setBusy(true); setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("santa", {
        body: { action: "reveal", code: EVENT_CODE, name: lookupName.trim() }
      });
      if (error) throw error;
      if (data?.error) {
        if (data.error === "not_drawn") throw new Error("Վիճակահանությունը դեռ չի կատարվել։");
        if (data.error === "rate_limited") throw new Error("Շատ փորձեր են կատարվել։ Փորձեք ավելի ուշ։");
        throw new Error("Անունը չի գտնվել։ Ստուգեք գրությունը։");
      }
      setResult({ id: "result", name: data.name, wish: data.wish, photo_url: data.photo_url });
    } catch (error) { show(await explainFunctionError(error)); }
    finally { setBusy(false); }
  };

  const loadAdmin = useCallback(async () => {
    const { data: isAdmin, error: roleError } = await supabase.rpc("is_admin");
    if (roleError || !isAdmin) {
      await supabase.auth.signOut(); setAdminUser(null); setAdminPeople([]);
      show("Այս հաշիվը կազմակերպչի իրավունք չունի։");
      return;
    }
    const { data: ev, error: eventError } = await supabase
      .from("events").select("id,status").eq("invite_code", EVENT_CODE).single();
    if (eventError || !ev) { show("Խաղի տվյալները բեռնել չհաջողվեց։"); return; }
    const { data: people, error: peopleError } = await supabase
      .from("participants").select("id,name,wish,photo_path,created_at")
      .eq("event_id", ev.id).order("created_at", { ascending: true });
    if (peopleError) { show("Մասնակիցների տվյալները հասանելի չեն։"); return; }
    setAdminPeople((people ?? []) as AdminParticipant[]);
    setAdminStatus(ev.status);
    setAdminUser((await supabase.auth.getUser()).data.user?.email ?? "Կազմակերպիչ");
  }, [show]);

  const signInAdmin = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: adminEmail.trim(), password: adminPassword });
      if (error) throw error;
      await loadAdmin();
    } catch (error) { show(humanError(normaliseError(error))); }
    finally { setBusy(false); }
  };

  const runDraw = async () => {
    if (busy) return;
    if (!window.confirm("Կատարե՞լ վիճակահանությունը։ Արդյունքները կպահպանվեն սերվերում։")) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("admin_run_draw", { p_reset: false });
      if (error) throw error;
      if (data?.error) throw new Error(data.error === "already_drawn" ? "Վիճակահանությունն արդեն կատարվել է։" : "Չհաջողվեց կատարել վիճակահանությունը։");
      show("Վիճակահանությունն ավարտված է։ Արդյունքները պահպանվել են։");
      await loadAdmin(); await refreshStatus();
    } catch (error) { show(humanError(normaliseError(error))); }
    finally { setBusy(false); }
  };

  const deleteParticipant = async (id: string) => {
    if (!window.confirm("Հեռացնե՞լ այս մասնակցին։ Եթե վիճակահանությունն արդեն արված է, այն կվերաբացվի։")) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("admin_delete_participant", { p_id: id });
      if (error) throw error;
      show("Մասնակիցը հեռացվեց։"); await loadAdmin(); await refreshStatus();
    } catch (error) { show(humanError(normaliseError(error))); }
    finally { setBusy(false); }
  };

  const signOutAdmin = async () => {
    await supabase.auth.signOut(); setAdminUser(null); setAdminPeople([]);
  };

  const copyInvite = async () => {
    const link = `${window.location.origin}${window.location.pathname}?code=${EVENT_CODE}`;
    try { await navigator.clipboard.writeText(link); show("Խաղի հրավերի հղումը պատճենվեց։"); }
    catch { show(`Հրավերի կոդը՝ ${EVENT_CODE}`); }
  };

  return <div className="app-shell">
    <div className="snow-layer" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ left: (i * 37) % 100 + "%", animationDelay: (i % 9) * -0.8 + "s", animationDuration: 8 + (i % 7) + "s" }} />)}</div>
    <header className="topbar">
      <button className="brand" onClick={() => setTab("home")}><span className="brand-mark"><Gift size={19} /></span><span>ԳԱՂՏՆԻ ՍԱՆՏԱ<small>Տոնական գաղտնիքների խաղ</small></span></button>
      <nav>
        <button className={tab === "people" ? "active" : ""} onClick={() => { setTab("people"); void refreshGallery(); }}>Մասնակիցներ</button>
        <button className="nav-join" onClick={() => setTab("join")}>Մասնակցել <ArrowRight size={15} /></button>
      </nav>
    </header>

    <main>
      {tab === "home" && <section className="hero">
        <div className="hero-art"><div className="halo"></div><div className="star s1">✦</div><div className="star s2">✧</div><div className="tree" aria-label="Տոնական զարդարված տոնածառ"><div className="tree-top">✦</div><div className="tree-layer l1"></div><div className="tree-layer l2"></div><div className="tree-layer l3"></div><span className="tree-garland g1"></span><span className="tree-garland g2"></span><span className="tree-garland g3"></span><div className="tree-trunk"></div><span className="ornament o1"></span><span className="ornament o2"></span><span className="ornament o3"></span><span className="ornament o4"></span><span className="ornament o5"></span><span className="ornament o6"></span><span className="ornament o7"></span></div><div className="gift-box"><div className="ribbon"></div><div className="bow">∞</div></div><div className="gift-box gift-box-small"><div className="ribbon"></div><div className="bow">∞</div></div><div className="snow-glow"></div></div>
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={14} /> ՏՈՆԱԿԱՆ ՀՐԱՎԵՐ</div>
          <h1>Նվիրիր<br /><em>գաղտնի</em> ժպիտ։</h1>
          <p className="lead">Միացիր ընկերներիդ, մասնակցիր գաղտնի վիճակահանությանը և դարձիր ինչ-որ մեկի Սանտան։</p>
          <div className="hero-actions">
            <button className="primary" onClick={() => setTab("join")}>Մասնակցել <ArrowRight size={17} /></button>
            <button className="secondary" onClick={() => setTab("result")}>Ստանալ Սանտա <Gift size={17} /></button>
          </div>
          <div className="stats">
            <div><b>{event.valid ? event.count ?? 0 : "…"}</b><span>մասնակից</span></div>
            <div><b>{event.status === "drawn" ? "✓" : "…"}</b><span>վիճակահանություն</span></div>
            <div><b>1:1</b><span>գաղտնի նվեր</span></div>
          </div>
          <div className="invite-strip"><span>Խաղի կոդ՝ <b>{EVENT_CODE}</b></span><button onClick={copyInvite}><Copy size={15} /> Պատճենել հրավերը</button></div>
        </div>
      </section>}

      {tab === "join" && <section className="panel-wrap">
        <div className="panel-head"><span className="eyebrow">ԳՐԱՆՑՈՒՄ</span><h2>Միացիր խաղին</h2><p>Լրացրու տվյալներդ։ Դրանք կպահպանվեն ընդհանուր խաղի սերվերում։</p></div>
        <div className="form-grid">
          <div className="photo-upload">
            <label htmlFor="participant-photo" className="photo-drop">
              {photoPreview ? <img src={photoPreview} alt="Լուսանկարի նախադիտում" /> : <><Camera size={30} /><b>Ավելացնել լուսանկար</b><span>Ոչ պարտադիր · JPG, PNG կամ WebP</span></>}
            </label>
            <input id="participant-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => selectPhoto(e.target.files?.[0])} />
            {photo && <button type="button" className="secondary" onClick={() => setPhoto(null)}>Հեռացնել լուսանկարը</button>}
            <small>Լուսանկարը պարտադիր չէ։ Կարող ես գրանցվել նաև առանց դրա։</small>
          </div>
          <div className="fields">
            <label>Անուն և ազգանուն<input value={name} onChange={e => setName(e.target.value)} placeholder="Օրինակ՝ Անի Հովհաննիսյան" maxLength={60} /></label>
            <label>Նվերի ցանկություն <span className="optional">ոչ պարտադիր</span><textarea value={wish} onChange={e => setWish(e.target.value)} maxLength={300} placeholder="Ի՞նչ նվեր կուզենայիր ստանալ։" /><small className="counter">{wish.length}/300</small></label>
            <button className="primary full" onClick={register} disabled={busy || event.status === "drawn"}>{busy ? "Պահպանվում է…" : "Գրանցվել"} <ArrowRight size={17} /></button>
            <p className="privacy"><ShieldCheck size={15} /> Անունը պետք է եզակի լինի։ Լուսանկարը պարտադիր չէ։</p>
          </div>
        </div>
      </section>}

      {tab === "people" && <section className="panel-wrap">
        <div className="panel-head"><span className="eyebrow">ՄԵՐ ԹԻՄԸ</span><h2>Մասնակիցներ</h2><p>Ցանկը բեռնվում է ընդհանուր սերվերից։</p></div>
        {sorted.length ? <div className="people-grid">{sorted.map(p => <article className="person-card" key={p.id}>{p.photo_url ? <img src={p.photo_url} alt="" /> : <div className="person-placeholder"><Gift /></div>}<div><b>{p.name}</b><span>Մասնակից</span></div></article>)}</div> : <div className="empty"><Users size={32} /><b>Դեռ մասնակիցներ չկան</b><span>Դարձիր առաջին մասնակիցը։</span><button className="secondary" onClick={() => setTab("join")}>Մասնակցել</button></div>}
      </section>}

      {tab === "result" && <section className="panel-wrap result-wrap">
        <div className="panel-head"><span className="eyebrow">ԳԱՂՏՆԻՔԻ ԲԱՑԱՀԱՅՏՈՒՄ</span><h2>Ո՞վ է քո Սանտան</h2><p>Մուտքագրիր գրանցման ժամանակ օգտագործած անունն ու ազգանունը։</p></div>
        <div className="lookup">
          <label>Քո անունը<input value={lookupName} onChange={e => setLookupName(e.target.value)} placeholder="Անուն և ազգանուն" /></label>
          <button className="primary full" onClick={reveal} disabled={busy}>{busy ? "Ստուգվում է…" : "Բացել նվերը"} <Gift size={17} /></button>
        </div>
        {result && <div className="reveal-card"><div className="reveal-glow"></div><span>ԴՈՒ ՆՎԵՐ ԵՍ ՊԱՏՐԱՍՏՈՒՄ</span>{result.photo_url && <img src={result.photo_url} alt="" />}<h3>{result.name}</h3><p>{result.wish || "Ամենակարևորը՝ նվերը պատրաստիր սիրով։"}</p><div className="secret-note">Պահպանիր գաղտնիքը 🤫</div></div>}
      </section>}

      {tab === "admin" && <section className="panel-wrap">
        <div className="panel-head"><span className="eyebrow">ԿԱԶՄԱԿԵՐՊԻՉ</span><h2>Կառավարման վահանակ</h2><p>Մուտքը պաշտպանված է Supabase Auth-ով։</p></div>
        {!adminUser ? <div className="lookup admin-login">
          <label>Կազմակերպչի էլ․ փոստ<input type="email" autoComplete="username" value={adminEmail} readOnly /></label>
          <label>Գաղտնաբառ<input type="password" autoComplete="current-password" value={adminPassword} onChange={e => setAdminPassword(e.target.value)} placeholder="Առնվազն 12 նիշ" /></label>
          <button className="primary full" onClick={signInAdmin} disabled={busy}>Մուտք գործել <ShieldCheck size={17} /></button>
        </div> : <>
          <div className="admin-actions">
            <div className="admin-stat"><b>{adminPeople.length}</b><span>մասնակից</span></div>
            <div className="admin-stat"><b>{adminStatus === "drawn" ? "Կատարված" : "Սպասում է"}</b><span>վիճակահանություն</span></div>
            <span className="admin-user">{adminUser}</span>
            <button className="secondary" onClick={signOutAdmin}><LogOut size={16} /> Դուրս գալ</button>
            <button className="primary" disabled={busy || adminStatus === "drawn" || adminPeople.length < 3} onClick={runDraw}>Կատարել վիճակահանություն <WandSparkles size={17} /></button>
          </div>
          <div className="admin-list">{adminPeople.map(p => <div className="admin-row" key={p.id}><div className="admin-person"><b>{p.name}</b><small>{p.wish || "Ցանկություն չի նշվել"}</small></div><button onClick={() => void deleteParticipant(p.id)} disabled={busy} title="Հեռացնել մասնակցին"><X size={16} /></button></div>)}</div>
          {adminStatus === "drawn" && <div className="warning">Վիճակահանությունն ավարտված է։ Արդյունքները բացվում են միայն համապատասխան մասնակցի անունով։</div>}
        </>}
      </section>}
    </main>

    <footer><div className="footer-brand"><Gift size={17} /> ԳԱՂՏՆԻ ՍԱՆՏԱ</div><span>Ստեղծված է տոնական տրամադրությամբ ✦</span><button className="admin-link" onClick={() => setTab("admin")}>Կազմակերպիչ</button></footer>
    {notice && <div className="toast" role="status"><span>{notice}</span><button onClick={() => setNotice("")}><X size={15} /></button></div>}
  </div>;
}
