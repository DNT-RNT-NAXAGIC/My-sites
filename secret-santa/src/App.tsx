import { useEffect, useMemo, useState } from "react";
import { Gift, Snowflake, Users, Sparkles, Camera, ArrowRight, ShieldCheck, Copy, RefreshCw, X, Heart, WandSparkles } from "lucide-react";

type Person = { id:string; name:string; wish:string; photo:string; code:string; createdAt:string };
type Pair = { giverId:string; receiverId:string };
const KEY = "secret-santa-hy-v1";
const clean = (s:string) => s.trim().replace(/\s+/g," ").toLocaleLowerCase("hy");
const makeCode = () => Math.random().toString(36).slice(2,8).toUpperCase();
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{"people":[],"pairs":[],"drawn":false}') as {people:Person[];pairs:Pair[];drawn:boolean}; } catch { return {people:[],pairs:[],drawn:false}; } };

export default function App() {
  const [db,setDb] = useState(load);
  const [tab,setTab] = useState<"home"|"join"|"people"|"result"|"admin">("home");
  const [name,setName] = useState("");
  const [wish,setWish] = useState("");
  const [photo,setPhoto] = useState("");
  const [notice,setNotice] = useState("");
  const [lookupName,setLookupName] = useState("");
  const [lookupCode,setLookupCode] = useState("");
  const [revealed,setRevealed] = useState<Person|null>(null);
  const [adminOpen,setAdminOpen] = useState(false);

  useEffect(()=>{ localStorage.setItem(KEY,JSON.stringify(db)); },[db]);
  const sorted = useMemo(()=>[...db.people].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)),[db.people]);
  const show = (s:string)=>{setNotice(s); window.setTimeout(()=>setNotice(""),4200);};
  const fileChange = (f?:File) => {
    if(!f) return;
    if(!["image/jpeg","image/png","image/webp"].includes(f.type)){show("Ընտրեք JPG, PNG կամ WebP լուսանկար։");return;}
    if(f.size>5*1024*1024){show("Լուսանկարը պետք է լինի մինչև 5 ՄԲ։");return;}
    const reader=new FileReader(); reader.onload=()=>setPhoto(String(reader.result)); reader.readAsDataURL(f);
  };
  const register = () => {
    const n=name.trim().replace(/\s+/g," ");
    if(n.length<2){show("Մուտքագրեք ձեր անունը։");return;}
    if(!photo){show("Ավելացրեք ձեր լուսանկարը։");return;}
    if(db.drawn){show("Գրանցումն ավարտվել է, վիճակահանությունն արդեն կատարվել է։");return;}
    if(db.people.some(p=>clean(p.name)===clean(n))){show("Այս անունով մասնակից արդեն գրանցված է։");return;}
    const person:Person={id:crypto.randomUUID(),name:n,wish:wish.trim().slice(0,300),photo,code:makeCode(),createdAt:new Date().toISOString()};
    setDb(d=>({...d,people:[...d.people,person]})); setName("");setWish("");setPhoto("");setTab("home");
    show("Գրանցումը հաջողվեց։ Պահեք ձեր անձնական հրավերի կոդը։");
    setRevealed(person);
  };
  const findResult = () => {
    const p=db.people.find(x=>clean(x.name)===clean(lookupName)&&x.code===lookupCode.trim().toUpperCase());
    if(!p){show("Անունը կամ հրավերի կոդը սխալ է։");setRevealed(null);return;}
    if(!db.drawn){show("Վիճակահանությունը դեռ չի կատարվել։");return;}
    const pair=db.pairs.find(x=>x.giverId===p.id);
    const target=db.people.find(x=>x.id===pair?.receiverId)||null;
    setRevealed(target); if(!target)show("Արդյունքը չգտնվեց։");
  };
  const draw = () => {
    if(db.people.length<3){show("Վիճակահանության համար անհրաժեշտ է առնվազն 3 մասնակից։");return;}
    const people=[...db.people].sort(()=>Math.random()-.5);
    // A random single cycle guarantees no one receives themselves.
    const pairs=people.map((p,i)=>({giverId:p.id,receiverId:people[(i+1)%people.length].id}));
    setDb(d=>({...d,pairs,drawn:true})); show("Վիճակահանությունն ավարտված է։");
  };
  const reset = () => { if(!window.confirm("Մաքրել այս դիտարկիչի փորձնական տվյալները՞"))return; setDb({people:[],pairs:[],drawn:false});setRevealed(null);show("Տեղային տվյալները մաքրված են։"); };
  const copyCode = async (code:string) => { try { await navigator.clipboard.writeText(code); show("Կոդը պատճենվեց։"); } catch { show("Ձեր հրավերի կոդն է՝ "+code); } };

  return <div className="app-shell">
    <div className="snow-layer" aria-hidden="true">{Array.from({length:26},(_,i)=><i key={i} style={{left:(i*37)%100+"%",animationDelay:(i%9)*-.8+"s",animationDuration:8+(i%7)+"s"}} />)}</div>
    <header className="topbar"><a className="brand" onClick={()=>setTab("home")}><span className="brand-mark"><Gift size={19}/></span><span>ԳԱՂՏՆԻ ՍԱՆՏԱ<small>Տոնական գաղտնիքների խաղ</small></span></a><nav><button className={tab==="people"?"active":""} onClick={()=>setTab("people")}>Մասնակիցներ</button><button className="nav-join" onClick={()=>setTab("join")}>Մասնակցել <ArrowRight size={15}/></button></nav></header>
    <main>
      {tab==="home" && <section className="hero">
        <div className="hero-copy"><div className="eyebrow"><Sparkles size={14}/> ՏՈՆԱԿԱՆ ՀՐԱՎԵՐ</div><h1>Նվիրիր<br/><em>գաղտնի</em> ժպիտ։</h1><p className="lead">Միացիր ընկերներիդ, մասնակցիր գաղտնի վիճակահանությանը և դարձիր ինչ-որ մեկի Սանտան։</p>
          <div className="hero-actions"><button className="primary" onClick={()=>setTab("join")}>Մասնակցել <ArrowRight size={17}/></button><button className="secondary" onClick={()=>setTab("result")}>Ստանալ Սանտա <Gift size={17}/></button></div>
          <div className="stats"><div><b>{db.people.length}</b><span>մասնակից</span></div><div><b>{db.drawn?"✓":"…"}</b><span>վիճակահանություն</span></div><div><b>1:1</b><span>գաղտնի նվեր</span></div></div>
        </div>
        <div className="hero-art"><div className="halo"></div><div className="star s1">✦</div><div className="star s2">✧</div><div className="tree"><div className="tree-top">✦</div><div className="tree-layer l1"></div><div className="tree-layer l2"></div><div className="tree-layer l3"></div><div className="tree-trunk"></div><span className="ornament o1"></span><span className="ornament o2"></span><span className="ornament o3"></span></div><div className="gift-box"><div className="ribbon"></div><div className="bow">∞</div></div><div className="snow-glow"></div></div>
      </section>}
      {tab==="join" && <section className="panel-wrap"><div className="panel-head"><span className="eyebrow">ՔԱՅԼ 01 / 01</span><h2>Միացիր խաղին</h2><p>Լրացրու տվյալներդ և պահիր քո անձնական կոդը։</p></div><div className="form-grid"><div className="photo-upload"><label htmlFor="photo-input" className="photo-drop">{photo?<img src={photo} alt="Նախադիտում"/>:<><Camera size={28}/><b>Ավելացնել լուսանկար</b><span>JPG, PNG կամ WebP · մինչև 5 ՄԲ</span></>}</label><input id="photo-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>fileChange(e.target.files?.[0])}/><small>Լուսանկարը կերևա մասնակիցների պատկերասրահում։</small></div><div className="fields"><label>Անուն և ազգանուն<input value={name} onChange={e=>setName(e.target.value)} placeholder="Օրինակ՝ Անի Հովհաննիսյան" maxLength={70}/></label><label>Նվերի ցանկություն <span className="optional">ոչ պարտադիր</span><textarea value={wish} onChange={e=>setWish(e.target.value)} maxLength={300} placeholder="Ի՞նչ նվեր կուզենայիր ստանալ։"/><small className="counter">{wish.length}/300</small></label><button className="primary full" onClick={register} disabled={db.drawn}>Գրանցվել <ArrowRight size={17}/></button><p className="privacy"><ShieldCheck size={15}/> Տվյալները պահվում են այս սարքի դիտարկիչում՝ փորձնական ռեժիմում։</p></div></div></section>}
      {tab==="people" && <section className="panel-wrap"><div className="panel-head"><span className="eyebrow">ՄԵՐ ԹԻՄԸ</span><h2>Մասնակիցներ</h2><p>Նոր մարդիկ, նոր գաղտնիքներ և մեկ մեծ տոնական խաղ։</p></div>{sorted.length?<div className="people-grid">{sorted.map(p=><article className="person-card" key={p.id}><img src={p.photo} alt=""/><div><b>{p.name}</b><span>Մասնակից</span></div></article>)}</div>:<div className="empty"><Users size={32}/><b>Դեռ մասնակիցներ չկան</b><span>Դարձիր առաջին մասնակիցը։</span><button className="secondary" onClick={()=>setTab("join")}>Մասնակցել</button></div>}</section>}
      {tab==="result" && <section className="panel-wrap result-wrap"><div className="panel-head"><span className="eyebrow">ԳԱՂՏՆԻՔԻ ԲԱՑԱՀԱՅՏՈՒՄ</span><h2>Ո՞վ է քո Սանտան</h2><p>Մուտքագրիր գրանցման ժամանակ ստացած անունն ու անձնական կոդը։</p></div><div className="lookup"><label>Քո անունը<input value={lookupName} onChange={e=>setLookupName(e.target.value)} placeholder="Անուն և ազգանուն"/></label><label>Հրավերի կոդը<input value={lookupCode} onChange={e=>setLookupCode(e.target.value.toUpperCase())} placeholder="Օրինակ՝ A1B2C3" maxLength={6}/></label><button className="primary full" onClick={findResult}>Բացել նվերը <Gift size={17}/></button></div>{revealed && db.drawn && <div className="reveal-card"><div className="reveal-glow"></div><span>ԴՈՒ ՆՎԵՐ ԵՍ ՊԱՏՐԱՍՏՈՒՄ</span><img src={revealed.photo} alt=""/><h3>{revealed.name}</h3><p>{revealed.wish||"Ամենակարևորը՝ նվերը պատրաստիր սիրով։"}</p><div className="secret-note">Պահպանիր գաղտնիքը 🤫</div></div>}</section>}
      {tab==="admin" && <section className="panel-wrap"><div className="panel-head"><span className="eyebrow">ԿԱԶՄԱԿԵՐՊԻՉ</span><h2>Կառավարման վահանակ</h2><p>Փորձնական կառավարման գործիքներ։</p></div><div className="admin-actions"><div className="admin-stat"><b>{db.people.length}</b><span>մասնակից</span></div><div className="admin-stat"><b>{db.drawn?"Կատարված":"Սպասում է"}</b><span>վիճակահանություն</span></div><button className="primary" disabled={db.drawn||db.people.length<3} onClick={()=>{if(window.confirm("Կատարե՞լ վիճակահանությունը։ Այս փորձնական տարբերակում գործողությունը վերջնական է։"))draw();}}>Կատարել վիճակահանություն <WandSparkles size={17}/></button><button className="secondary" onClick={reset}><RefreshCw size={16}/> Մաքրել փորձնական տվյալները</button></div><div className="admin-list">{sorted.map(p=><div className="admin-row" key={p.id}><img src={p.photo}/><div><b>{p.name}</b><small>{p.wish||"Ցանկություն չի նշվել"}</small></div><button onClick={()=>copyCode(p.code)} title="Պատճենել հրավերի կոդը"><Copy size={16}/></button><code>{p.code}</code></div>)}</div>{db.drawn&&<div className="warning">Կազմակերպչի վահանակում բոլոր զույգերը տեսանելի են։ Սա գաղտնիությունը պահպանող իրական սերվերային ռեժիմ չէ։</div>}</section>}
    </main>
    <footer><div className="footer-brand"><Gift size={17}/> ԳԱՂՏՆԻ ՍԱՆՏԱ</div><span>Ստեղծված է տոնական տրամադրությամբ ✦</span><button className="admin-link" onClick={()=>setTab("admin")}>Կազմակերպիչ</button></footer>
    {notice&&<div className="toast" role="status"><span>{notice}</span><button onClick={()=>setNotice("")}><X size={15}/></button></div>}
    {revealed&&!db.drawn&&tab==="home"&&<div className="code-modal"><div className="modal-card"><button className="close" onClick={()=>setRevealed(null)}><X/></button><div className="modal-icon"><Gift size={28}/></div><span className="eyebrow">ԳՐԱՆՑՈՒՄԸ ՀԱՋՈՂՎԵՑ</span><h2>Քո հրավերի կոդը</h2><p>Պահիր այս կոդը։ Այն պետք է արդյունքը ստանալու համար։</p><div className="code-box">{revealed.code}</div><button className="primary full" onClick={()=>copyCode(revealed.code)}><Copy size={16}/> Պատճենել կոդը</button><button className="text-btn" onClick={()=>setRevealed(null)}>Փակել</button></div></div>}
    <div className="demo-tag"><span></span> ՓՈՐՁՆԱԿԱՆ ՏԵՂԱՅԻՆ ՌԵԺԻՄ</div>
  </div>;
}
