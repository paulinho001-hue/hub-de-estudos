import { useState, useEffect, useRef } from "react";

// ─── THEME ────────────────────────────────────────────────────────────────────
const light = {
  bg:"#f7f7f7", surface:"#ffffff", border:"#ebebeb", border2:"#f0f0f0",
  text:"#1a1a1a", muted:"#888", subtle:"#bbb",
  input:"#f3f3f3", inputBorder:"#e5e5e5",
  navBg:"#ffffff", navBorder:"#ebebeb",
  codeBg:"#f7f7f7",
};
const dark = {
  bg:"#111111", surface:"#1c1c1c", border:"#2a2a2a", border2:"#222",
  text:"#eeeeee", muted:"#777", subtle:"#444",
  input:"#252525", inputBorder:"#333",
  navBg:"#161616", navBorder:"#2a2a2a",
  codeBg:"#252525",
};

// ─── API ──────────────────────────────────────────────────────────────────────
async function callClaude(messages, useSearch=false) {
  const body = {
    model:"claude-sonnet-4-20250514",
    max_tokens:1200,
    messages,
  };
  if (useSearch) body.tools = [{ type:"web_search_20250305", name:"web_search" }];
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return data.content?.map(b=>b.type==="text"?b.text:"").join("") || "Sem resposta.";
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const MONTHS = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const DAYS   = ["D","S","T","Q","Q","S","S"];
function daysInMonth(y,m){ return new Date(y,m+1,0).getDate(); }
function firstDay(y,m){ return new Date(y,m,1).getDay(); }
function todayISO(){ const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function todayObj(){ const d=new Date(); return {y:d.getFullYear(),m:d.getMonth(),d:d.getDate()}; }
function daysLeft(iso){ return Math.ceil((new Date(iso)-new Date(todayISO()))/86400000); }
function useLS(key,def){
  const [v,setV]=useState(()=>{ try{ return JSON.parse(localStorage.getItem(key)||"null")??def; }catch{ return def; } });
  useEffect(()=>{ localStorage.setItem(key,JSON.stringify(v)); },[v,key]);
  return [v,setV];
}

// ─── Design tokens factory ────────────────────────────────────────────────────
function mk(t) {
  return {
    input:{ background:t.input, border:`1px solid ${t.inputBorder}`, borderRadius:8,
      color:t.text, padding:"9px 12px", fontSize:14, outline:"none", fontFamily:"inherit", width:"100%" },
    card:{ background:t.surface, border:`1px solid ${t.border}`, borderRadius:12, padding:"18px", marginBottom:10 },
    label:{ fontSize:11, fontWeight:700, color:t.muted, letterSpacing:1, textTransform:"uppercase", marginBottom:8, display:"block" },
    badge:(c)=>({ display:"inline-block", padding:"2px 8px", borderRadius:20, fontSize:11, fontWeight:600, background:c+"22", color:c }),
    btn:(v="primary",c)=>({
      background: v==="primary"?(c||t.text): v==="ghost"?"transparent": t.input,
      color: v==="primary"?"#fff": c||(v==="ghost"?t.text:t.text),
      border: v==="ghost"?`1px solid ${c?c+"44":t.border}`:"none",
      borderRadius:8, padding:"9px 16px", fontSize:13, fontWeight:600,
      cursor:"pointer", fontFamily:"inherit", whiteSpace:"nowrap",
    }),
  };
}

// ─── Shared components ────────────────────────────────────────────────────────
function Input({t,style,...p}){ return <input style={{...mk(t).input,...style}} {...p}/>; }
function Btn({t,v,c,style,...p}){ return <button style={{...mk(t).btn(v,c),...style}} {...p}/>; }
function Sel({t,style,children,...p}){ return <select style={{...mk(t).input,cursor:"pointer",...style}} {...p}>{children}</select>; }

// ─── AI Sheet ─────────────────────────────────────────────────────────────────
function AISheet({ open, onClose, title, getMessages, color="#6366f1", t }) {
  const [text, setText]         = useState("");
  const [loading, setLoading]   = useState(false);
  const [needsSearch, setNeedsSearch] = useState(false);
  const [asked, setAsked]       = useState(false);

  useEffect(()=>{
    if(!open){ setText(""); setNeedsSearch(false); setAsked(false); return; }
    run(false);
  },[open]);

  async function run(withSearch) {
    setLoading(true); setText(""); setNeedsSearch(false); setAsked(false);
    const msgs = getMessages();
    const resp = await callClaude(msgs, withSearch);
    // Detect if Claude flagged insufficient info
    const flags = ["não encontrei","informação insuficiente","não há detalhes suficientes","não tenho informações suficientes","preciso de mais","não consigo responder","material não cobre","não está no material","fora do escopo do material"];
    const lower = resp.toLowerCase();
    const flagged = flags.some(f=>lower.includes(f));
    setText(resp);
    if(flagged && !withSearch) setNeedsSearch(true);
    setLoading(false); setAsked(true);
  }

  if(!open) return null;
  const T = mk(t);
  return (
    <div style={{ position:"fixed", inset:0, zIndex:200, display:"flex", alignItems:"flex-end", background:"#00000055" }} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{
        background:t.surface, borderRadius:"20px 20px 0 0", padding:"24px 24px 32px",
        width:"100%", maxWidth:720, margin:"0 auto",
        maxHeight:"75vh", overflowY:"auto", boxShadow:"0 -8px 48px #0004",
      }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:18 }}>
          <span style={{ fontWeight:700, fontSize:16, color }}>{title}</span>
          <button onClick={onClose} style={{ background:"none", border:"none", cursor:"pointer", fontSize:20, color:t.muted, lineHeight:1 }}>✕</button>
        </div>

        {loading && (
          <div style={{ color:t.muted, fontSize:14, display:"flex", alignItems:"center", gap:8 }}>
            <span style={{ display:"inline-block", animation:"spin 1s linear infinite" }}>⏳</span> Analisando o material…
          </div>
        )}

        {!loading && text && (
          <div style={{ fontSize:14, lineHeight:1.9, color:t.text, whiteSpace:"pre-wrap" }}>{text}</div>
        )}

        {/* Search permission prompt */}
        {!loading && needsSearch && (
          <div style={{ marginTop:20, padding:"16px", background:color+"15", borderRadius:12, border:`1px solid ${color}33` }}>
            <div style={{ fontWeight:600, fontSize:13, color, marginBottom:8 }}>
              ⚠️ O material enviado não cobre tudo que você perguntou.
            </div>
            <div style={{ fontSize:13, color:t.muted, marginBottom:14 }}>
              Posso pesquisar em fontes externas confiáveis (artigos, documentações técnicas) para complementar. Deseja?
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <button onClick={()=>run(true)} style={{ ...T.btn("primary",color), fontSize:13, padding:"8px 16px" }}>
                Sim, pesquisar fora
              </button>
              <button onClick={()=>setNeedsSearch(false)} style={{ ...T.btn("ghost"), fontSize:13, padding:"8px 16px" }}>
                Não, só o material
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── MATERIAIS ────────────────────────────────────────────────────────────────
function Materiais({ t }) {
  const [files, setFiles]         = useLS("hub_files_meta",[]);
  const [fileData, setFileData]   = useState({});   // base64 in memory
  const [activeFile, setActiveFile] = useState(null);
  const [question, setQuestion]   = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetTitle, setSheetTitle] = useState("");
  const [sheetMsgs, setSheetMsgs] = useState(null);
  const [loading, setLoading]     = useState(false);
  const [chat, setChat]           = useState([]);    // [{role,content}]
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatRef = useRef();
  const fileRef = useRef();
  const T = mk(t);

  const activeBase64 = activeFile ? fileData[activeFile] : null;

  const handleUpload = async e => {
    const file = e.target.files[0]; if(!file) return;
    setLoading(true);
    const reader = new FileReader();
    reader.onload = async ev => {
      const base64 = ev.target.result.split(",")[1];
      // Extract preview via Claude
      const res = await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ model:"claude-sonnet-4-20250514", max_tokens:400,
          messages:[{ role:"user", content:[
            { type:"document", source:{type:"base64",media_type:"application/pdf",data:base64} },
            { type:"text", text:"Liste os 4 tópicos principais deste material em até 8 palavras cada, sem formatação extra, separados por quebra de linha." }
          ]}]
        }),
      });
      const d = await res.json();
      const topics = d.content?.map(b=>b.text||"").join("")||"";
      const meta = { id: Date.now().toString(), name: file.name, topics, date: todayISO() };
      setFiles(prev=>[...prev, meta]);
      setFileData(prev=>({...prev,[meta.id]:base64}));
      setActiveFile(meta.id);
      setChat([]);
      setLoading(false);
    };
    reader.readAsDataURL(file);
    e.target.value="";
  };

  const removeFile = id => {
    setFiles(prev=>prev.filter(f=>f.id!==id));
    setFileData(prev=>{ const n={...prev}; delete n[id]; return n; });
    if(activeFile===id){ setActiveFile(null); setChat([]); }
  };

  const openSheet = (title, question) => {
    if(!activeBase64) return;
    const sysPrompt = `Você é um tutor de engenharia. Responda SOMENTE com base no material enviado pelo aluno. Se a resposta não estiver no material, diga claramente "não encontrei essa informação no material enviado". Não invente ou complemente com conhecimento externo.`;
    setSheetTitle(title);
    setSheetMsgs(()=>()=>([
      { role:"user", content:[
        { type:"document", source:{type:"base64",media_type:"application/pdf",data:activeBase64} },
        { type:"text", text: sysPrompt + "\n\n" + question }
      ]}
    ]));
    setSheetOpen(true);
  };

  const sendChat = async () => {
    if(!chatInput.trim()||!activeBase64||chatLoading) return;
    const userMsg = chatInput.trim(); setChatInput("");
    const newChat = [...chat, {role:"user",content:userMsg}];
    setChat(newChat); setChatLoading(true);

    const sysPrompt = `Você é um tutor de engenharia. Responda SOMENTE com base no material enviado. Se a informação não estiver no material, diga "não encontrei essa informação no material enviado" e pergunte se o aluno quer que você pesquise em fontes externas confiáveis. Não invente.`;

    // Build messages array with PDF + conversation
    const msgs = [{
      role:"user",
      content:[
        { type:"document", source:{type:"base64",media_type:"application/pdf",data:activeBase64} },
        { type:"text", text: sysPrompt },
      ]
    },{
      role:"assistant",
      content:"Entendido. Estou pronto para responder apenas com base no material enviado."
    },
    ...newChat.map((m,i)=>{
      // First user msg already has the PDF, rest are plain text
      if(i===0&&m.role==="user") return { role:"user", content: m.content };
      return { role:m.role, content: m.content };
    }).slice(1) // skip first since we rebuilt it above
    ];

    const resp = await callClaude(msgs, false);

    // Check if Claude says it needs external search
    const lower = resp.toLowerCase();
    const needsWeb = ["não encontrei","não está no material","não há informação","não consigo encontrar no material"].some(f=>lower.includes(f));
    setChat(prev=>[...prev, {role:"assistant", content:resp, needsWeb}]);
    setChatLoading(false);
    setTimeout(()=>chatRef.current?.scrollTo(0,99999),100);
  };

  const searchExternal = async (userQ) => {
    setChatLoading(true);
    const sysPrompt = `Você é um tutor de engenharia. O aluno autorizou pesquisa em fontes externas confiáveis. Responda a pergunta: "${userQ}" usando seu conhecimento e busca web se disponível. Cite as fontes.`;
    const resp = await callClaude([{role:"user",content:sysPrompt}], true);
    setChat(prev=>[...prev, {role:"assistant",content:"🔍 **Resultado de fontes externas:**\n\n"+resp}]);
    setChatLoading(false);
    setTimeout(()=>chatRef.current?.scrollTo(0,99999),100);
  };

  const active = files.find(f=>f.id===activeFile);

  return (
    <div style={{ display:"grid", gridTemplateColumns: files.length?"280px 1fr":"1fr", gap:20, height:"calc(100vh - 120px)", minHeight:400 }}>

      {/* Sidebar: file list */}
      {files.length>0 && (
        <div style={{ display:"flex", flexDirection:"column", gap:0, overflowY:"auto" }}>
          <input type="file" accept=".pdf" ref={fileRef} onChange={handleUpload} style={{display:"none"}}/>
          <Btn t={t} style={{ width:"100%", marginBottom:12 }} onClick={()=>fileRef.current.click()}>
            {loading?"Carregando…":"+ Adicionar PDF"}
          </Btn>
          {files.map(f=>(
            <div key={f.id} onClick={()=>{ setActiveFile(f.id); setChat([]); }} style={{
              ...T.card, marginBottom:8, cursor:"pointer", padding:"12px 14px",
              borderColor: f.id===activeFile?"#6366f1":t.border,
              background: f.id===activeFile ? "#6366f108" : t.surface,
            }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                <div style={{ fontSize:13, fontWeight:600, color:t.text, marginBottom:4, wordBreak:"break-word" }}>📄 {f.name}</div>
                <button onClick={e=>{e.stopPropagation();removeFile(f.id);}} style={{ background:"none",border:"none",cursor:"pointer",color:t.muted,fontSize:14,marginLeft:6,flexShrink:0 }}>✕</button>
              </div>
              <div style={{ fontSize:11, color:t.muted }}>{f.date}</div>
              {f.topics && <div style={{ fontSize:11, color:t.muted, marginTop:6, lineHeight:1.6 }}>
                {f.topics.split("\n").slice(0,3).map((tp,i)=>(
                  <div key={i}>· {tp.replace(/^[-•*]\s*/,"")}</div>
                ))}
              </div>}
            </div>
          ))}
        </div>
      )}

      {/* Main area */}
      <div style={{ display:"flex", flexDirection:"column", gap:12, minHeight:0 }}>
        {!activeFile && (
          <div style={{ ...T.card, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", flex:1, textAlign:"center", gap:16 }}>
            <input type="file" accept=".pdf" ref={fileRef} onChange={handleUpload} style={{display:"none"}}/>
            <div style={{ fontSize:40 }}>📂</div>
            <div style={{ fontWeight:600, fontSize:16, color:t.text }}>Carregue um material</div>
            <div style={{ fontSize:13, color:t.muted, maxWidth:300 }}>
              A IA vai trabalhar exclusivamente com o seu arquivo. Ela só busca fontes externas se você autorizar.
            </div>
            <Btn t={t} onClick={()=>fileRef.current.click()}>{loading?"Carregando…":"Selecionar PDF"}</Btn>
          </div>
        )}

        {activeFile && active && (
          <>
            {/* Quick actions */}
            <div style={{ ...T.card, padding:"14px 16px" }}>
              <div style={{ fontSize:12, fontWeight:700, color:t.muted, letterSpacing:1, textTransform:"uppercase", marginBottom:12 }}>
                Ações rápidas — {active.name}
              </div>
              <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                {[
                  ["📋 Resumo", "Faça um resumo completo e estruturado deste material, com todos os tópicos importantes."],
                  ["🎯 Pontos-chave", "Quais são os conceitos mais importantes e difíceis deste material que o aluno deve focar?"],
                  ["❓ Simulado", "Crie 3 questões de fixação baseadas SOMENTE neste material. Sem gabarito."],
                  ["📖 Mapa mental", "Crie um mapa mental textual dos tópicos deste material em formato hierárquico."],
                ].map(([label, q])=>(
                  <Btn key={label} t={t} v="ghost" style={{ fontSize:12 }} onClick={()=>openSheet(label, q)}>{label}</Btn>
                ))}
              </div>
            </div>

            {/* Chat */}
            <div style={{ ...T.card, flex:1, display:"flex", flexDirection:"column", minHeight:0, padding:"14px 16px" }}>
              <div style={{ fontSize:12, fontWeight:700, color:t.muted, letterSpacing:1, textTransform:"uppercase", marginBottom:12 }}>
                Pergunte sobre o material
              </div>
              <div ref={chatRef} style={{ flex:1, overflowY:"auto", display:"flex", flexDirection:"column", gap:12, marginBottom:14, minHeight:120, maxHeight:340 }}>
                {chat.length===0 && (
                  <div style={{ color:t.muted, fontSize:13 }}>Faça uma pergunta sobre {active.name}. A IA responderá apenas com base nesse arquivo.</div>
                )}
                {chat.map((m,i)=>(
                  <div key={i}>
                    <div style={{
                      padding:"10px 14px", borderRadius:10, fontSize:13, lineHeight:1.7,
                      background: m.role==="user" ? "#6366f1" : t.input,
                      color: m.role==="user" ? "#fff" : t.text,
                      alignSelf: m.role==="user"?"flex-end":"flex-start",
                      maxWidth:"90%", marginLeft:m.role==="user"?"auto":"0",
                      whiteSpace:"pre-wrap",
                    }}>{m.content}</div>
                    {m.needsWeb && (
                      <div style={{ marginTop:8, padding:"10px 14px", background:"#f59e0b15", border:"1px solid #f59e0b33", borderRadius:10 }}>
                        <div style={{ fontSize:12, color:"#f59e0b", fontWeight:600, marginBottom:8 }}>
                          ⚠️ Essa informação não está no material. Busco em fontes externas?
                        </div>
                        <div style={{ display:"flex", gap:8 }}>
                          <button onClick={()=>searchExternal(chat[i-1]?.content||"")} style={{ ...T.btn("primary","#f59e0b"), fontSize:12, padding:"6px 12px" }}>
                            Sim, pesquisar
                          </button>
                          <button onClick={()=>setChat(prev=>prev.map((x,j)=>j===i?{...x,needsWeb:false}:x))} style={{ ...T.btn("ghost"), fontSize:12, padding:"6px 12px" }}>
                            Não
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {chatLoading && <div style={{ color:t.muted, fontSize:13 }}>Analisando…</div>}
              </div>
              <div style={{ display:"flex", gap:8 }}>
                <input
                  value={chatInput} onChange={e=>setChatInput(e.target.value)}
                  placeholder="Explique o conceito de..." style={{ ...T.input, flex:1 }}
                  onKeyDown={e=>e.key==="Enter"&&sendChat()}
                />
                <Btn t={t} onClick={sendChat} style={{ padding:"9px 18px" }}>Enviar</Btn>
              </div>
            </div>
          </>
        )}
      </div>

      <AISheet open={sheetOpen} onClose={()=>setSheetOpen(false)} title={sheetTitle} getMessages={sheetMsgs||(() => [])} color="#6366f1" t={t} />
    </div>
  );
}

// ─── OVERVIEW ─────────────────────────────────────────────────────────────────
function Overview({ tasks, provas, trabalhos, t }) {
  const td = todayObj();
  const allItems = [
    ...provas.map(x=>({kind:"prova", date:x.data, label:x.materia})),
    ...trabalhos.map(x=>({kind:"trabalho", date:x.data, label:x.titulo})),
  ].filter(x=>x.date>=todayISO()).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,10);
  const kindColor = k=>({prova:"#f59e0b",trabalho:"#10b981"}[k]||"#999");
  const [view,setView]=useState({y:td.y,m:td.m});
  const total=daysInMonth(view.y,view.m), start=firstDay(view.y,view.m);
  const cells=Array(start).fill(null).concat(Array.from({length:total},(_,i)=>i+1));
  const dotMap={};
  allItems.forEach(x=>{ const k=x.date; if(!dotMap[k]) dotMap[k]=[]; dotMap[k].push(kindColor(x.kind)); });
  const T=mk(t);

  return (
    <div style={{ display:"grid", gridTemplateColumns:"320px 1fr", gap:24 }}>
      {/* Left */}
      <div>
        <div style={{ ...T.card }}>
          <div style={{ fontSize:12, color:t.muted, marginBottom:2 }}>Hoje</div>
          <div style={{ fontSize:17, fontWeight:700, color:t.text, marginBottom:18 }}>
            {new Date().toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"})}
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
            {[{label:"Provas",count:provas.length,color:"#f59e0b"},{label:"Trabalhos",count:trabalhos.length,color:"#10b981"}].map(s=>(
              <div key={s.label} style={{ background:s.color+"12", borderRadius:10, padding:"12px 14px" }}>
                <div style={{ fontSize:22, fontWeight:700, color:s.color }}>{s.count}</div>
                <div style={{ fontSize:12, color:t.muted, marginTop:2 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Mini calendar */}
        <div style={{ ...T.card }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
            <button onClick={()=>setView(v=>v.m===0?{y:v.y-1,m:11}:{y:v.y,m:v.m-1})} style={{ background:"none",border:"none",cursor:"pointer",fontSize:16,color:t.muted }}>‹</button>
            <span style={{ fontWeight:600, fontSize:14, color:t.text }}>{MONTHS[view.m]} {view.y}</span>
            <button onClick={()=>setView(v=>v.m===11?{y:v.y+1,m:0}:{y:v.y,m:v.m+1})} style={{ background:"none",border:"none",cursor:"pointer",fontSize:16,color:t.muted }}>›</button>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:2, textAlign:"center" }}>
            {DAYS.map((d,i)=><div key={i} style={{ fontSize:10, color:t.subtle, paddingBottom:4 }}>{d}</div>)}
            {cells.map((day,i)=>{
              if(!day) return <div key={i}/>;
              const iso=`${view.y}-${String(view.m+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
              const isToday=day===td.d&&view.m===td.m&&view.y===td.y;
              const dots=dotMap[iso];
              return (
                <div key={i} style={{ padding:"4px 0", borderRadius:6, background:isToday?"#6366f1":"transparent" }} title={dots?.join(", ")}>
                  <span style={{ fontSize:12, color:isToday?"#fff":t.text }}>{day}</span>
                  {dots&&<div style={{ display:"flex",justifyContent:"center",gap:2,marginTop:1 }}>
                    {dots.slice(0,3).map((c,j)=><div key={j} style={{ width:4,height:4,borderRadius:"50%",background:c }}/>)}
                  </div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: upcoming */}
      <div style={{ ...T.card }}>
        <span style={T.label}>Próximos eventos</span>
        {allItems.length===0 && <div style={{ color:t.muted, fontSize:13 }}>Nenhum evento futuro cadastrado.</div>}
        {allItems.map((x,i)=>{
          const d=daysLeft(x.date);
          return (
            <div key={i} style={{ display:"flex", alignItems:"center", gap:14, padding:"12px 0", borderBottom:`1px solid ${t.border2}` }}>
              <div style={{ width:40, height:40, borderRadius:10, background:kindColor(x.kind)+"18", display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0 }}>
                {x.kind==="prova"?"📝":"📋"}
              </div>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:14, fontWeight:600, color:t.text }}>{x.label}</div>
                <div style={{ fontSize:12, color:t.muted, marginTop:2 }}>{x.date}</div>
              </div>
              <div style={{ fontSize:13, fontWeight:700, color:d<=3?"#ef4444":d<=7?"#f59e0b":t.muted, flexShrink:0 }}>
                {d===0?"Hoje":d===1?"Amanhã":`${d} dias`}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── PROVAS ───────────────────────────────────────────────────────────────────
function Provas({ t }) {
  const [provas,setProvas]=useLS("hub_provas",[]);
  const [materia,setMateria]=useState(""); const [data,setData]=useState("");
  const [nota,setNota]=useState(""); const [status,setStatus]=useState("agendada");
  const [editIdx,setEditIdx]=useState(null);
  const [sheetOpen,setSheetOpen]=useState(false);
  const T=mk(t);
  const sc=s=>({agendada:"#6366f1",realizada:"#10b981",reprovado:"#ef4444"}[s]||"#999");

  const save=()=>{
    if(!materia.trim()||!data) return;
    const item={materia:materia.trim(),data,nota,status};
    if(editIdx!==null){setProvas(p=>p.map((x,i)=>i===editIdx?item:x));setEditIdx(null);}
    else setProvas(p=>[...p,item]);
    setMateria("");setData("");setNota("");setStatus("agendada");
  };
  const edit=i=>{const p=provas[i];setMateria(p.materia);setData(p.data);setNota(p.nota||"");setStatus(p.status);setEditIdx(i);};
  const remove=i=>{if(editIdx===i)setEditIdx(null);setProvas(p=>p.filter((_,j)=>j!==i));};

  const aiPrompt=()=>{
    const lista=provas.map(p=>`- ${p.materia} (${p.data}) — ${p.status}${p.nota?`, nota ${p.nota}`:""}`).join("\n")||"(Nenhuma prova)";
    return [{role:"user",content:`Você é um tutor de engenharia. Provas do aluno:\n${lista}\n\nCrie um plano de revisão focado, objetivo e encorajador com base nestas informações.`}];
  };

  return (
    <div style={{ display:"grid", gridTemplateColumns:"340px 1fr", gap:24 }}>
      <div>
        <div style={{ ...T.card }}>
          <span style={T.label}>{editIdx!==null?"Editando prova":"Nova prova"}</span>
          <div style={{ display:"flex",flexDirection:"column",gap:10 }}>
            <Input t={t} value={materia} onChange={e=>setMateria(e.target.value)} placeholder="Matéria (ex: Cálculo B)" onKeyDown={e=>e.key==="Enter"&&save()}/>
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
              <Input t={t} type="date" value={data} onChange={e=>setData(e.target.value)}/>
              <Input t={t} type="number" value={nota} onChange={e=>setNota(e.target.value)} placeholder="Nota" min="0" max="10" step="0.1"/>
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"1fr auto",gap:8 }}>
              <Sel t={t} value={status} onChange={e=>setStatus(e.target.value)}>
                <option value="agendada">Agendada</option>
                <option value="realizada">Realizada</option>
                <option value="reprovado">Reprovado</option>
              </Sel>
              <Btn t={t} onClick={save}>{editIdx!==null?"Salvar":"Adicionar"}</Btn>
            </div>
          </div>
        </div>
        <Btn t={t} v="ghost" c="#6366f1" style={{ width:"100%",marginBottom:8 }} onClick={()=>setSheetOpen(true)}>✦ Gerar plano de revisão com IA</Btn>
      </div>
      <div style={{ ...T.card, overflowY:"auto", maxHeight:"calc(100vh - 160px)" }}>
        <span style={T.label}>Provas cadastradas</span>
        {provas.length===0&&<div style={{ color:t.muted,fontSize:13 }}>Nenhuma prova cadastrada.</div>}
        {[...provas].sort((a,b)=>a.data.localeCompare(b.data)).map((p,i)=>(
          <div key={i} style={{ display:"flex",alignItems:"center",gap:12,padding:"12px 0",borderBottom:`1px solid ${t.border2}` }}>
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:600,fontSize:14,color:t.text }}>{p.materia}</div>
              <div style={{ fontSize:12,color:t.muted,marginTop:3,display:"flex",gap:8,alignItems:"center" }}>
                <span>{p.data}</span>
                <span style={T.badge(sc(p.status))}>{p.status}</span>
                {p.nota&&<span style={{ fontWeight:600,color:t.text }}>nota: {p.nota}</span>}
              </div>
            </div>
            <div style={{ display:"flex",gap:6 }}>
              <button onClick={()=>edit(i)} style={{ ...T.btn("ghost"),padding:"5px 10px",fontSize:13 }}>✏</button>
              <button onClick={()=>remove(i)} style={{ ...T.btn("ghost"),padding:"5px 10px",fontSize:13,color:"#ef4444",borderColor:"#ef444422" }}>✕</button>
            </div>
          </div>
        ))}
      </div>
      <AISheet open={sheetOpen} onClose={()=>setSheetOpen(false)} title="Plano de Revisão" getMessages={aiPrompt} color="#6366f1" t={t}/>
    </div>
  );
}

// ─── TRABALHOS ────────────────────────────────────────────────────────────────
function Trabalhos({ t }) {
  const [trabalhos,setTrabalhos]=useLS("hub_trabalhos",[]);
  const [titulo,setTitulo]=useState(""); const [materia,setMateria]=useState("");
  const [data,setData]=useState(""); const [status,setStatus]=useState("pendente");
  const [prog,setProg]=useState(0); const [editIdx,setEditIdx]=useState(null);
  const [sheetOpen,setSheetOpen]=useState(false); const [sheetTarget,setSheetTarget]=useState(null);
  const T=mk(t);
  const sc=s=>({pendente:"#6366f1","em andamento":"#f59e0b",entregue:"#10b981",atrasado:"#ef4444"}[s]||"#999");

  const save=()=>{
    if(!titulo.trim()||!data) return;
    const item={titulo:titulo.trim(),materia:materia.trim(),data,status,prog:Number(prog)};
    if(editIdx!==null){setTrabalhos(t=>t.map((x,i)=>i===editIdx?item:x));setEditIdx(null);}
    else setTrabalhos(t=>[...t,item]);
    setTitulo("");setMateria("");setData("");setStatus("pendente");setProg(0);
  };
  const edit=i=>{const t=trabalhos[i];setTitulo(t.titulo);setMateria(t.materia||"");setData(t.data);setStatus(t.status);setProg(t.prog||0);setEditIdx(i);};
  const remove=i=>{if(editIdx===i)setEditIdx(null);setTrabalhos(t=>t.filter((_,j)=>j!==i));};
  const openAI=tr=>{setSheetTarget(tr);setSheetOpen(true);};
  const aiPrompt=()=> sheetTarget?[{role:"user",content:`Você é um tutor de engenharia. Crie uma estrutura detalhada (cronograma + seções + dicas de produtividade) para o trabalho "${sheetTarget.titulo}" da matéria "${sheetTarget.materia||"engenharia"}". Seja direto e prático.`}]:[];

  return (
    <div style={{ display:"grid", gridTemplateColumns:"340px 1fr", gap:24 }}>
      <div>
        <div style={{ ...T.card }}>
          <span style={T.label}>{editIdx!==null?"Editando trabalho":"Novo trabalho"}</span>
          <div style={{ display:"flex",flexDirection:"column",gap:10 }}>
            <Input t={t} value={titulo} onChange={e=>setTitulo(e.target.value)} placeholder="Título do trabalho" onKeyDown={e=>e.key==="Enter"&&save()}/>
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
              <Input t={t} value={materia} onChange={e=>setMateria(e.target.value)} placeholder="Matéria"/>
              <Input t={t} type="date" value={data} onChange={e=>setData(e.target.value)}/>
            </div>
            <Sel t={t} value={status} onChange={e=>setStatus(e.target.value)}>
              <option value="pendente">Pendente</option>
              <option value="em andamento">Em andamento</option>
              <option value="entregue">Entregue</option>
              <option value="atrasado">Atrasado</option>
            </Sel>
            <div style={{ display:"flex",alignItems:"center",gap:10 }}>
              <span style={{ fontSize:12,color:t.muted,minWidth:70 }}>Progresso</span>
              <input type="range" min="0" max="100" value={prog} onChange={e=>setProg(e.target.value)} style={{ flex:1,accentColor:"#6366f1" }}/>
              <span style={{ fontSize:12,color:t.muted,minWidth:32,textAlign:"right" }}>{prog}%</span>
            </div>
            <Btn t={t} onClick={save}>{editIdx!==null?"Salvar":"Adicionar"}</Btn>
          </div>
        </div>
      </div>
      <div style={{ ...T.card, overflowY:"auto", maxHeight:"calc(100vh - 160px)" }}>
        <span style={T.label}>Trabalhos cadastrados</span>
        {trabalhos.length===0&&<div style={{ color:t.muted,fontSize:13 }}>Nenhum trabalho cadastrado.</div>}
        {[...trabalhos].sort((a,b)=>a.data.localeCompare(b.data)).map((tr,i)=>(
          <div key={i} style={{ padding:"12px 0",borderBottom:`1px solid ${t.border2}` }}>
            <div style={{ display:"flex",alignItems:"flex-start",gap:10 }}>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:600,fontSize:14,color:t.text }}>{tr.titulo}</div>
                <div style={{ fontSize:12,color:t.muted,marginTop:3,display:"flex",gap:8,alignItems:"center",flexWrap:"wrap" }}>
                  {tr.materia&&<span>{tr.materia}</span>}
                  <span>{tr.data}</span>
                  <span style={T.badge(sc(tr.status))}>{tr.status}</span>
                </div>
              </div>
              <div style={{ display:"flex",gap:6,flexShrink:0 }}>
                <button onClick={()=>openAI(tr)} style={{ ...T.btn("ghost","#10b981"),padding:"5px 10px",fontSize:12 }}>IA ✦</button>
                <button onClick={()=>edit(i)} style={{ ...T.btn("ghost"),padding:"5px 10px",fontSize:13 }}>✏</button>
                <button onClick={()=>remove(i)} style={{ ...T.btn("ghost"),padding:"5px 10px",fontSize:13,color:"#ef4444",borderColor:"#ef444422" }}>✕</button>
              </div>
            </div>
            <div style={{ marginTop:10,background:t.border,borderRadius:4,height:4 }}>
              <div style={{ width:`${tr.prog||0}%`,background:"#6366f1",borderRadius:4,height:4,transition:"width .3s" }}/>
            </div>
            <div style={{ fontSize:11,color:t.muted,marginTop:4 }}>{tr.prog||0}% concluído</div>
          </div>
        ))}
      </div>
      <AISheet open={sheetOpen} onClose={()=>setSheetOpen(false)} title={`Estrutura: ${sheetTarget?.titulo||""}`} getMessages={aiPrompt} color="#10b981" t={t}/>
    </div>
  );
}

// ─── APP ──────────────────────────────────────────────────────────────────────
const NAV = [
  {id:"overview",  icon:"🏠", label:"Início"},
  {id:"provas",    icon:"📝", label:"Provas"},
  {id:"trabalhos", icon:"📋", label:"Trabalhos"},
  {id:"materiais", icon:"📚", label:"Materiais"},
];

export default function App() {
  const [tab,setTab]=useState("overview");
  const [dark,setDark]=useLS("hub_dark",false);
  const [provas]    = useLS("hub_provas",[]);
  const [trabalhos] = useLS("hub_trabalhos",[]);
  const [tasks]     = useLS("hub_tasks",[]);
  const th = dark ? dark_theme : light_theme; // resolved below
  const t  = dark ? darkT : lightT;

  const titles={overview:"Início",provas:"Provas",trabalhos:"Trabalhos",materiais:"Materiais"};

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        body{background:${t.bg};font-family:'Inter',sans-serif;transition:background .2s;}
        input,select,button{font-family:'Inter',sans-serif;}
        input[type=date]::-webkit-calendar-picker-indicator{opacity:.4;filter:${dark?"invert(1)":"none"};}
        input[type=range]{height:4px;}
        ::-webkit-scrollbar{width:4px;height:4px;}
        ::-webkit-scrollbar-thumb{background:${t.border};border-radius:4px;}
        @keyframes spin{to{transform:rotate(360deg)}}
      `}</style>
      <div style={{ background:t.bg, minHeight:"100vh", color:t.text, transition:"background .2s, color .2s" }}>
        {/* Sidebar + content layout */}
        <div style={{ display:"flex", minHeight:"100vh" }}>
          {/* Sidebar nav */}
          <div style={{ width:200, background:t.navBg, borderRight:`1px solid ${t.navBorder}`, display:"flex", flexDirection:"column", padding:"24px 12px", flexShrink:0, position:"sticky", top:0, height:"100vh" }}>
            <div style={{ paddingLeft:8, marginBottom:28 }}>
              <div style={{ fontSize:11, color:t.muted, letterSpacing:1, marginBottom:2 }}>PEQUENO GÊNIO</div>
              <div style={{ fontSize:18, fontWeight:700, color:t.text }}>Hub de Estudos</div>
            </div>
            {NAV.map(n=>(
              <button key={n.id} onClick={()=>setTab(n.id)} style={{
                display:"flex", alignItems:"center", gap:10, width:"100%",
                padding:"10px 12px", borderRadius:10, border:"none", cursor:"pointer",
                background: tab===n.id ? "#6366f118" : "transparent",
                color: tab===n.id ? "#6366f1" : t.muted,
                fontWeight: tab===n.id ? 600 : 400, fontSize:14, textAlign:"left",
                marginBottom:2, transition:"all .15s",
              }}>
                <span style={{ fontSize:16 }}>{n.icon}</span>
                {n.label}
              </button>
            ))}
            {/* Dark mode toggle at bottom */}
            <div style={{ marginTop:"auto", paddingTop:16, borderTop:`1px solid ${t.border}` }}>
              <button onClick={()=>setDark(d=>!d)} style={{
                display:"flex", alignItems:"center", gap:8, width:"100%",
                padding:"10px 12px", borderRadius:10, border:"none", cursor:"pointer",
                background:"transparent", color:t.muted, fontSize:13, fontWeight:500,
              }}>
                <span style={{ fontSize:16 }}>{dark?"☀️":"🌙"}</span>
                {dark?"Modo claro":"Modo escuro"}
              </button>
            </div>
          </div>

          {/* Main */}
          <div style={{ flex:1, padding:"28px 32px", overflowY:"auto", minHeight:"100vh" }}>
            <div style={{ marginBottom:24 }}>
              <h1 style={{ fontSize:22, fontWeight:700, color:t.text }}>{titles[tab]}</h1>
            </div>
            {tab==="overview"  && <Overview tasks={tasks} provas={provas} trabalhos={trabalhos} t={t}/>}
            {tab==="provas"    && <Provas t={t}/>}
            {tab==="trabalhos" && <Trabalhos t={t}/>}
            {tab==="materiais" && <Materiais t={t}/>}
          </div>
        </div>
      </div>
    </>
  );
}

// resolve theme aliases after component definitions
const lightT = light;
const darkT  = dark;
const light_theme = light;
const dark_theme  = dark;
