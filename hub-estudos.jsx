import { useState, useEffect, useRef } from "react";

// ─── THEME ────────────────────────────────────────────────────────────────────
const light = {
  bg:"#f4f4f0", surface:"#ffffff", border:"#e8e8e4", border2:"#f0f0ec",
  text:"#1a1a1a", muted:"#888", subtle:"#ccc",
  input:"#f0f0ec", inputBorder:"#e0e0dc",
  navBg:"#ffffff", navBorder:"#e8e8e4",
  codeBg:"#f0f0ec", tag:"#e8e8e4",
};
const dark = {
  bg:"#0f0f0f", surface:"#181818", border:"#282828", border2:"#202020",
  text:"#eeeee8", muted:"#666", subtle:"#333",
  input:"#222222", inputBorder:"#2e2e2e",
  navBg:"#141414", navBorder:"#282828",
  codeBg:"#222222", tag:"#2a2a2a",
};

// ─── API ──────────────────────────────────────────────────────────────────────
async function callClaude(messages, useSearch=false, maxTokens=1400) {
  const body = { model:"claude-sonnet-4-20250514", max_tokens:maxTokens, messages };
  if (useSearch) body.tools = [{ type:"web_search_20250305", name:"web_search" }];
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body),
  });
  const data = await res.json();
  return data.content?.map(b=>b.type==="text"?b.text:"").join("") || "Sem resposta.";
}

async function callClaudeJSON(messages, maxTokens=1600) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({ model:"claude-sonnet-4-20250514", max_tokens:maxTokens, messages }),
  });
  const data = await res.json();
  const raw = data.content?.map(b=>b.type==="text"?b.text:"").join("")||"{}";
  try { return JSON.parse(raw.replace(/```json|```/g,"").trim()); }
  catch { return null; }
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
function copyToClipboard(text){
  navigator.clipboard?.writeText(text).catch(()=>{
    const el=document.createElement("textarea");
    el.value=text; document.body.appendChild(el); el.select();
    document.execCommand("copy"); document.body.removeChild(el);
  });
}

// ─── Design tokens ────────────────────────────────────────────────────────────
function mk(t) {
  return {
    input:{ background:t.input, border:`1px solid ${t.inputBorder}`, borderRadius:8,
      color:t.text, padding:"9px 12px", fontSize:13, outline:"none", fontFamily:"inherit", width:"100%" },
    card:{ background:t.surface, border:`1px solid ${t.border}`, borderRadius:12, padding:"18px", marginBottom:10 },
    label:{ fontSize:10, fontWeight:700, color:t.muted, letterSpacing:1.2, textTransform:"uppercase", marginBottom:10, display:"block" },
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

function Input({t,style,...p}){ return <input style={{...mk(t).input,...style}} {...p}/>; }
function Btn({t,v,c,style,...p}){ return <button style={{...mk(t).btn(v,c),...style}} {...p}/>; }
function Sel({t,style,children,...p}){ return <select style={{...mk(t).input,cursor:"pointer",...style}} {...p}>{children}</select>; }

// ─── AI Sheet ─────────────────────────────────────────────────────────────────
function AISheet({ open, onClose, title, getMessages, color="#6366f1", t, allowExport=false }) {
  const [text, setText]       = useState("");
  const [loading, setLoading] = useState(false);
  const [needsSearch, setNeedsSearch] = useState(false);
  const [copied, setCopied]   = useState(false);

  useEffect(()=>{
    if(!open){ setText(""); setNeedsSearch(false); return; }
    run(false);
  },[open]);

  async function run(withSearch) {
    setLoading(true); setText(""); setNeedsSearch(false);
    const msgs = getMessages();
    const resp = await callClaude(msgs, withSearch);
    const flags = ["não encontrei","informação insuficiente","não há detalhes","não tenho informações suficientes","preciso de mais","não consigo responder","material não cobre","não está no material"];
    const flagged = flags.some(f=>resp.toLowerCase().includes(f));
    setText(resp);
    if(flagged && !withSearch) setNeedsSearch(true);
    setLoading(false);
  }

  const handleExport = () => { copyToClipboard(text); setCopied(true); setTimeout(()=>setCopied(false),2000); };
  if(!open) return null;
  const T = mk(t);
  return (
    <div style={{ position:"fixed", inset:0, zIndex:200, display:"flex", alignItems:"flex-end", background:"#00000066" }} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{
        background:t.surface, borderRadius:"20px 20px 0 0", padding:"24px 24px 32px",
        width:"100%", maxWidth:760, margin:"0 auto", maxHeight:"80vh", overflowY:"auto", boxShadow:"0 -8px 48px #0006",
      }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:18 }}>
          <span style={{ fontWeight:700, fontSize:15, color }}>{title}</span>
          <div style={{ display:"flex", gap:8, alignItems:"center" }}>
            {allowExport && text && !loading && (
              <button onClick={handleExport} style={{ ...T.btn("ghost"), fontSize:12, padding:"6px 12px", color:t.muted }}>
                {copied?"✓ Copiado!":"📋 Copiar"}
              </button>
            )}
            <button onClick={onClose} style={{ background:"none", border:"none", cursor:"pointer", fontSize:20, color:t.muted }}>✕</button>
          </div>
        </div>
        {loading && <div style={{ color:t.muted, fontSize:13, display:"flex", alignItems:"center", gap:8 }}><span style={{ animation:"spin 1s linear infinite", display:"inline-block" }}>⏳</span> Analisando…</div>}
        {!loading && text && <div style={{ fontSize:13, lineHeight:1.9, color:t.text, whiteSpace:"pre-wrap" }}>{text}</div>}
        {!loading && needsSearch && (
          <div style={{ marginTop:20, padding:"16px", background:color+"15", borderRadius:12, border:`1px solid ${color}33` }}>
            <div style={{ fontWeight:600, fontSize:13, color, marginBottom:8 }}>⚠️ O material não cobre tudo.</div>
            <div style={{ fontSize:12, color:t.muted, marginBottom:14 }}>Posso pesquisar em fontes externas confiáveis. Deseja?</div>
            <div style={{ display:"flex", gap:8 }}>
              <button onClick={()=>run(true)} style={{ ...T.btn("primary",color), fontSize:12, padding:"7px 14px" }}>Sim, pesquisar fora</button>
              <button onClick={()=>setNeedsSearch(false)} style={{ ...T.btn("ghost"), fontSize:12, padding:"7px 14px" }}>Não, só o material</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── DEADLINE BANNER ──────────────────────────────────────────────────────────
function DeadlineBanner({ provas, trabalhos, t }) {
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate()+1);
  const tISO = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth()+1).padStart(2,"0")}-${String(tomorrow.getDate()).padStart(2,"0")}`;
  const today = todayISO();
  const urgent = [
    ...provas.map(x=>({...x, kind:"prova", label:x.materia})),
    ...trabalhos.map(x=>({...x, kind:"trabalho", label:x.titulo})),
  ].filter(x=>x.data===today||x.data===tISO);
  if(!urgent.length) return null;
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", padding:"10px 16px", background:"#ef444412", borderRadius:10, border:"1px solid #ef444430", marginBottom:16 }}>
      <span style={{ fontSize:16 }}>🚨</span>
      <span style={{ fontSize:13, fontWeight:600, color:"#ef4444", flex:1 }}>
        {urgent.map((x,i)=><span key={i}>{i>0&&" · "}{x.label} ({x.kind}) — {x.data===today?"HOJE":"AMANHÃ"}</span>)}
      </span>
    </div>
  );
}

// ─── POMODORO ─────────────────────────────────────────────────────────────────
function Pomodoro({ t, provas, trabalhos }) {
  const WORK=25*60, BREAK=5*60;
  const [seconds,setSeconds]=useState(WORK);
  const [running,setRunning]=useState(false);
  const [isBreak,setIsBreak]=useState(false);
  const [sessions,setSessions]=useLS("hub_pomodoro_sessions",[]);
  const [subject,setSubject]=useState("");
  const [totalToday,setTotalToday]=useState(0);
  const intervalRef=useRef(null);
  const T=mk(t);
  useEffect(()=>{ const s=sessions.filter(s=>s.date===todayISO()).reduce((a,s)=>a+s.duration,0); setTotalToday(s); },[sessions]);
  const urgentTask=(()=>{ const all=[...provas.map(x=>({label:x.materia,date:x.data})),...trabalhos.map(x=>({label:x.titulo,date:x.data}))].filter(x=>x.date>=todayISO()).sort((a,b)=>a.date.localeCompare(b.date)); return all[0]?.label||""; })();
  useEffect(()=>{
    if(running){
      intervalRef.current=setInterval(()=>{
        setSeconds(s=>{
          if(s<=1){
            clearInterval(intervalRef.current);
            try{ const ctx=new(window.AudioContext||window.webkitAudioContext)(); const osc=ctx.createOscillator(),gain=ctx.createGain(); osc.connect(gain); gain.connect(ctx.destination); osc.frequency.value=isBreak?440:880; gain.gain.setValueAtTime(0.3,ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+1); osc.start(); osc.stop(ctx.currentTime+1); }catch(e){}
            if(!isBreak){ setSessions(prev=>[...prev,{date:todayISO(),duration:WORK,subject:subject||urgentTask||"Estudo"}]); setTotalToday(prev=>prev+WORK); }
            setIsBreak(b=>!b); setRunning(false); return isBreak?WORK:BREAK;
          }
          return s-1;
        });
      },1000);
    } else clearInterval(intervalRef.current);
    return()=>clearInterval(intervalRef.current);
  },[running,isBreak]);
  const mins=String(Math.floor(seconds/60)).padStart(2,"0");
  const secs_str=String(seconds%60).padStart(2,"0");
  const pct=isBreak?(1-seconds/BREAK)*100:(1-seconds/WORK)*100;
  const color=isBreak?"#10b981":"#6366f1";
  const todayHistory=sessions.filter(s=>s.date===todayISO());
  const subjectMap={}; todayHistory.forEach(s=>{ subjectMap[s.subject]=(subjectMap[s.subject]||0)+s.duration; });
  return (
    <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
      <div style={{ ...T.card, display:"flex", flexDirection:"column", alignItems:"center", gap:16, padding:"28px 24px" }}>
        <div style={{ fontSize:11, fontWeight:700, letterSpacing:1.5, color:t.muted, textTransform:"uppercase" }}>{isBreak?"☕ Pausa":"🎯 Foco"}</div>
        <div style={{ position:"relative", width:140, height:140 }}>
          <svg width="140" height="140" style={{ transform:"rotate(-90deg)" }}>
            <circle cx="70" cy="70" r="62" fill="none" stroke={t.border} strokeWidth="6"/>
            <circle cx="70" cy="70" r="62" fill="none" stroke={color} strokeWidth="6" strokeDasharray={`${2*Math.PI*62}`} strokeDashoffset={`${2*Math.PI*62*(1-pct/100)}`} strokeLinecap="round" style={{ transition:"stroke-dashoffset 1s linear" }}/>
          </svg>
          <div style={{ position:"absolute", inset:0, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center" }}>
            <div style={{ fontSize:32, fontWeight:700, color:t.text, fontVariantNumeric:"tabular-nums" }}>{mins}:{secs_str}</div>
            <div style={{ fontSize:11, color:t.muted }}>{isBreak?"descanso":"pomodoro"}</div>
          </div>
        </div>
        <input value={subject} onChange={e=>setSubject(e.target.value)} placeholder={urgentTask?`Sugerido: ${urgentTask}`:"Qual matéria/assunto?"} style={{ ...T.input, textAlign:"center", fontSize:12 }}/>
        <div style={{ display:"flex", gap:8 }}>
          <button onClick={()=>setRunning(r=>!r)} style={{ ...T.btn("primary",color), padding:"10px 24px", fontSize:14, minWidth:90 }}>{running?"⏸ Pausar":"▶ Iniciar"}</button>
          <button onClick={()=>{ setRunning(false); setSeconds(isBreak?BREAK:WORK); }} style={{ ...T.btn("ghost"), padding:"10px 14px" }}>↺</button>
          <button onClick={()=>{ setRunning(false); setIsBreak(b=>!b); setSeconds(isBreak?WORK:BREAK); }} style={{ ...T.btn("ghost"), padding:"10px 14px", fontSize:12 }}>{isBreak?"→Foco":"→Pausa"}</button>
        </div>
        {urgentTask&&!isBreak&&<div style={{ fontSize:11, color:t.muted, textAlign:"center", padding:"8px 12px", background:t.input, borderRadius:8, width:"100%" }}>📌 Próximo: <strong style={{ color:t.text }}>{urgentTask}</strong></div>}
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
        <div style={{ ...T.card }}>
          <span style={T.label}>Hoje</span>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
            <div style={{ background:"#6366f112", borderRadius:10, padding:"12px" }}><div style={{ fontSize:22, fontWeight:700, color:"#6366f1" }}>{Math.floor(totalToday/60)}</div><div style={{ fontSize:11, color:t.muted, marginTop:2 }}>min estudados</div></div>
            <div style={{ background:"#10b98112", borderRadius:10, padding:"12px" }}><div style={{ fontSize:22, fontWeight:700, color:"#10b981" }}>{todayHistory.length}</div><div style={{ fontSize:11, color:t.muted, marginTop:2 }}>pomodoros</div></div>
          </div>
        </div>
        <div style={{ ...T.card, flex:1 }}>
          <span style={T.label}>Por matéria (hoje)</span>
          {Object.keys(subjectMap).length===0&&<div style={{ color:t.muted, fontSize:12 }}>Nenhuma sessão ainda.</div>}
          {Object.entries(subjectMap).map(([sub,dur])=>(
            <div key={sub} style={{ marginBottom:10 }}>
              <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}><span style={{ fontSize:12, color:t.text }}>{sub}</span><span style={{ fontSize:11, color:t.muted }}>{Math.floor(dur/60)}min</span></div>
              <div style={{ background:t.border, borderRadius:4, height:4 }}><div style={{ width:`${Math.min(100,(dur/(totalToday||1))*100)}%`, background:"#6366f1", borderRadius:4, height:4 }}/></div>
            </div>
          ))}
        </div>
        <Btn t={t} v="ghost" style={{ fontSize:12 }} onClick={()=>setSessions([])}>🗑 Limpar histórico</Btn>
      </div>
    </div>
  );
}

// ─── APRENDER ─────────────────────────────────────────────────────────────────
function Aprender({ t }) {
  const T = mk(t);
  const [mode, setMode] = useState("cards");
  const [topic, setTopic] = useState("");
  const [fileData, setFileData] = useState(null);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);

  const [cards, setCards] = useLS("hub_flashcards", []);
  const [cardIdx, setCardIdx] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [cardResult, setCardResult] = useState({});

  const [mapa, setMapa] = useState(null);
  const [explicacao, setExplicacao] = useState("");
  const [erroInput, setErroInput] = useState("");
  const [erroResp, setErroResp] = useState("");
  const [passoInput, setPassoInput] = useState("");
  const [passos, setPassos] = useState(null);
  const [passoAtual, setPassoAtual] = useState(0);
  const [passoResposta, setPassoResposta] = useState("");
  const [passoFeedback, setPassoFeedback] = useState("");
  const [passoFeedbackLoading, setPassoFeedbackLoading] = useState(false);

  // ── Resumo state ──────────────────────────────────────────────────────────
  const [resumo, setResumo] = useState("");

  const fileRef = useRef();

  const handleFile = e => {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = ev => { setFileData(ev.target.result.split(",")[1]); setFileName(file.name); };
    reader.readAsDataURL(file);
    e.target.value="";
  };

  const buildMsgWithPDF = (text) => {
    if(fileData) return [{ role:"user", content:[
      { type:"document", source:{ type:"base64", media_type:"application/pdf", data:fileData }},
      { type:"text", text }
    ]}];
    return [{ role:"user", content: text }];
  };

  const gerarCards = async () => {
    if(!topic.trim()&&!fileData) return;
    setLoading(true);
    const prompt = `Você é um tutor. ${fileData?"Com base no material PDF enviado, gere":"Gere"} 8 flashcards sobre "${topic||"o conteúdo do material"}". Responda APENAS com JSON válido no formato:
[{"frente":"pergunta curta","verso":"resposta objetiva (máx 3 linhas)"},...]
Nada antes ou depois do JSON.`;
    const result = await callClaudeJSON(buildMsgWithPDF(prompt), 1600);
    if(result && Array.isArray(result)) {
      const newCards = result.map((c,i)=>({...c, id:Date.now()+i, topic:topic||fileName}));
      setCards(prev=>[...prev.filter(c=>c.topic!==(topic||fileName)),...newCards]);
      setCardIdx(0); setCardFlipped(false); setCardResult({});
    }
    setLoading(false);
  };

  const gerarMapa = async () => {
    if(!topic.trim()&&!fileData) return;
    setLoading(true);
    const prompt = `Você é um tutor. ${fileData?"Com base no PDF,":""}Crie um mapa mental sobre "${topic||"o conteúdo do material"}".
Responda APENAS com JSON válido:
{"centro":"${topic||"Tema central"}","ramos":[{"nome":"Ramo","cor":"#hexcolor","subitens":["item1","item2","item3"]},...]}
Use 5 ramos com 3-4 subitens cada. Cores variadas e vibrantes. Nada antes ou depois do JSON.`;
    const result = await callClaudeJSON(buildMsgWithPDF(prompt), 1200);
    if(result) setMapa(result);
    setLoading(false);
  };

  const gerarExplicacao = async () => {
    if(!topic.trim()&&!fileData) return;
    setLoading(true);
    const prompt = `Você é um tutor que explica de forma simples e didática. ${fileData?"Com base no material PDF,":""} Explique "${topic||"o conteúdo do material"}" de forma simples:
1. Comece com uma analogia do dia a dia
2. Explique o conceito central em 2-3 frases simples
3. Dê um exemplo prático concreto
4. Conecte com situações reais
Use linguagem acessível, sem jargão excessivo.`;
    const resp = await callClaude(buildMsgWithPDF(prompt), false, 1200);
    setExplicacao(resp);
    setLoading(false);
  };

  const gerarResumo = async () => {
    if(!topic.trim()&&!fileData) return;
    setLoading(true);
    const prompt = `Você é um tutor especialista. ${fileData?"Com base no material PDF enviado, crie":"Crie"} um resumo completo e estruturado sobre "${topic||"o conteúdo do material"}".

Organize assim:
📌 VISÃO GERAL (2-3 frases)

🔑 CONCEITOS PRINCIPAIS
• Liste os conceitos mais importantes com breve explicação

📐 FÓRMULAS/REGRAS IMPORTANTES (se houver)
• Liste as principais

💡 PONTOS DE ATENÇÃO
• O que costuma confundir ou cair em prova

🔗 CONEXÕES
• Como esse tema se relaciona com outros

Use linguagem clara e objetiva. Máximo 400 palavras.`;
    const resp = await callClaude(buildMsgWithPDF(prompt), false, 1600);
    setResumo(resp);
    setLoading(false);
  };

  const analisarErro = async () => {
    if(!erroInput.trim()) return;
    setLoading(true);
    const prompt = `Você é um tutor especialista em identificar erros conceituais. O aluno disse:

"${erroInput}"

Analise com cuidado e responda em 3 partes:

🔍 ERRO IDENTIFICADO: Qual é o equívoco ou confusão conceitual?
✅ O CORRETO: Explique de forma simples e direta como é na verdade
💡 DICA PARA FIXAR: Uma forma prática de não errar mais isso

Seja específico, direto e encorajador.`;
    const resp = await callClaude([{role:"user",content:prompt}], false, 1200);
    setErroResp(resp);
    setLoading(false);
  };

  const gerarPassos = async () => {
    if(!passoInput.trim()&&!fileData) return;
    setLoading(true);
    const prompt = `Você é um tutor que ensina por etapas. ${fileData?"Com base no PDF,":""}Crie um tutorial passo a passo para ensinar "${passoInput||"o conteúdo do material"}".
Responda APENAS com JSON válido:
{"titulo":"título do tutorial","passos":[{"numero":1,"titulo":"nome do passo","explicacao":"explicação clara e simples do conceito","exemplo":"exemplo prático concreto","pergunta":"pergunta de verificação para o aluno responder"},...]}
Use 5-6 passos progressivos. Nada antes ou depois do JSON.`;
    const result = await callClaudeJSON(buildMsgWithPDF(prompt), 2000);
    if(result) { setPassos(result); setPassoAtual(0); setPassoResposta(""); setPassoFeedback(""); }
    setLoading(false);
  };

  const verificarResposta = async () => {
    if(!passoResposta.trim()||!passos) return;
    setPassoFeedbackLoading(true);
    const passo = passos.passos[passoAtual];
    const prompt = `Você é um tutor. O aluno está aprendendo "${passos.titulo}".

Passo atual: "${passo.titulo}"
Explicação dada: "${passo.explicacao}"
Pergunta feita: "${passo.pergunta}"
Resposta do aluno: "${passoResposta}"

Avalie a resposta em 2-3 frases. Se correta: elogie e confirme. Se errada: corrija gentilmente. Seja encorajador. Termine com "✅ Continue!" se correto ou "💪 Tente de novo ou avance!" se precisar melhorar.`;
    const resp = await callClaude([{role:"user",content:prompt}], false, 600);
    setPassoFeedback(resp);
    setPassoFeedbackLoading(false);
  };

  const topicsWithCards = [...new Set(cards.map(c=>c.topic))];
  const currentCards = cards.filter(c=>c.topic===(topic||topicsWithCards[0]));
  const displayCards = currentCards.length>0 ? currentCards : cards;

  const MODES = [
    {id:"cards",   icon:"🃏", label:"Flashcards",        color:"#6366f1"},
    {id:"resumo",  icon:"📄", label:"Resumo",             color:"#06b6d4"},
    {id:"mapa",    icon:"🗺️",  label:"Mapa Mental",       color:"#8b5cf6"},
    {id:"explicar",icon:"💡", label:"Explicação Simples", color:"#f59e0b"},
    {id:"erros",   icon:"🔍", label:"Identificar Erros",  color:"#ef4444"},
    {id:"passos",  icon:"🪜", label:"Passo a Passo",      color:"#10b981"},
  ];

  const showTopInput = mode!=="erros" && mode!=="passos";

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
      <div style={{ ...T.card, padding:"16px 18px" }}>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:14 }}>
          {MODES.map(m=>(
            <button key={m.id} onClick={()=>setMode(m.id)} style={{
              ...T.btn(mode===m.id?"primary":"ghost", m.color),
              fontSize:12, padding:"7px 14px",
              background: mode===m.id ? m.color : "transparent",
            }}>{m.icon} {m.label}</button>
          ))}
        </div>

        {showTopInput && (
          <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap" }}>
            <input value={topic} onChange={e=>setTopic(e.target.value)}
              placeholder="Digite o tema (ex: Transformada de Laplace)…"
              style={{ ...T.input, flex:1 }}
              onKeyDown={e=>{
                if(e.key!=="Enter") return;
                if(mode==="cards") gerarCards();
                else if(mode==="mapa") gerarMapa();
                else if(mode==="explicar") gerarExplicacao();
                else if(mode==="resumo") gerarResumo();
              }}
            />
            <input type="file" accept=".pdf" ref={fileRef} onChange={handleFile} style={{display:"none"}}/>
            <button onClick={()=>fileRef.current.click()} style={{ ...T.btn("ghost"), fontSize:12, padding:"9px 14px", color:fileData?"#6366f1":t.muted, borderColor:fileData?"#6366f144":t.border }}>
              {fileData?`📄 ${fileName.slice(0,16)}…`:"📎 PDF"}
            </button>
            {fileData&&<button onClick={()=>{ setFileData(null); setFileName(""); }} style={{ ...T.btn("ghost"), fontSize:12, padding:"9px 10px", color:"#ef4444" }}>✕</button>}
            {mode==="cards"&&<Btn t={t} c="#6366f1" onClick={gerarCards} style={{ padding:"9px 18px" }}>{loading?"Gerando…":"Gerar Cards"}</Btn>}
            {mode==="resumo"&&<Btn t={t} c="#06b6d4" onClick={gerarResumo} style={{ padding:"9px 18px" }}>{loading?"Gerando…":"Gerar Resumo"}</Btn>}
            {mode==="mapa"&&<Btn t={t} c="#8b5cf6" onClick={gerarMapa} style={{ padding:"9px 18px" }}>{loading?"Gerando…":"Gerar Mapa"}</Btn>}
            {mode==="explicar"&&<Btn t={t} c="#f59e0b" onClick={gerarExplicacao} style={{ padding:"9px 18px" }}>{loading?"Gerando…":"Explicar"}</Btn>}
          </div>
        )}
      </div>

      {/* ── RESUMO ──────────────────────────────────────────────────────── */}
      {mode==="resumo" && (
        <div style={{ ...T.card, padding:"24px" }}>
          {loading&&<div style={{ textAlign:"center", color:t.muted, padding:"40px 0", fontSize:13 }}><span style={{ display:"inline-block", animation:"spin 1s linear infinite", fontSize:24 }}>⏳</span><div style={{ marginTop:12 }}>Gerando resumo…</div></div>}
          {!resumo&&!loading&&<div style={{ textAlign:"center", color:t.muted, padding:"40px 0" }}><div style={{ fontSize:36, marginBottom:12 }}>📄</div><div style={{ fontSize:13 }}>Digite um tema e clique em "Gerar Resumo".</div></div>}
          {resumo&&!loading&&(
            <div>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
                <div style={{ fontWeight:700, fontSize:15, color:"#06b6d4" }}>📄 {topic||"Resumo"}</div>
                <div style={{ display:"flex", gap:8 }}>
                  <button onClick={()=>copyToClipboard(resumo)} style={{ ...T.btn("ghost"), fontSize:12, padding:"6px 12px", color:t.muted }}>📋 Copiar</button>
                  <button onClick={gerarResumo} style={{ ...T.btn("ghost","#06b6d4"), fontSize:12, padding:"6px 12px" }}>↺ Regenerar</button>
                </div>
              </div>
              <div style={{ fontSize:14, lineHeight:2, color:t.text, whiteSpace:"pre-wrap", background:t.input, borderRadius:10, padding:"18px 20px" }}>
                {resumo}
              </div>
              <div style={{ marginTop:16, display:"flex", gap:8, flexWrap:"wrap" }}>
                {["Resumir ainda mais","Focar nas fórmulas","Criar questões de revisão"].map(opt=>(
                  <button key={opt} onClick={async()=>{
                    setLoading(true);
                    const resp = await callClaude([{role:"user",content:`Sobre "${topic}": ${opt}. Com base neste resumo:\n\n${resumo}`}],false,800);
                    setResumo(prev=>prev+"\n\n---\n\n"+resp);
                    setLoading(false);
                  }} style={{ ...T.btn("ghost"), fontSize:11, padding:"5px 12px" }}>{opt}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── CARDS ───────────────────────────────────────────────────────── */}
      {mode==="cards" && (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
            {topicsWithCards.length>0&&(
              <div style={{ ...T.card, padding:"14px" }}>
                <span style={T.label}>Temas salvos</span>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                  {topicsWithCards.map(tp=>(
                    <button key={tp} onClick={()=>{ setTopic(tp); setCardIdx(0); setCardFlipped(false); setCardResult({}); }} style={{
                      ...T.btn("ghost"), fontSize:11, padding:"4px 10px",
                      borderColor: topic===tp?"#6366f144":t.border,
                      color: topic===tp?"#6366f1":t.muted,
                    }}>{tp}</button>
                  ))}
                </div>
              </div>
            )}
            {displayCards.length>0&&(
              <div style={{ ...T.card, padding:"14px" }}>
                <span style={T.label}>Sessão atual</span>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8 }}>
                  {[
                    {label:"Total",count:displayCards.length,color:t.muted},
                    {label:"Acertei",count:Object.values(cardResult).filter(v=>v==="ok").length,color:"#10b981"},
                    {label:"Errei",count:Object.values(cardResult).filter(v=>v==="errei").length,color:"#ef4444"},
                  ].map(s=>(
                    <div key={s.label} style={{ background:s.color+"18", borderRadius:8, padding:"10px", textAlign:"center" }}>
                      <div style={{ fontSize:20, fontWeight:700, color:s.color }}>{s.count}</div>
                      <div style={{ fontSize:10, color:t.muted, marginTop:2 }}>{s.label}</div>
                    </div>
                  ))}
                </div>
                {Object.keys(cardResult).length>0&&(
                  <button onClick={()=>{ setCardIdx(0); setCardFlipped(false); setCardResult({}); }} style={{ ...T.btn("ghost"), fontSize:12, padding:"6px 12px", marginTop:10, width:"100%" }}>
                    🔄 Reiniciar sessão
                  </button>
                )}
              </div>
            )}
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
            {displayCards.length===0&&!loading&&(
              <div style={{ ...T.card, textAlign:"center", padding:"40px 20px", color:t.muted }}>
                <div style={{ fontSize:36, marginBottom:12 }}>🃏</div>
                <div style={{ fontSize:13 }}>Digite um tema e clique em "Gerar Cards".</div>
              </div>
            )}
            {loading&&(
              <div style={{ ...T.card, textAlign:"center", padding:"40px 20px", color:t.muted, fontSize:13 }}>
                <span style={{ display:"inline-block", animation:"spin 1s linear infinite", fontSize:24 }}>⏳</span>
                <div style={{ marginTop:12 }}>Gerando flashcards…</div>
              </div>
            )}
            {displayCards.length>0&&!loading&&(()=>{
              const card = displayCards[cardIdx];
              const res = cardResult[cardIdx];
              return (
                <>
                  <div onClick={()=>setCardFlipped(f=>!f)} style={{
                    ...T.card, cursor:"pointer", minHeight:180,
                    display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
                    textAlign:"center", padding:"28px 24px", gap:12,
                    background: res==="ok"?"#10b98108":res==="errei"?"#ef444408":t.surface,
                    borderColor: res==="ok"?"#10b98144":res==="errei"?"#ef444444":"#6366f133",
                    transition:"all .2s", userSelect:"none",
                  }}>
                    <div style={{ fontSize:10, fontWeight:700, letterSpacing:1.5, color:"#6366f1", textTransform:"uppercase" }}>
                      {cardFlipped?"VERSO":"FRENTE"} · {cardIdx+1}/{displayCards.length}
                    </div>
                    <div style={{ fontSize:15, fontWeight:cardFlipped?400:600, color:t.text, lineHeight:1.6 }}>
                      {cardFlipped ? card.verso : card.frente}
                    </div>
                    {!cardFlipped&&<div style={{ fontSize:11, color:t.subtle }}>Clique para ver a resposta</div>}
                  </div>
                  {cardFlipped&&!res&&(
                    <div style={{ display:"flex", gap:8 }}>
                      <button onClick={()=>{ setCardResult(r=>({...r,[cardIdx]:"ok"})); setTimeout(()=>{ if(cardIdx<displayCards.length-1){setCardIdx(i=>i+1);setCardFlipped(false);} },400); }}
                        style={{ ...T.btn("primary","#10b981"), flex:1, fontSize:13 }}>✓ Acertei</button>
                      <button onClick={()=>{ setCardResult(r=>({...r,[cardIdx]:"errei"})); setTimeout(()=>{ if(cardIdx<displayCards.length-1){setCardIdx(i=>i+1);setCardFlipped(false);} },400); }}
                        style={{ ...T.btn("primary","#ef4444"), flex:1, fontSize:13 }}>✗ Errei</button>
                    </div>
                  )}
                  <div style={{ display:"flex", gap:8, justifyContent:"center" }}>
                    <button onClick={()=>{ if(cardIdx>0){setCardIdx(i=>i-1);setCardFlipped(false);} }} style={{ ...T.btn("ghost"), padding:"7px 14px", fontSize:13 }} disabled={cardIdx===0}>‹ Ant</button>
                    <button onClick={()=>{ if(cardIdx<displayCards.length-1){setCardIdx(i=>i+1);setCardFlipped(false);} }} style={{ ...T.btn("ghost"), padding:"7px 14px", fontSize:13 }} disabled={cardIdx===displayCards.length-1}>Próx ›</button>
                    <button onClick={()=>{ if(window.confirm("Apagar todos os cards deste tema?")) setCards(prev=>prev.filter(c=>c.topic!==card.topic)); }} style={{ ...T.btn("ghost"), padding:"7px 10px", fontSize:12, color:"#ef4444" }}>🗑</button>
                  </div>
                  <div style={{ ...T.card, padding:"14px" }}>
                    <span style={T.label}>Todos os cards ({displayCards.length})</span>
                    <div style={{ display:"flex", flexDirection:"column", gap:6, maxHeight:220, overflowY:"auto" }}>
                      {displayCards.map((c,i)=>(
                        <div key={i} onClick={()=>{ setCardIdx(i); setCardFlipped(false); }} style={{
                          padding:"8px 12px", borderRadius:8, cursor:"pointer", fontSize:12,
                          background: i===cardIdx?"#6366f112":t.input,
                          borderLeft:`3px solid ${cardResult[i]==="ok"?"#10b981":cardResult[i]==="errei"?"#ef4444":i===cardIdx?"#6366f1":"transparent"}`,
                          color:t.text,
                        }}>{c.frente}</div>
                      ))}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* ── MAPA MENTAL ─────────────────────────────────────────────────── */}
      {mode==="mapa" && (
        <div style={{ ...T.card, padding:"24px" }}>
          {loading&&<div style={{ textAlign:"center", color:t.muted, padding:"40px 0", fontSize:13 }}><span style={{ display:"inline-block", animation:"spin 1s linear infinite", fontSize:24 }}>⏳</span><div style={{ marginTop:12 }}>Construindo mapa mental…</div></div>}
          {!mapa&&!loading&&<div style={{ textAlign:"center", color:t.muted, padding:"40px 0" }}><div style={{ fontSize:36, marginBottom:12 }}>🗺️</div><div style={{ fontSize:13 }}>Digite um tema e clique em "Gerar Mapa".</div></div>}
          {mapa&&!loading&&(()=>{
            const W=700, H=460, cx=W/2, cy=H/2;
            const R=170, rOuter=54;
            const n=mapa.ramos?.length||0;
            return (
              <div>
                <div style={{ fontWeight:700, fontSize:16, color:t.text, marginBottom:18, textAlign:"center" }}>🗺️ {mapa.centro}</div>
                <div style={{ overflowX:"auto" }}>
                  <svg width={W} height={H} style={{ display:"block", margin:"0 auto", maxWidth:"100%" }}>
                    {mapa.ramos?.map((ramo,i)=>{
                      const angle=((2*Math.PI)/n)*i - Math.PI/2;
                      const bx=cx+R*Math.cos(angle), by=cy+R*Math.sin(angle);
                      const subR=110;
                      return (
                        <g key={i}>
                          <line x1={cx} y1={cy} x2={bx} y2={by} stroke={ramo.cor} strokeWidth="2.5" opacity="0.5"/>
                          <circle cx={bx} cy={by} r={rOuter} fill={ramo.cor+"22"} stroke={ramo.cor} strokeWidth="1.5"/>
                          <text x={bx} y={by} textAnchor="middle" dominantBaseline="middle" fontSize="11" fontWeight="700" fill={ramo.cor}>
                            {ramo.nome.length>12?ramo.nome.slice(0,12)+"…":ramo.nome}
                          </text>
                          {ramo.subitens?.map((sub,j)=>{
                            const subAngle=angle+(j-(ramo.subitens.length-1)/2)*0.55;
                            const sx=bx+subR*Math.cos(subAngle), sy=by+subR*Math.sin(subAngle);
                            return (
                              <g key={j}>
                                <line x1={bx} y1={by} x2={sx} y2={sy} stroke={ramo.cor} strokeWidth="1.5" opacity="0.35" strokeDasharray="3,2"/>
                                <rect x={sx-34} y={sy-12} width="68" height="24" rx="6" fill={t.surface} stroke={ramo.cor} strokeWidth="1" opacity="0.9"/>
                                <text x={sx} y={sy} textAnchor="middle" dominantBaseline="middle" fontSize="9" fill={t.text}>
                                  {sub.length>14?sub.slice(0,14)+"…":sub}
                                </text>
                              </g>
                            );
                          })}
                        </g>
                      );
                    })}
                    <circle cx={cx} cy={cy} r={58} fill="#6366f1"/>
                    <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fontSize="12" fontWeight="700" fill="#fff">
                      {mapa.centro?.length>10?mapa.centro.slice(0,10)+"…":mapa.centro}
                    </text>
                  </svg>
                </div>
                <div style={{ marginTop:20, display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))", gap:12 }}>
                  {mapa.ramos?.map((ramo,i)=>(
                    <div key={i} style={{ background:ramo.cor+"12", border:`1px solid ${ramo.cor}33`, borderRadius:10, padding:"12px 14px" }}>
                      <div style={{ fontWeight:700, fontSize:13, color:ramo.cor, marginBottom:8 }}>{ramo.nome}</div>
                      {ramo.subitens?.map((s,j)=><div key={j} style={{ fontSize:11, color:t.text, marginBottom:3 }}>· {s}</div>)}
                    </div>
                  ))}
                </div>
                <div style={{ display:"flex", gap:8, marginTop:14 }}>
                  <button onClick={()=>{ const txt=`${mapa.centro}\n\n${mapa.ramos?.map(r=>`▸ ${r.nome}\n${r.subitens?.map(s=>`  · ${s}`).join("\n")}`).join("\n\n")}`; copyToClipboard(txt); }} style={{ ...T.btn("ghost"), fontSize:12, padding:"7px 14px", color:t.muted }}>📋 Copiar Texto</button>
                  <button onClick={gerarMapa} style={{ ...T.btn("ghost","#8b5cf6"), fontSize:12, padding:"7px 14px" }}>↺ Regenerar</button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ── EXPLICAÇÃO ──────────────────────────────────────────────────── */}
      {mode==="explicar" && (
        <div style={{ ...T.card, padding:"24px" }}>
          {loading&&<div style={{ textAlign:"center", color:t.muted, padding:"40px 0", fontSize:13 }}><span style={{ display:"inline-block", animation:"spin 1s linear infinite", fontSize:24 }}>⏳</span><div style={{ marginTop:12 }}>Preparando explicação…</div></div>}
          {!explicacao&&!loading&&<div style={{ textAlign:"center", color:t.muted, padding:"40px 0" }}><div style={{ fontSize:36, marginBottom:12 }}>💡</div><div style={{ fontSize:13 }}>Digite um conceito e clique em "Explicar".</div></div>}
          {explicacao&&!loading&&(
            <div>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
                <div style={{ fontWeight:700, fontSize:15, color:"#f59e0b" }}>💡 {topic||"Explicação"}</div>
                <div style={{ display:"flex", gap:8 }}>
                  <button onClick={()=>copyToClipboard(explicacao)} style={{ ...T.btn("ghost"), fontSize:12, padding:"6px 12px", color:t.muted }}>📋 Copiar</button>
                  <button onClick={gerarExplicacao} style={{ ...T.btn("ghost","#f59e0b"), fontSize:12, padding:"6px 12px" }}>↺ Regenerar</button>
                </div>
              </div>
              <div style={{ fontSize:14, lineHeight:2, color:t.text, whiteSpace:"pre-wrap", background:t.input, borderRadius:10, padding:"18px 20px" }}>
                {explicacao}
              </div>
              <div style={{ marginTop:16, padding:"14px", background:"#f59e0b10", borderRadius:10, border:"1px solid #f59e0b22" }}>
                <div style={{ fontSize:12, color:"#f59e0b", fontWeight:600, marginBottom:10 }}>📚 Quer aprofundar?</div>
                <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                  {["Dar outro exemplo","Explicar ainda mais simples","Criar flashcard disso"].map(opt=>(
                    <button key={opt} onClick={async()=>{
                      setLoading(true);
                      const resp = await callClaude([{role:"user",content:`Sobre "${topic}": ${opt}. Seja direto e simples.`}],false,800);
                      setExplicacao(prev=>prev+"\n\n---\n\n"+resp);
                      setLoading(false);
                    }} style={{ ...T.btn("ghost"), fontSize:11, padding:"5px 12px" }}>{opt}</button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── IDENTIFICAR ERROS ───────────────────────────────────────────── */}
      {mode==="erros" && (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
          <div style={{ ...T.card, padding:"20px" }}>
            <span style={T.label}>🔍 O que você tentou resolver ou entendeu?</span>
            <textarea value={erroInput} onChange={e=>setErroInput(e.target.value)}
              placeholder={"Cole aqui sua tentativa de resolução ou raciocínio.\n\nExemplo:\n'Eu acho que a segunda lei de Newton é F=ma mas não entendi por que a massa precisa ser constante'\n\nou cole um exercício que errou com sua resposta."}
              style={{ ...T.input, minHeight:200, resize:"vertical", lineHeight:1.7, marginBottom:14 }}
            />
            <Btn t={t} c="#ef4444" style={{ width:"100%" }} onClick={analisarErro}>{loading?"Analisando…":"🔍 Analisar meu raciocínio"}</Btn>
          </div>
          <div style={{ ...T.card, padding:"20px" }}>
            {loading&&<div style={{ textAlign:"center", color:t.muted, padding:"40px 0", fontSize:13 }}><span style={{ display:"inline-block", animation:"spin 1s linear infinite", fontSize:24 }}>⏳</span><div style={{ marginTop:12 }}>Identificando erros…</div></div>}
            {!erroResp&&!loading&&(
              <div style={{ textAlign:"center", color:t.muted, padding:"40px 20px" }}>
                <div style={{ fontSize:36, marginBottom:12 }}>🔍</div>
                <div style={{ fontSize:13 }}>A IA vai identificar o erro, corrigir e dar uma dica para fixar.</div>
              </div>
            )}
            {erroResp&&!loading&&(
              <div>
                <div style={{ fontWeight:700, fontSize:14, color:"#ef4444", marginBottom:14 }}>Análise do seu raciocínio</div>
                <div style={{ fontSize:13, lineHeight:1.9, color:t.text, whiteSpace:"pre-wrap" }}>{erroResp}</div>
                <div style={{ display:"flex", gap:8, marginTop:16 }}>
                  <button onClick={()=>copyToClipboard(erroResp)} style={{ ...T.btn("ghost"), fontSize:12, padding:"7px 12px", color:t.muted }}>📋 Copiar</button>
                  <button onClick={()=>{ setErroResp(""); setErroInput(""); }} style={{ ...T.btn("ghost"), fontSize:12, padding:"7px 12px" }}>↩ Nova análise</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── PASSO A PASSO ───────────────────────────────────────────────── */}
      {mode==="passos" && (
        <div style={{ display:"grid", gridTemplateColumns:"300px 1fr", gap:16 }}>
          <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
            <div style={{ ...T.card, padding:"16px" }}>
              <span style={T.label}>🪜 O que quer aprender?</span>
              <textarea value={passoInput} onChange={e=>setPassoInput(e.target.value)}
                placeholder={"Exemplo:\n\nComo resolver equações diferenciais\n\nComo calcular transformada de Fourier\n\nComo analisar circuito RC"}
                style={{ ...T.input, minHeight:120, resize:"vertical", lineHeight:1.7, marginBottom:12 }}
              />
              <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:12 }}>
                <input type="file" accept=".pdf" ref={fileRef} onChange={handleFile} style={{display:"none"}}/>
                <button onClick={()=>fileRef.current.click()} style={{ ...T.btn("ghost"), fontSize:11, padding:"6px 10px", color:fileData?"#10b981":t.muted }}>
                  {fileData?`📄 ${fileName.slice(0,14)}…`:"📎 Usar PDF"}
                </button>
                {fileData&&<button onClick={()=>{ setFileData(null); setFileName(""); }} style={{ ...T.btn("ghost"), fontSize:11, padding:"6px 8px", color:"#ef4444" }}>✕</button>}
              </div>
              <Btn t={t} c="#10b981" style={{ width:"100%" }} onClick={gerarPassos}>{loading?"Gerando…":"Criar tutorial"}</Btn>
            </div>
            {passos&&(
              <div style={{ ...T.card, padding:"14px" }}>
                <span style={T.label}>Progresso</span>
                {passos.passos?.map((p,i)=>(
                  <div key={i} onClick={()=>{ setPassoAtual(i); setPassoResposta(""); setPassoFeedback(""); }} style={{
                    display:"flex", alignItems:"center", gap:10, padding:"8px 10px", borderRadius:8, cursor:"pointer", marginBottom:4,
                    background: i===passoAtual?"#10b98110":t.input,
                    border:`1px solid ${i===passoAtual?"#10b98144":t.border}`,
                  }}>
                    <div style={{
                      width:22, height:22, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center",
                      background: i<passoAtual?"#10b981":i===passoAtual?"#6366f1":t.border,
                      color:"#fff", fontSize:11, fontWeight:700, flexShrink:0,
                    }}>{i<passoAtual?"✓":i+1}</div>
                    <span style={{ fontSize:12, color:i===passoAtual?t.text:t.muted }}>{p.titulo}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            {loading&&<div style={{ ...T.card, textAlign:"center", padding:"60px 20px", color:t.muted, fontSize:13 }}><span style={{ display:"inline-block", animation:"spin 1s linear infinite", fontSize:28 }}>⏳</span><div style={{ marginTop:14 }}>Montando tutorial…</div></div>}
            {!passos&&!loading&&(
              <div style={{ ...T.card, textAlign:"center", padding:"60px 20px", color:t.muted }}>
                <div style={{ fontSize:36, marginBottom:12 }}>🪜</div>
                <div style={{ fontSize:13 }}>Configure o tema ao lado e clique em "Criar tutorial".</div>
              </div>
            )}
            {passos&&!loading&&(()=>{
              const passo = passos.passos?.[passoAtual];
              if(!passo) return null;
              return (
                <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                  <div style={{ ...T.card, padding:"16px 20px", background:"#10b98108", borderColor:"#10b98133" }}>
                    <div style={{ fontSize:11, color:"#10b981", fontWeight:700, letterSpacing:1, textTransform:"uppercase", marginBottom:6 }}>
                      Passo {passoAtual+1} de {passos.passos.length} · {passos.titulo}
                    </div>
                    <div style={{ fontSize:16, fontWeight:700, color:t.text }}>{passo.titulo}</div>
                  </div>
                  <div style={{ ...T.card, padding:"18px 20px" }}>
                    <span style={T.label}>📖 Explicação</span>
                    <div style={{ fontSize:14, lineHeight:1.9, color:t.text, whiteSpace:"pre-wrap" }}>{passo.explicacao}</div>
                  </div>
                  <div style={{ ...T.card, padding:"18px 20px", background:"#6366f108", borderColor:"#6366f133" }}>
                    <span style={{ ...T.label, color:"#6366f1" }}>💡 Exemplo prático</span>
                    <div style={{ fontSize:13, lineHeight:1.8, color:t.text, whiteSpace:"pre-wrap", fontFamily:"monospace", background:t.input, padding:"12px 14px", borderRadius:8 }}>{passo.exemplo}</div>
                  </div>
                  <div style={{ ...T.card, padding:"18px 20px" }}>
                    <span style={T.label}>✏️ Verifique seu entendimento</span>
                    <div style={{ fontSize:14, fontWeight:600, color:t.text, marginBottom:12 }}>{passo.pergunta}</div>
                    <textarea value={passoResposta} onChange={e=>setPassoResposta(e.target.value)}
                      placeholder="Digite sua resposta aqui…"
                      style={{ ...T.input, minHeight:80, resize:"vertical", lineHeight:1.6, marginBottom:10 }}
                    />
                    <Btn t={t} c="#10b981" onClick={verificarResposta} style={{ fontSize:13 }}>
                      {passoFeedbackLoading?"Verificando…":"✓ Verificar resposta"}
                    </Btn>
                    {passoFeedback&&(
                      <div style={{ marginTop:12, padding:"14px 16px", background:"#10b98110", border:"1px solid #10b98133", borderRadius:10, fontSize:13, lineHeight:1.8, color:t.text, whiteSpace:"pre-wrap" }}>
                        {passoFeedback}
                      </div>
                    )}
                  </div>
                  <div style={{ display:"flex", gap:8 }}>
                    {passoAtual>0&&(
                      <button onClick={()=>{ setPassoAtual(i=>i-1); setPassoResposta(""); setPassoFeedback(""); }} style={{ ...T.btn("ghost"), flex:1, fontSize:13 }}>‹ Passo anterior</button>
                    )}
                    {passoAtual<passos.passos.length-1&&(
                      <button onClick={()=>{ setPassoAtual(i=>i+1); setPassoResposta(""); setPassoFeedback(""); }} style={{ ...T.btn("primary","#10b981"), flex:1, fontSize:13 }}>Próximo passo ›</button>
                    )}
                    {passoAtual===passos.passos.length-1&&(
                      <div style={{ flex:1, padding:"12px", background:"#10b98115", border:"1px solid #10b98133", borderRadius:8, textAlign:"center", fontSize:13, color:"#10b981", fontWeight:600 }}>
                        🎉 Tutorial concluído!
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── MATERIAIS ────────────────────────────────────────────────────────────────
function Materiais({ t }) {
  const [files, setFiles]         = useLS("hub_files_meta",[]);
  const [fileData, setFileData]   = useState({});
  const [chatHistories, setChatHistories] = useLS("hub_chat_histories", {});
  const [activeFile, setActiveFile] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetTitle, setSheetTitle] = useState("");
  const [sheetMsgs, setSheetMsgs] = useState(null);
  const [loading, setLoading]     = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [compare, setCompare]     = useState(false);
  const [compareFile, setCompareFile] = useState(null);
  const [compareQuery, setCompareQuery] = useState("");
  const chatRef = useRef();
  const fileRef = useRef();
  const T = mk(t);

  const activeBase64 = activeFile ? fileData[activeFile] : null;
  const chat = activeFile ? (chatHistories[activeFile]||[]) : [];
  const setChat = (updater) => {
    if(!activeFile) return;
    setChatHistories(prev=>({ ...prev, [activeFile]: typeof updater==='function'?updater(prev[activeFile]||[]):updater }));
  };

  const handleUpload = async e => {
    const file = e.target.files[0]; if(!file) return;
    setLoading(true);
    const reader = new FileReader();
    reader.onload = async ev => {
      const base64 = ev.target.result.split(",")[1];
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
      const meta = { id:Date.now().toString(), name:file.name, topics, date:todayISO() };
      setFiles(prev=>[...prev,meta]);
      setFileData(prev=>({...prev,[meta.id]:base64}));
      setActiveFile(meta.id);
      setLoading(false);
    };
    reader.readAsDataURL(file);
    e.target.value="";
  };

  const removeFile = id => {
    setFiles(prev=>prev.filter(f=>f.id!==id));
    setFileData(prev=>{ const n={...prev}; delete n[id]; return n; });
    if(activeFile===id) setActiveFile(null);
  };

  const openSheet = (title, question) => {
    if(!activeBase64) return;
    const sys = `Você é um tutor. Responda SOMENTE com base no material enviado. Se não encontrar, diga "não encontrei essa informação no material".`;
    setSheetTitle(title);
    setSheetMsgs(()=>()=>([{ role:"user", content:[
      { type:"document", source:{type:"base64",media_type:"application/pdf",data:activeBase64} },
      { type:"text", text:sys+"\n\n"+question }
    ]}]));
    setSheetOpen(true);
  };

  const sendChat = async () => {
    if(!chatInput.trim()||!activeBase64||chatLoading) return;
    const userMsg = chatInput.trim(); setChatInput("");
    const newChat = [...chat, {role:"user",content:userMsg}];
    setChat(newChat); setChatLoading(true);
    const sys = `Você é um tutor. Responda SOMENTE com base no material enviado. Se não estiver no material, diga "não encontrei essa informação no material".`;
    const msgs = [
      { role:"user", content:[{ type:"document", source:{type:"base64",media_type:"application/pdf",data:activeBase64} },{ type:"text", text:sys }]},
      { role:"assistant", content:"Entendido. Pronto para responder com base no material." },
      ...newChat.map((m,i)=>i===0&&m.role==="user"?{role:"user",content:m.content}:{role:m.role,content:m.content}).slice(1)
    ];
    const resp = await callClaude(msgs, false);
    const needsWeb = ["não encontrei","não está no material","não há informação"].some(f=>resp.toLowerCase().includes(f));
    setChat(prev=>[...prev, {role:"assistant",content:resp,needsWeb}]);
    setChatLoading(false);
    setTimeout(()=>chatRef.current?.scrollTo(0,99999),100);
  };

  const searchExternal = async (userQ) => {
    setChatLoading(true);
    const resp = await callClaude([{role:"user",content:`Tutor. O aluno autorizou pesquisa externa. Responda: "${userQ}". Cite fontes.`}], true);
    setChat(prev=>[...prev,{role:"assistant",content:"🔍 Fontes externas:\n\n"+resp}]);
    setChatLoading(false);
    setTimeout(()=>chatRef.current?.scrollTo(0,99999),100);
  };

  const sendCompare = async () => {
    if(!compareQuery.trim()||!activeBase64||!compareFile||chatLoading) return;
    const cmpData = fileData[compareFile];
    if(!cmpData){ alert("PDF B não em memória. Abra os dois PDFs na mesma sessão."); return; }
    setChatLoading(true);
    const resp = await callClaude([{role:"user",content:[
      {type:"document",source:{type:"base64",media_type:"application/pdf",data:activeBase64}},
      {type:"document",source:{type:"base64",media_type:"application/pdf",data:cmpData}},
      {type:"text",text:`Compare os dois materiais sobre: "${compareQuery}". Estruture em convergências e divergências.`},
    ]}]);
    setChat(prev=>[...prev,{role:"user",content:`[Comparação] ${compareQuery}`},{role:"assistant",content:resp}]);
    setCompare(false); setCompareQuery("");
    setChatLoading(false);
    setTimeout(()=>chatRef.current?.scrollTo(0,99999),100);
  };

  const active = files.find(f=>f.id===activeFile);
  return (
    <div style={{ display:"grid", gridTemplateColumns:files.length?"260px 1fr":"1fr", gap:20, height:"calc(100vh - 120px)", minHeight:400 }}>
      {files.length>0&&(
        <div style={{ display:"flex", flexDirection:"column", gap:0, overflowY:"auto" }}>
          <input type="file" accept=".pdf" ref={fileRef} onChange={handleUpload} style={{display:"none"}}/>
          <Btn t={t} style={{ width:"100%", marginBottom:12 }} onClick={()=>fileRef.current.click()}>{loading?"Carregando…":"+ Adicionar PDF"}</Btn>
          {files.map(f=>(
            <div key={f.id} onClick={()=>setActiveFile(f.id)} style={{ ...T.card, marginBottom:8, cursor:"pointer", padding:"12px 14px", borderColor:f.id===activeFile?"#6366f1":t.border, background:f.id===activeFile?"#6366f108":t.surface }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                <div style={{ fontSize:13, fontWeight:600, color:t.text, marginBottom:4, wordBreak:"break-word" }}>📄 {f.name}</div>
                <button onClick={e=>{e.stopPropagation();removeFile(f.id);}} style={{ background:"none",border:"none",cursor:"pointer",color:t.muted,fontSize:14,marginLeft:6,flexShrink:0 }}>✕</button>
              </div>
              <div style={{ fontSize:11, color:t.muted }}>{f.date}</div>
              {f.topics&&<div style={{ fontSize:11, color:t.muted, marginTop:6, lineHeight:1.6 }}>{f.topics.split("\n").slice(0,3).map((tp,i)=><div key={i}>· {tp.replace(/^[-•*]\s*/,"")}</div>)}</div>}
              {chatHistories[f.id]?.length>0&&<div style={{ fontSize:10, color:"#6366f1", marginTop:4 }}>💬 {Math.floor(chatHistories[f.id].length/2)} perguntas</div>}
            </div>
          ))}
        </div>
      )}
      <div style={{ display:"flex", flexDirection:"column", gap:12, minHeight:0 }}>
        {!activeFile&&(
          <div style={{ ...T.card, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", flex:1, textAlign:"center", gap:16 }}>
            <input type="file" accept=".pdf" ref={fileRef} onChange={handleUpload} style={{display:"none"}}/>
            <div style={{ fontSize:40 }}>📂</div>
            <div style={{ fontWeight:600, fontSize:16, color:t.text }}>Carregue um material</div>
            <div style={{ fontSize:13, color:t.muted, maxWidth:300 }}>A IA responde SOMENTE com base no seu arquivo.</div>
            <Btn t={t} onClick={()=>fileRef.current.click()}>{loading?"Carregando…":"Selecionar PDF"}</Btn>
          </div>
        )}
        {activeFile&&active&&(
          <>
            <div style={{ ...T.card, padding:"14px 16px" }}>
              <div style={{ fontSize:11, fontWeight:700, color:t.muted, letterSpacing:1, textTransform:"uppercase", marginBottom:12 }}>Ações — {active.name}</div>
              <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                {[["📋 Resumo","Faça um resumo completo e estruturado."],["🎯 Pontos-chave","Quais são os conceitos mais importantes?"],["📖 Mapa mental","Crie um mapa mental textual hierárquico."]].map(([label,q])=>(
                  <Btn key={label} t={t} v="ghost" style={{ fontSize:12 }} onClick={()=>openSheet(label,q)}>{label}</Btn>
                ))}
                <Btn t={t} v="ghost" style={{ fontSize:12, borderColor:"#f59e0b44", color:"#f59e0b" }} onClick={()=>openSheet("❓ Simulado","Crie 3 questões de fixação. Depois escreva '---GABARITO---' e corrija cada uma com explicação.")}>❓ Simulado c/ gabarito</Btn>
                <Btn t={t} v="ghost" style={{ fontSize:12, borderColor:"#8b5cf644", color:"#8b5cf6" }} onClick={()=>setCompare(c=>!c)}>🔀 Comparar PDFs</Btn>
                {chat.length>0&&<Btn t={t} v="ghost" style={{ fontSize:12, color:t.muted }} onClick={()=>setChat([])}>🗑 Limpar chat</Btn>}
              </div>
              {compare&&(
                <div style={{ marginTop:12, padding:"12px", background:t.input, borderRadius:10, display:"flex", flexDirection:"column", gap:8 }}>
                  <select style={{...T.input,fontSize:12}} value={compareFile||""} onChange={e=>setCompareFile(e.target.value)}>
                    <option value="">Selecione o segundo PDF…</option>
                    {files.filter(f=>f.id!==activeFile).map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                  <input value={compareQuery} onChange={e=>setCompareQuery(e.target.value)} placeholder="O que comparar?" style={{...T.input,fontSize:12}} onKeyDown={e=>e.key==="Enter"&&sendCompare()}/>
                  <Btn t={t} style={{ fontSize:12, padding:"7px 14px", background:"#8b5cf6" }} onClick={sendCompare}>Comparar</Btn>
                </div>
              )}
            </div>
            <div style={{ ...T.card, flex:1, display:"flex", flexDirection:"column", minHeight:0, padding:"14px 16px" }}>
              <div style={{ fontSize:11, fontWeight:700, color:t.muted, letterSpacing:1, textTransform:"uppercase", marginBottom:12 }}>
                Chat — {active.name} {chat.length>0&&<span style={{fontWeight:400,color:"#6366f1"}}>({Math.floor(chat.length/2)} perguntas)</span>}
              </div>
              <div ref={chatRef} style={{ flex:1, overflowY:"auto", display:"flex", flexDirection:"column", gap:12, marginBottom:14, minHeight:120, maxHeight:340 }}>
                {chat.length===0&&<div style={{ color:t.muted, fontSize:13 }}>Faça uma pergunta sobre {active.name}.</div>}
                {chat.map((m,i)=>(
                  <div key={i}>
                    <div style={{ padding:"10px 14px", borderRadius:10, fontSize:13, lineHeight:1.7, background:m.role==="user"?"#6366f1":t.input, color:m.role==="user"?"#fff":t.text, maxWidth:"90%", marginLeft:m.role==="user"?"auto":"0", whiteSpace:"pre-wrap" }}>{m.content}</div>
                    {m.needsWeb&&(
                      <div style={{ marginTop:8, padding:"10px 14px", background:"#f59e0b15", border:"1px solid #f59e0b33", borderRadius:10 }}>
                        <div style={{ fontSize:12, color:"#f59e0b", fontWeight:600, marginBottom:8 }}>⚠️ Não está no material. Busco externamente?</div>
                        <div style={{ display:"flex", gap:8 }}>
                          <button onClick={()=>searchExternal(chat[i-1]?.content||"")} style={{ ...T.btn("primary","#f59e0b"), fontSize:12, padding:"6px 12px" }}>Sim</button>
                          <button onClick={()=>setChat(prev=>prev.map((x,j)=>j===i?{...x,needsWeb:false}:x))} style={{ ...T.btn("ghost"), fontSize:12, padding:"6px 12px" }}>Não</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
                {chatLoading&&<div style={{ color:t.muted, fontSize:13 }}>Analisando…</div>}
              </div>
              <div style={{ display:"flex", gap:8 }}>
                <input value={chatInput} onChange={e=>setChatInput(e.target.value)} placeholder="Explique o conceito de…" style={{ ...T.input, flex:1 }} onKeyDown={e=>e.key==="Enter"&&sendChat()}/>
                <Btn t={t} onClick={sendChat} style={{ padding:"9px 18px" }}>Enviar</Btn>
              </div>
            </div>
          </>
        )}
      </div>
      <AISheet open={sheetOpen} onClose={()=>setSheetOpen(false)} title={sheetTitle} getMessages={sheetMsgs||(() => [])} color="#6366f1" t={t} allowExport={true}/>
    </div>
  );
}

// ─── OVERVIEW ─────────────────────────────────────────────────────────────────
function Overview({ tasks, provas, trabalhos, t }) {
  const td = todayObj();
  const allItems = [...provas.map(x=>({kind:"prova",date:x.data,label:x.materia})),...trabalhos.map(x=>({kind:"trabalho",date:x.data,label:x.titulo}))].filter(x=>x.date>=todayISO()).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,10);
  const kindColor=k=>({prova:"#f59e0b",trabalho:"#10b981"}[k]||"#999");
  const [view,setView]=useState({y:td.y,m:td.m});
  const total=daysInMonth(view.y,view.m), start=firstDay(view.y,view.m);
  const cells=Array(start).fill(null).concat(Array.from({length:total},(_,i)=>i+1));
  const dotMap={}; allItems.forEach(x=>{ if(!dotMap[x.date]) dotMap[x.date]=[]; dotMap[x.date].push(kindColor(x.kind)); });
  const T=mk(t);
  return (
    <div style={{ display:"grid", gridTemplateColumns:"320px 1fr", gap:24 }}>
      <div>
        <div style={{ ...T.card }}>
          <div style={{ fontSize:12, color:t.muted, marginBottom:2 }}>Hoje</div>
          <div style={{ fontSize:17, fontWeight:700, color:t.text, marginBottom:18 }}>{new Date().toLocaleDateString("pt-BR",{weekday:"long",day:"numeric",month:"long"})}</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
            {[{label:"Provas",count:provas.length,color:"#f59e0b"},{label:"Trabalhos",count:trabalhos.length,color:"#10b981"}].map(s=>(
              <div key={s.label} style={{ background:s.color+"12", borderRadius:10, padding:"12px 14px" }}>
                <div style={{ fontSize:22, fontWeight:700, color:s.color }}>{s.count}</div>
                <div style={{ fontSize:12, color:t.muted, marginTop:2 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>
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
                <div key={i} style={{ padding:"4px 0", borderRadius:6, background:isToday?"#6366f1":"transparent" }}>
                  <span style={{ fontSize:12, color:isToday?"#fff":t.text }}>{day}</span>
                  {dots&&<div style={{ display:"flex",justifyContent:"center",gap:2,marginTop:1 }}>{dots.slice(0,3).map((c,j)=><div key={j} style={{ width:4,height:4,borderRadius:"50%",background:c }}/>)}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div style={{ ...T.card }}>
        <span style={T.label}>Próximos eventos</span>
        {allItems.length===0&&<div style={{ color:t.muted, fontSize:13 }}>Nenhum evento futuro.</div>}
        {allItems.map((x,i)=>{
          const d=daysLeft(x.date);
          return (
            <div key={i} style={{ display:"flex", alignItems:"center", gap:14, padding:"12px 0", borderBottom:`1px solid ${t.border2}` }}>
              <div style={{ width:40, height:40, borderRadius:10, background:kindColor(x.kind)+"18", display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0 }}>{x.kind==="prova"?"📝":"📋"}</div>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:14, fontWeight:600, color:t.text }}>{x.label}</div>
                <div style={{ fontSize:12, color:t.muted, marginTop:2 }}>{x.date}</div>
              </div>
              <div style={{ fontSize:13, fontWeight:700, color:d<=3?"#ef4444":d<=7?"#f59e0b":t.muted, flexShrink:0 }}>{d===0?"Hoje":d===1?"Amanhã":`${d} dias`}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── DESEMPENHO ───────────────────────────────────────────────────────────────
function Desempenho({ provas, t }) {
  const T=mk(t);
  const withNota=provas.filter(p=>p.nota&&!isNaN(Number(p.nota)));
  const byMateria={};
  withNota.forEach(p=>{ if(!byMateria[p.materia]) byMateria[p.materia]=[]; byMateria[p.materia].push({data:p.data,nota:Number(p.nota)}); });
  const materias=Object.keys(byMateria).sort();
  const colors=["#6366f1","#10b981","#f59e0b","#ef4444","#8b5cf6","#06b6d4","#f97316"];
  if(withNota.length===0) return (
    <div style={{ ...T.card, textAlign:"center", padding:"40px", color:t.muted, fontSize:13 }}>
      <div style={{ fontSize:36, marginBottom:12 }}>📊</div>
      Adicione notas nas suas provas para ver a análise de desempenho.
    </div>
  );
  const W=500,H=200,PAD=40;
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
      <div style={{ ...T.card }}>
        <span style={T.label}>Evolução de notas por matéria</span>
        <div style={{ overflowX:"auto" }}>
          <svg width={W} height={H+PAD} style={{ display:"block", width:"100%", maxWidth:W }}>
            {[0,5,10].map(v=>{ const y=H-((v)/(10))*(H-PAD)+PAD/2; return <g key={v}><line x1={PAD} y1={y} x2={W-10} y2={y} stroke={t.border} strokeWidth="1"/><text x={PAD-6} y={y+4} fontSize="10" fill={t.muted} textAnchor="end">{v}</text></g>; })}
            {materias.map((mat,mi)=>{
              const pts=byMateria[mat].sort((a,b)=>a.data.localeCompare(b.data));
              const allDates=[...new Set(withNota.map(p=>p.data))].sort();
              const xScale=i=>PAD+(i/(Math.max(allDates.length-1,1)))*(W-PAD-10);
              const yScale=n=>H-((n)/(10))*(H-PAD)+PAD/2;
              const color=colors[mi%colors.length];
              const points=pts.map(p=>{ const xi=allDates.indexOf(p.data); return [xScale(xi),yScale(p.nota)]; });
              if(points.length<2) return points.map(([x,y],j)=><circle key={j} cx={x} cy={y} r="5" fill={color}/>);
              const d="M"+points.map(([x,y])=>`${x},${y}`).join(" L");
              return <g key={mat}><path d={d} stroke={color} strokeWidth="2.5" fill="none" strokeLinecap="round"/>{points.map(([x,y],j)=><circle key={j} cx={x} cy={y} r="4" fill={color} stroke={t.surface} strokeWidth="2"/>)}</g>;
            })}
          </svg>
        </div>
        <div style={{ display:"flex", gap:14, flexWrap:"wrap", marginTop:8 }}>
          {materias.map((mat,mi)=>(
            <div key={mat} style={{ display:"flex", alignItems:"center", gap:6 }}>
              <div style={{ width:12, height:12, borderRadius:"50%", background:colors[mi%colors.length] }}/>
              <span style={{ fontSize:12, color:t.text }}>{mat}</span>
              <span style={{ fontSize:11, color:t.muted }}>(média {(byMateria[mat].reduce((a,x)=>a+x.nota,0)/byMateria[mat].length).toFixed(1)})</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(160px,1fr))", gap:12 }}>
        {materias.map((mat,mi)=>{
          const notas=byMateria[mat].map(x=>x.nota);
          const med=(notas.reduce((a,b)=>a+b,0)/notas.length).toFixed(1);
          const trend=notas.length>=2?notas[notas.length-1]-notas[0]:0;
          const color=colors[mi%colors.length];
          return (
            <div key={mat} style={{ ...T.card, marginBottom:0, padding:"14px" }}>
              <div style={{ fontSize:12, fontWeight:600, color:t.text, marginBottom:6 }}>{mat}</div>
              <div style={{ fontSize:22, fontWeight:700, color }}>{med}</div>
              <div style={{ fontSize:11, color:t.muted, marginTop:2 }}>{notas.length} prova(s)</div>
              {notas.length>=2&&<div style={{ fontSize:11, marginTop:4, color:trend>0?"#10b981":trend<0?"#ef4444":t.muted }}>{trend>0?"↑":trend<0?"↓":"→"} {trend>0?"+":""}{trend.toFixed(1)}</div>}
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
  const [anotacao,setAnotacao]=useState(""); const [editIdx,setEditIdx]=useState(null);
  const [sheetOpen,setSheetOpen]=useState(false);
  const [filterStatus,setFilterStatus]=useState(""); const [filterMat,setFilterMat]=useState("");
  const T=mk(t);
  const sc=s=>({agendada:"#6366f1",realizada:"#10b981",reprovado:"#ef4444"}[s]||"#999");
  const save=()=>{ if(!materia.trim()||!data) return; const item={materia:materia.trim(),data,nota,status,anotacao}; if(editIdx!==null){setProvas(p=>p.map((x,i)=>i===editIdx?item:x));setEditIdx(null);}else setProvas(p=>[...p,item]); setMateria("");setData("");setNota("");setStatus("agendada");setAnotacao(""); };
  const edit=i=>{const p=provas[i];setMateria(p.materia);setData(p.data);setNota(p.nota||"");setStatus(p.status);setAnotacao(p.anotacao||"");setEditIdx(i);};
  const remove=i=>{if(editIdx===i)setEditIdx(null);setProvas(p=>p.filter((_,j)=>j!==i));};
  const aiPrompt=()=>[{role:"user",content:`Tutor. Provas:\n${provas.map(p=>`- ${p.materia} (${p.data}) — ${p.status}${p.nota?`, nota ${p.nota}`:""}`).join("\n")||"(Nenhuma)"}\n\nCrie um plano de revisão focado e encorajador.`}];
  const materias=[...new Set(provas.map(p=>p.materia))];
  const filtered=provas.filter(p=>(!filterStatus||p.status===filterStatus)&&(!filterMat||p.materia===filterMat)).sort((a,b)=>a.data.localeCompare(b.data));
  return (
    <div style={{ display:"grid", gridTemplateColumns:"340px 1fr", gap:24 }}>
      <div>
        <div style={{ ...T.card }}>
          <span style={T.label}>{editIdx!==null?"Editando prova":"Nova prova"}</span>
          <div style={{ display:"flex",flexDirection:"column",gap:10 }}>
            <Input t={t} value={materia} onChange={e=>setMateria(e.target.value)} placeholder="Matéria" onKeyDown={e=>e.key==="Enter"&&save()}/>
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
              <Input t={t} type="date" value={data} onChange={e=>setData(e.target.value)}/>
              <Input t={t} type="number" value={nota} onChange={e=>setNota(e.target.value)} placeholder="Nota" min="0" max="10" step="0.1"/>
            </div>
            <Sel t={t} value={status} onChange={e=>setStatus(e.target.value)}>
              <option value="agendada">Agendada</option><option value="realizada">Realizada</option><option value="reprovado">Reprovado</option>
            </Sel>
            <textarea value={anotacao} onChange={e=>setAnotacao(e.target.value)} placeholder="Anotações…" style={{...T.input,minHeight:64,resize:"vertical",lineHeight:1.5}}/>
            <Btn t={t} onClick={save}>{editIdx!==null?"Salvar":"Adicionar"}</Btn>
            {editIdx!==null&&<Btn t={t} v="ghost" onClick={()=>{setEditIdx(null);setMateria("");setData("");setNota("");setStatus("agendada");setAnotacao("");}}>Cancelar</Btn>}
          </div>
        </div>
        <Btn t={t} v="ghost" c="#6366f1" style={{ width:"100%",marginBottom:8 }} onClick={()=>setSheetOpen(true)}>✦ Gerar plano de revisão</Btn>
      </div>
      <div style={{ ...T.card, overflowY:"auto", maxHeight:"calc(100vh - 160px)" }}>
        <div style={{ display:"flex", gap:8, marginBottom:14, alignItems:"center", flexWrap:"wrap" }}>
          <span style={{...T.label,marginBottom:0}}>Provas</span>
          <Sel t={t} style={{width:"auto",flex:1,fontSize:12}} value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}><option value="">Todos os status</option><option value="agendada">Agendada</option><option value="realizada">Realizada</option><option value="reprovado">Reprovado</option></Sel>
          <Sel t={t} style={{width:"auto",flex:1,fontSize:12}} value={filterMat} onChange={e=>setFilterMat(e.target.value)}><option value="">Todas as matérias</option>{materias.map(m=><option key={m} value={m}>{m}</option>)}</Sel>
        </div>
        {filtered.length===0&&<div style={{ color:t.muted,fontSize:13 }}>Nenhuma prova encontrada.</div>}
        {filtered.map((p,i)=>(
          <div key={i} style={{ padding:"12px 0",borderBottom:`1px solid ${t.border2}` }}>
            <div style={{ display:"flex",alignItems:"center",gap:12 }}>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:600,fontSize:14,color:t.text }}>{p.materia}</div>
                <div style={{ fontSize:12,color:t.muted,marginTop:3,display:"flex",gap:8,alignItems:"center",flexWrap:"wrap" }}>
                  <span>{p.data}</span><span style={T.badge(sc(p.status))}>{p.status}</span>{p.nota&&<span style={{ fontWeight:600,color:t.text }}>nota: {p.nota}</span>}
                </div>
                {p.anotacao&&<div style={{ fontSize:11,color:t.muted,marginTop:5,fontStyle:"italic" }}>📝 {p.anotacao}</div>}
              </div>
              <div style={{ display:"flex",gap:6 }}>
                <button onClick={()=>edit(provas.indexOf(p))} style={{ ...T.btn("ghost"),padding:"5px 10px",fontSize:13 }}>✏</button>
                <button onClick={()=>remove(provas.indexOf(p))} style={{ ...T.btn("ghost"),padding:"5px 10px",fontSize:13,color:"#ef4444",borderColor:"#ef444422" }}>✕</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <AISheet open={sheetOpen} onClose={()=>setSheetOpen(false)} title="Plano de Revisão" getMessages={aiPrompt} color="#6366f1" t={t} allowExport={true}/>
    </div>
  );
}

// ─── TRABALHOS ────────────────────────────────────────────────────────────────
function Trabalhos({ t }) {
  const [trabalhos,setTrabalhos]=useLS("hub_trabalhos",[]);
  const [titulo,setTitulo]=useState(""); const [materia,setMateria]=useState("");
  const [data,setData]=useState(""); const [status,setStatus]=useState("pendente");
  const [prog,setProg]=useState(0); const [anotacao,setAnotacao]=useState("");
  const [editIdx,setEditIdx]=useState(null);
  const [sheetOpen,setSheetOpen]=useState(false); const [sheetTarget,setSheetTarget]=useState(null);
  const [filterStatus,setFilterStatus]=useState("");
  const T=mk(t);
  const sc=s=>({pendente:"#6366f1","em andamento":"#f59e0b",entregue:"#10b981",atrasado:"#ef4444"}[s]||"#999");
  const save=()=>{ if(!titulo.trim()||!data) return; const item={titulo:titulo.trim(),materia:materia.trim(),data,status,prog:Number(prog),anotacao}; if(editIdx!==null){setTrabalhos(t=>t.map((x,i)=>i===editIdx?item:x));setEditIdx(null);}else setTrabalhos(t=>[...t,item]); setTitulo("");setMateria("");setData("");setStatus("pendente");setProg(0);setAnotacao(""); };
  const edit=i=>{const t=trabalhos[i];setTitulo(t.titulo);setMateria(t.materia||"");setData(t.data);setStatus(t.status);setProg(t.prog||0);setAnotacao(t.anotacao||"");setEditIdx(i);};
  const remove=i=>{if(editIdx===i)setEditIdx(null);setTrabalhos(t=>t.filter((_,j)=>j!==i));};
  const openAI=tr=>{setSheetTarget(tr);setSheetOpen(true);};
  const aiPrompt=()=>sheetTarget?[{role:"user",content:`Tutor. Crie uma estrutura detalhada (cronograma + seções + dicas) para "${sheetTarget.titulo}" de "${sheetTarget.materia||"engenharia"}".`}]:[];
  const filtered=trabalhos.filter(t=>!filterStatus||t.status===filterStatus).sort((a,b)=>a.data.localeCompare(b.data));
  return (
    <div style={{ display:"grid", gridTemplateColumns:"340px 1fr", gap:24 }}>
      <div>
        <div style={{ ...T.card }}>
          <span style={T.label}>{editIdx!==null?"Editando":"Novo trabalho"}</span>
          <div style={{ display:"flex",flexDirection:"column",gap:10 }}>
            <Input t={t} value={titulo} onChange={e=>setTitulo(e.target.value)} placeholder="Título" onKeyDown={e=>e.key==="Enter"&&save()}/>
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
              <Input t={t} value={materia} onChange={e=>setMateria(e.target.value)} placeholder="Matéria"/>
              <Input t={t} type="date" value={data} onChange={e=>setData(e.target.value)}/>
            </div>
            <Sel t={t} value={status} onChange={e=>setStatus(e.target.value)}>
              <option value="pendente">Pendente</option><option value="em andamento">Em andamento</option><option value="entregue">Entregue</option><option value="atrasado">Atrasado</option>
            </Sel>
            <div style={{ display:"flex",alignItems:"center",gap:10 }}>
              <span style={{ fontSize:12,color:t.muted,minWidth:70 }}>Progresso</span>
              <input type="range" min="0" max="100" value={prog} onChange={e=>setProg(e.target.value)} style={{ flex:1,accentColor:"#6366f1" }}/>
              <span style={{ fontSize:12,color:t.muted,minWidth:32,textAlign:"right" }}>{prog}%</span>
            </div>
            <textarea value={anotacao} onChange={e=>setAnotacao(e.target.value)} placeholder="Anotações…" style={{...T.input,minHeight:64,resize:"vertical",lineHeight:1.5}}/>
            <Btn t={t} onClick={save}>{editIdx!==null?"Salvar":"Adicionar"}</Btn>
            {editIdx!==null&&<Btn t={t} v="ghost" onClick={()=>{setEditIdx(null);setTitulo("");setMateria("");setData("");setStatus("pendente");setProg(0);setAnotacao("");}}>Cancelar</Btn>}
          </div>
        </div>
      </div>
      <div style={{ ...T.card, overflowY:"auto", maxHeight:"calc(100vh - 160px)" }}>
        <div style={{ display:"flex", gap:8, marginBottom:14, alignItems:"center" }}>
          <span style={{...T.label,marginBottom:0,flex:1}}>Trabalhos</span>
          <Sel t={t} style={{width:"auto",fontSize:12}} value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}><option value="">Todos</option><option value="pendente">Pendente</option><option value="em andamento">Em andamento</option><option value="entregue">Entregue</option><option value="atrasado">Atrasado</option></Sel>
        </div>
        {filtered.length===0&&<div style={{ color:t.muted,fontSize:13 }}>Nenhum trabalho encontrado.</div>}
        {filtered.map((tr,i)=>(
          <div key={i} style={{ padding:"12px 0",borderBottom:`1px solid ${t.border2}` }}>
            <div style={{ display:"flex",alignItems:"flex-start",gap:10 }}>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:600,fontSize:14,color:t.text }}>{tr.titulo}</div>
                <div style={{ fontSize:12,color:t.muted,marginTop:3,display:"flex",gap:8,alignItems:"center",flexWrap:"wrap" }}>
                  {tr.materia&&<span>{tr.materia}</span>}<span>{tr.data}</span><span style={T.badge(sc(tr.status))}>{tr.status}</span>
                </div>
                {tr.anotacao&&<div style={{ fontSize:11,color:t.muted,marginTop:5,fontStyle:"italic" }}>📝 {tr.anotacao}</div>}
              </div>
              <div style={{ display:"flex",gap:6,flexShrink:0 }}>
                <button onClick={()=>openAI(tr)} style={{ ...T.btn("ghost","#10b981"),padding:"5px 10px",fontSize:12 }}>IA ✦</button>
                <button onClick={()=>edit(trabalhos.indexOf(tr))} style={{ ...T.btn("ghost"),padding:"5px 10px",fontSize:13 }}>✏</button>
                <button onClick={()=>remove(trabalhos.indexOf(tr))} style={{ ...T.btn("ghost"),padding:"5px 10px",fontSize:13,color:"#ef4444",borderColor:"#ef444422" }}>✕</button>
              </div>
            </div>
            <div style={{ marginTop:10,background:t.border,borderRadius:4,height:4 }}><div style={{ width:`${tr.prog||0}%`,background:"#6366f1",borderRadius:4,height:4,transition:"width .3s" }}/></div>
            <div style={{ fontSize:11,color:t.muted,marginTop:4 }}>{tr.prog||0}% concluído</div>
          </div>
        ))}
      </div>
      <AISheet open={sheetOpen} onClose={()=>setSheetOpen(false)} title={`Estrutura: ${sheetTarget?.titulo||""}`} getMessages={aiPrompt} color="#10b981" t={t} allowExport={true}/>
    </div>
  );
}

// ─── APP ──────────────────────────────────────────────────────────────────────
const NAV = [
  {id:"overview",   icon:"🏠", label:"Início"},
  {id:"aprender",   icon:"🧠", label:"Aprender"},
  {id:"provas",     icon:"📝", label:"Provas"},
  {id:"trabalhos",  icon:"📋", label:"Trabalhos"},
  {id:"materiais",  icon:"📚", label:"Materiais"},
  {id:"pomodoro",   icon:"⏱",  label:"Pomodoro"},
  {id:"desempenho", icon:"📊", label:"Desempenho"},
];

export default function App() {
  const [tab,setTab]=useState("aprender");
  const [isDark,setIsDark]=useLS("hub_dark",false);
  const [provas]   = useLS("hub_provas",[]);
  const [trabalhos]= useLS("hub_trabalhos",[]);
  const [tasks]    = useLS("hub_tasks",[]);
  const t = isDark ? dark : light;

  useEffect(()=>{
    const handler=e=>{
      const tag=document.activeElement?.tagName;
      if(["INPUT","TEXTAREA","SELECT"].includes(tag)) return;
      const map={"1":"overview","2":"aprender","3":"provas","4":"trabalhos","5":"materiais","6":"pomodoro","7":"desempenho"};
      if(map[e.key]) setTab(map[e.key]);
    };
    window.addEventListener("keydown",handler);
    return()=>window.removeEventListener("keydown",handler);
  },[]);

  const titles={overview:"Início",aprender:"Aprender",provas:"Provas",trabalhos:"Trabalhos",materiais:"Materiais",pomodoro:"Pomodoro",desempenho:"Desempenho"};

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        body{background:${t.bg};font-family:'DM Sans',sans-serif;transition:background .2s;}
        input,select,button,textarea{font-family:'DM Sans',sans-serif;}
        textarea{resize:vertical;}
        input[type=date]::-webkit-calendar-picker-indicator{opacity:.4;filter:${isDark?"invert(1)":"none"};}
        ::-webkit-scrollbar{width:4px;height:4px;}
        ::-webkit-scrollbar-thumb{background:${t.border};border-radius:4px;}
        @keyframes spin{to{transform:rotate(360deg)}}
      `}</style>
      <div style={{ background:t.bg, minHeight:"100vh", color:t.text }}>
        <div style={{ display:"flex", minHeight:"100vh" }}>
          <div style={{ width:196, background:t.navBg, borderRight:`1px solid ${t.navBorder}`, display:"flex", flexDirection:"column", padding:"22px 10px", flexShrink:0, position:"sticky", top:0, height:"100vh" }}>
            <div style={{ paddingLeft:8, marginBottom:24 }}>
              <div style={{ fontSize:10, color:t.muted, letterSpacing:1.5, marginBottom:3, textTransform:"uppercase" }}>Pequeno Gênio</div>
              <div style={{ fontSize:16, fontWeight:700, color:t.text }}>Hub de Estudos</div>
            </div>
            {NAV.map((n,i)=>(
              <button key={n.id} onClick={()=>setTab(n.id)} title={`Atalho: ${i+1}`} style={{
                display:"flex", alignItems:"center", gap:9, width:"100%",
                padding:"9px 10px", borderRadius:9, border:"none", cursor:"pointer",
                background:tab===n.id?"#6366f118":"transparent",
                color:tab===n.id?"#6366f1":t.muted,
                fontWeight:tab===n.id?600:400, fontSize:13, textAlign:"left",
                marginBottom:2, transition:"all .15s",
              }}>
                <span style={{ fontSize:15 }}>{n.icon}</span>
                {n.label}
                <span style={{ marginLeft:"auto", fontSize:10, color:t.subtle }}>{i+1}</span>
              </button>
            ))}
            <div style={{ marginTop:"auto", paddingTop:14, borderTop:`1px solid ${t.border}` }}>
              <button onClick={()=>setIsDark(d=>!d)} style={{ display:"flex", alignItems:"center", gap:8, width:"100%", padding:"9px 10px", borderRadius:9, border:"none", cursor:"pointer", background:"transparent", color:t.muted, fontSize:12, fontWeight:500 }}>
                <span style={{ fontSize:14 }}>{isDark?"☀️":"🌙"}</span>{isDark?"Modo claro":"Modo escuro"}
              </button>
            </div>
          </div>
          <div style={{ flex:1, padding:"26px 28px", overflowY:"auto", minHeight:"100vh" }}>
            <DeadlineBanner provas={provas} trabalhos={trabalhos} t={t}/>
            <div style={{ marginBottom:20 }}><h1 style={{ fontSize:20, fontWeight:700, color:t.text }}>{titles[tab]}</h1></div>
            {tab==="overview"   && <Overview tasks={tasks} provas={provas} trabalhos={trabalhos} t={t}/>}
            {tab==="aprender"   && <Aprender t={t}/>}
            {tab==="provas"     && <Provas t={t}/>}
            {tab==="trabalhos"  && <Trabalhos t={t}/>}
            {tab==="materiais"  && <Materiais t={t}/>}
            {tab==="pomodoro"   && <Pomodoro t={t} provas={provas} trabalhos={trabalhos}/>}
            {tab==="desempenho" && <Desempenho provas={provas} t={t}/>}
          </div>
        </div>
      </div>
    </>
  );
}
