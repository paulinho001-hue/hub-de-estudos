import { useState, useEffect, useRef, useCallback } from "react";

const DARK = {
  bg: "#0c0c0f", surface: "#13131a", surface2: "#1a1a24", border: "#2a2a3a",
  text: "#e8e6f0", muted: "#5a5870", soft: "#2a2840", accent: "#7c6af7",
  accentBg: "#7c6af710", accentGlow: "#7c6af730", input: "#16161f", inputBorder: "#242436",
  accent2: "#f97bba", accent3: "#4de8b4",
};
const LIGHT = {
  bg: "#f0eff8", surface: "#fff", surface2: "#f7f6fc", border: "#e2e0f0",
  text: "#1a1828", muted: "#9896b0", soft: "#e8e6f8", accent: "#6b5ce7",
  accentBg: "#6b5ce708", accentGlow: "#6b5ce720", input: "#f5f4fc", inputBorder: "#dddaf0",
  accent2: "#e8609a", accent3: "#10c98a",
};

async function ai(messages, opts = {}) {
  const body = {
    model: "claude-sonnet-4-20250514",
    max_tokens: opts.maxTokens || 2000,
    messages,
  };
  if (opts.search) body.tools = [{ type: "web_search_20250305", name: "web_search" }];
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const d = await r.json();
  return d.content?.map(b => b.type === "text" ? b.text : "").join("") || "";
}

async function aiJSON(messages, maxTokens = 2000) {
  const raw = await ai(messages, { maxTokens });
  try { return JSON.parse(raw.replace(/```json|```/g, "").trim()); }
  catch { return null; }
}

function useLS(key, def) {
  const [v, set] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? def; }
    catch { return def; }
  });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(v)); }, [v, key]);
  return [v, set];
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function copy(t) {
  navigator.clipboard?.writeText(t).catch(() => {
    const el = document.createElement("textarea");
    el.value = t; document.body.appendChild(el); el.select();
    document.execCommand("copy"); document.body.removeChild(el);
  });
}

async function detectIntent(userMsg, pdfAvailable) {
  const prompt = `Classificador de intenção para hub de estudos. 
Dado o texto, retorne APENAS JSON:
{"intent":"flashcards"|"resumo"|"mapa"|"explicar"|"erros"|"passos"|"prova"|"trabalho"|"chat"|"pomodoro","topic":"tema","extra":{}}
PDF: ${pdfAvailable}
Msg: "${userMsg}"
Só JSON.`;
  const result = await aiJSON([{ role: "user", content: prompt }], 300);
  return result || { intent: "chat", topic: userMsg, extra: {} };
}

// ── FLASHCARDS ────────────────────────────────────────────────────────────────
function FlashcardsResult({ cards, t }) {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState({});
  if (!cards?.length) return null;
  const card = cards[idx];
  const res = results[idx];
  const ok = Object.values(results).filter(v => v === "ok").length;
  const err = Object.values(results).filter(v => v === "err").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <span style={{ fontSize: 11, color: t.muted, fontFamily: "'DM Mono', monospace" }}>{idx+1}/{cards.length}</span>
        <div style={{ flex: 1, height: 2, background: t.border, borderRadius: 4 }}>
          <div style={{ width: `${((idx+1)/cards.length)*100}%`, height: "100%", background: t.accent, borderRadius: 4, transition: "width .4s cubic-bezier(.4,0,.2,1)" }} />
        </div>
        <span style={{ fontSize: 11, color: t.accent3 }}>✓ {ok}</span>
        <span style={{ fontSize: 11, color: t.accent2 }}>✗ {err}</span>
      </div>

      <div onClick={() => setFlipped(f => !f)} style={{
        minHeight: 160, borderRadius: 16, border: `1px solid ${res==="ok"?t.accent3+"55":res==="err"?t.accent2+"55":t.accent+"44"}`,
        background: res==="ok"?t.accent3+"0a":res==="err"?t.accent2+"0a":t.surface2,
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        padding: "28px 24px", cursor: "pointer", textAlign: "center", gap: 10, userSelect: "none", transition: "all .2s",
      }}>
        <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: 2, color: t.accent, textTransform: "uppercase", fontFamily: "'DM Mono', monospace" }}>
          {flipped ? "resposta" : "pergunta"}
        </div>
        <div style={{ fontSize: 15, color: t.text, lineHeight: 1.7, fontWeight: flipped ? 400 : 600 }}>
          {flipped ? card.verso : card.frente}
        </div>
        {!flipped && <div style={{ fontSize: 11, color: t.muted }}>toque para revelar</div>}
      </div>

      {flipped && !res && (
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => { setResults(r => ({...r,[idx]:"ok"})); setTimeout(() => { if(idx<cards.length-1){setIdx(i=>i+1);setFlipped(false);}},350); }}
            style={accentBtn(t.accent3, t)}>✓ sabia</button>
          <button onClick={() => { setResults(r => ({...r,[idx]:"err"})); setTimeout(() => { if(idx<cards.length-1){setIdx(i=>i+1);setFlipped(false);}},350); }}
            style={accentBtn(t.accent2, t)}>✗ errei</button>
        </div>
      )}

      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={() => { if(idx>0){setIdx(i=>i-1);setFlipped(false);} }} style={ghostBtn(t)} disabled={idx===0}>← ant</button>
        <button onClick={() => { if(idx<cards.length-1){setIdx(i=>i+1);setFlipped(false);} }} style={ghostBtn(t)} disabled={idx===cards.length-1}>próx →</button>
        {Object.keys(results).length > 0 && (
          <button onClick={() => { setIdx(0); setFlipped(false); setResults({}); }} style={ghostBtn(t)}>↺ reiniciar</button>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 3, maxHeight: 160, overflowY: "auto" }}>
        {cards.map((c, i) => (
          <div key={i} onClick={() => { setIdx(i); setFlipped(false); }} style={{
            padding: "6px 12px", borderRadius: 8, cursor: "pointer", fontSize: 12,
            background: i===idx ? t.accentBg : t.input,
            borderLeft: `2px solid ${results[i]==="ok"?t.accent3:results[i]==="err"?t.accent2:i===idx?t.accent:"transparent"}`,
            color: t.text, transition: "all .15s",
          }}>{c.frente}</div>
        ))}
      </div>
    </div>
  );
}

// ── MAPA ──────────────────────────────────────────────────────────────────────
function MapaResult({ mapa, t }) {
  if (!mapa?.ramos) return null;
  const W = 660, H = 420, cx = W/2, cy = H/2, R = 155, n = mapa.ramos.length;
  return (
    <div>
      <div style={{ overflowX: "auto", marginBottom: 16 }}>
        <svg width={W} height={H} style={{ display: "block", margin: "0 auto", maxWidth: "100%" }}>
          {mapa.ramos.map((ramo, i) => {
            const angle = ((2*Math.PI)/n)*i - Math.PI/2;
            const bx = cx+R*Math.cos(angle), by = cy+R*Math.sin(angle);
            return (
              <g key={i}>
                <line x1={cx} y1={cy} x2={bx} y2={by} stroke={ramo.cor} strokeWidth="1.5" opacity="0.35"/>
                <circle cx={bx} cy={by} r={50} fill={ramo.cor+"14"} stroke={ramo.cor} strokeWidth="1"/>
                <text x={bx} y={by} textAnchor="middle" dominantBaseline="middle" fontSize="11" fontWeight="700" fill={ramo.cor}>
                  {ramo.nome.length>11?ramo.nome.slice(0,11)+"…":ramo.nome}
                </text>
                {ramo.subitens?.map((sub, j) => {
                  const sa = angle+(j-(ramo.subitens.length-1)/2)*0.52;
                  const sx = bx+105*Math.cos(sa), sy = by+105*Math.sin(sa);
                  return (
                    <g key={j}>
                      <line x1={bx} y1={by} x2={sx} y2={sy} stroke={ramo.cor} strokeWidth="1" opacity="0.25" strokeDasharray="3,3"/>
                      <rect x={sx-32} y={sy-11} width="64" height="22" rx="6" fill={t.surface} stroke={ramo.cor} strokeWidth="1" opacity="0.9"/>
                      <text x={sx} y={sy} textAnchor="middle" dominantBaseline="middle" fontSize="9" fill={t.text}>
                        {sub.length>13?sub.slice(0,13)+"…":sub}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
          <circle cx={cx} cy={cy} r={54} fill={t.accent} opacity="0.9"/>
          <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fontSize="12" fontWeight="700" fill="#fff">
            {mapa.centro?.length>10?mapa.centro.slice(0,10)+"…":mapa.centro}
          </text>
        </svg>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 8 }}>
        {mapa.ramos.map((r, i) => (
          <div key={i} style={{ background: r.cor+"0c", border: `1px solid ${r.cor}25`, borderRadius: 10, padding: "10px 12px" }}>
            <div style={{ fontWeight: 700, fontSize: 12, color: r.cor, marginBottom: 5 }}>{r.nome}</div>
            {r.subitens?.map((s, j) => <div key={j} style={{ fontSize: 11, color: t.text, marginBottom: 2 }}>· {s}</div>)}
          </div>
        ))}
      </div>
      <button onClick={() => copy(mapa.ramos.map(r=>`▸ ${r.nome}\n${r.subitens?.map(s=>`  · ${s}`).join("\n")}`).join("\n\n"))}
        style={{ ...ghostBtn(t), marginTop: 10, fontSize: 11 }}>📋 copiar</button>
    </div>
  );
}

// ── PASSOS ────────────────────────────────────────────────────────────────────
function PassosResult({ passos: data, t }) {
  const [atual, setAtual] = useState(0);
  const [resp, setResp] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  if (!data?.passos?.length) return null;
  const passo = data.passos[atual];

  const verificar = async () => {
    if (!resp.trim()) return;
    setLoading(true);
    const f = await ai([{role:"user",content:`Tutor. Passo: "${passo.titulo}". Pergunta: "${passo.pergunta}". Resposta: "${resp}". Avalie em 2 frases, encorajador.`}], { maxTokens: 400 });
    setFeedback(f); setLoading(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
        {data.passos.map((_, i) => (
          <div key={i} onClick={() => { setAtual(i); setResp(""); setFeedback(""); }} style={{
            width: i===atual?22:7, height: 7, borderRadius: 4, cursor: "pointer",
            background: i<atual?t.accent3:i===atual?t.accent:t.border, transition: "all .25s",
          }}/>
        ))}
        <span style={{ fontSize: 11, color: t.muted, marginLeft: 4, fontFamily: "'DM Mono', monospace" }}>{atual+1}/{data.passos.length}</span>
      </div>

      <div style={{ background: t.accentBg, border: `1px solid ${t.accent}1a`, borderRadius: 12, padding: "12px 16px" }}>
        <div style={{ fontSize: 9, color: t.accent, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", fontFamily: "'DM Mono', monospace", marginBottom: 4 }}>{data.titulo}</div>
        <div style={{ fontSize: 15, fontWeight: 600, color: t.text }}>{passo.titulo}</div>
      </div>

      <div style={{ fontSize: 13, lineHeight: 1.9, color: t.text, whiteSpace: "pre-wrap" }}>{passo.explicacao}</div>
      <div style={{ background: t.input, borderRadius: 10, padding: "12px 14px", fontFamily: "'DM Mono', monospace", fontSize: 11, lineHeight: 1.7, color: t.muted }}>
        {passo.exemplo}
      </div>

      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: t.text, marginBottom: 8 }}>{passo.pergunta}</div>
        <textarea value={resp} onChange={e => setResp(e.target.value)} placeholder="Sua resposta…"
          style={{ width: "100%", background: t.input, border: `1px solid ${t.inputBorder}`, borderRadius: 8, color: t.text, padding: "9px 12px", fontSize: 13, outline: "none", fontFamily: "inherit", minHeight: 70, resize: "vertical", lineHeight: 1.6 }}
        />
        <button onClick={verificar} disabled={loading || !resp.trim()} style={{ ...accentBtn(t.accent, t), marginTop: 6, fontSize: 12 }}>
          {loading ? "verificando…" : "✓ verificar"}
        </button>
        {feedback && (
          <div style={{ marginTop: 10, padding: "12px", background: t.accent3+"0e", border: `1px solid ${t.accent3}30`, borderRadius: 10, fontSize: 13, color: t.text, lineHeight: 1.7 }}>{feedback}</div>
        )}
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        {atual > 0 && <button onClick={() => { setAtual(i=>i-1); setResp(""); setFeedback(""); }} style={ghostBtn(t)}>← anterior</button>}
        {atual < data.passos.length-1
          ? <button onClick={() => { setAtual(i=>i+1); setResp(""); setFeedback(""); }} style={accentBtn(t.accent, t)}>próximo →</button>
          : <div style={{ padding: "9px 16px", background: t.accent3+"12", border: `1px solid ${t.accent3}30`, borderRadius: 8, fontSize: 13, color: t.accent3, fontWeight: 600 }}>concluído!</div>
        }
      </div>
    </div>
  );
}

// ── BUTTON STYLES ─────────────────────────────────────────────────────────────
const accentBtn = (color, t) => ({
  background: color+"1a", color: color, border: `1px solid ${color}40`,
  borderRadius: 8, padding: "9px 18px", fontSize: 13, fontWeight: 600,
  cursor: "pointer", fontFamily: "inherit", transition: "all .15s",
});
const ghostBtn = (t) => ({
  background: "transparent", color: t.muted, border: `1px solid ${t.border}`,
  borderRadius: 8, padding: "7px 14px", fontSize: 12, fontWeight: 500, cursor: "pointer", fontFamily: "inherit",
});
const primaryBtn = (t) => ({
  background: t.accent, color: "#fff", border: "none",
  borderRadius: 10, padding: "11px 20px", fontSize: 14, fontWeight: 600,
  cursor: "pointer", fontFamily: "inherit", transition: "opacity .15s",
  boxShadow: `0 0 20px ${t.accentGlow}`,
});

// ── SUGGESTIONS ───────────────────────────────────────────────────────────────
const SUGGESTIONS = [
  { icon: "⚡", text: "Explica termodinâmica de forma simples" },
  { icon: "🃏", text: "Cria flashcards sobre derivadas" },
  { icon: "📝", text: "Resumo de eletromagnetismo" },
  { icon: "🪜", text: "Passo a passo para resolver EDO" },
  { icon: "🗺️", text: "Mapa mental de mecânica clássica" },
];

// ── POMODORO ──────────────────────────────────────────────────────────────────
function PomodoroMini({ t }) {
  const WORK = 25*60, BREAK = 5*60;
  const [secs, setSecs] = useState(WORK);
  const [running, setRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (running) {
      ref.current = setInterval(() => {
        setSecs(s => {
          if (s <= 1) {
            clearInterval(ref.current);
            try { const c=new(window.AudioContext||window.webkitAudioContext)(); const o=c.createOscillator(),g=c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value=880; g.gain.setValueAtTime(0.3,c.currentTime); g.gain.exponentialRampToValueAtTime(0.001,c.currentTime+0.8); o.start(); o.stop(c.currentTime+0.8); } catch(e) {}
            setIsBreak(b => !b); setRunning(false); return isBreak ? WORK : BREAK;
          }
          return s - 1;
        });
      }, 1000);
    } else clearInterval(ref.current);
    return () => clearInterval(ref.current);
  }, [running, isBreak]);

  const m = String(Math.floor(secs/60)).padStart(2,"0");
  const s = String(secs%60).padStart(2,"0");
  const pct = isBreak ? (1-secs/BREAK)*100 : (1-secs/WORK)*100;
  const color = isBreak ? t.accent3 : t.accent;
  const r = 20;
  const circ = 2*Math.PI*r;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", background: t.surface2, borderRadius: 12, border: `1px solid ${t.border}` }}>
      <div style={{ position: "relative", width: 48, height: 48, flexShrink: 0 }}>
        <svg width="48" height="48" style={{ transform: "rotate(-90deg)" }}>
          <circle cx="24" cy="24" r={r} fill="none" stroke={t.border} strokeWidth="2.5"/>
          <circle cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth="2.5"
            strokeDasharray={circ} strokeDashoffset={circ*(1-pct/100)}
            strokeLinecap="round" style={{ transition: "stroke-dashoffset 1s linear" }}/>
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: t.text, fontFamily: "'DM Mono', monospace" }}>{m}:{s}</div>
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: t.text }}>{isBreak ? "pausa" : "foco"}</div>
        <div style={{ fontSize: 10, color: t.muted }}>{isBreak ? "5 min" : "25 min"}</div>
      </div>
      <button onClick={() => setRunning(r=>!r)} style={{ ...accentBtn(color, t), padding: "6px 10px", fontSize: 14 }}>
        {running ? "⏸" : "▶"}
      </button>
      <button onClick={() => { setRunning(false); setSecs(isBreak?BREAK:WORK); }} style={{ ...ghostBtn(t), padding: "6px 8px", fontSize: 13 }}>↺</button>
    </div>
  );
}

// ── PROVAS SIDEBAR ────────────────────────────────────────────────────────────
function ProvasSidebar({ provas, t }) {
  const sorted = [...provas].filter(p => p.data >= todayISO()).sort((a,b) => a.data.localeCompare(b.data)).slice(0,4);
  if (!sorted.length) return null;
  const daysLeft = iso => Math.ceil((new Date(iso)-new Date(todayISO()))/86400000);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      {sorted.map((p, i) => {
        const d = daysLeft(p.data);
        const urgentColor = d<=3?t.accent2:d<=7?"#f8a847":t.accent3;
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", background: t.surface2, borderRadius: 9, border: `1px solid ${t.border}` }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: urgentColor, flexShrink: 0, boxShadow: `0 0 6px ${urgentColor}` }}/>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: t.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.materia}</div>
              <div style={{ fontSize: 10, color: t.muted, fontFamily: "'DM Mono', monospace" }}>{d===0?"hoje":d===1?"amanhã":`${d}d`}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TrabalhosSidebar({ trabalhos, t }) {
  const sorted = [...trabalhos].filter(p => p.data >= todayISO()).sort((a,b) => a.data.localeCompare(b.data)).slice(0,4);
  if (!sorted.length) return null;
  const daysLeft = iso => Math.ceil((new Date(iso)-new Date(todayISO()))/86400000);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      {sorted.map((tr, i) => {
        const d = daysLeft(tr.data);
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", background: t.surface2, borderRadius: 9, border: `1px solid ${t.border}` }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: t.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{tr.titulo}</div>
              <div style={{ display: "flex", gap: 5, alignItems: "center", marginTop: 3 }}>
                <div style={{ height: 2, width: 44, background: t.border, borderRadius: 4 }}>
                  <div style={{ width: `${tr.prog||0}%`, height: "100%", background: t.accent, borderRadius: 4, transition: "width .3s" }}/>
                </div>
                <span style={{ fontSize: 10, color: t.muted, fontFamily: "'DM Mono', monospace" }}>{d===0?"hoje":d===1?"amanhã":`${d}d`}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── MESSAGE ───────────────────────────────────────────────────────────────────
function Message({ msg, t }) {
  const isUser = msg.role === "user";
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    if (typeof msg.content === "string") { copy(msg.content); setCopied(true); setTimeout(() => setCopied(false), 1500); }
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: isUser ? "flex-end" : "flex-start", gap: 4, marginBottom: 20 }}>
      <div style={{ fontSize: 9, color: t.muted, letterSpacing: 1.5, textTransform: "uppercase", fontFamily: "'DM Mono', monospace", paddingLeft: isUser ? 0 : 2 }}>
        {isUser ? "você" : "gênio"}
      </div>
      <div style={{
        maxWidth: "88%", padding: "13px 17px",
        borderRadius: isUser ? "18px 18px 5px 18px" : "18px 18px 18px 5px",
        background: isUser
          ? `linear-gradient(135deg, ${t.accent}, ${t.accent2})`
          : t.surface2,
        border: isUser ? "none" : `1px solid ${t.border}`,
        fontSize: 14, lineHeight: 1.8, color: isUser ? "#fff" : t.text,
        boxShadow: isUser ? `0 4px 20px ${t.accentGlow}` : "none",
      }}>
        {msg.type === "flashcards" && <FlashcardsResult cards={msg.data} t={t} />}
        {msg.type === "mapa" && <MapaResult mapa={msg.data} t={t} />}
        {msg.type === "passos" && <PassosResult passos={msg.data} t={t} />}
        {msg.type === "prova_saved" && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 18 }}>📝</span>
            <div>
              <div style={{ fontWeight: 600 }}>prova adicionada!</div>
              <div style={{ fontSize: 12, color: t.muted, marginTop: 2 }}>{msg.data.materia} · {msg.data.data}</div>
            </div>
          </div>
        )}
        {msg.type === "trabalho_saved" && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 18 }}>📋</span>
            <div>
              <div style={{ fontWeight: 600 }}>trabalho adicionado!</div>
              <div style={{ fontSize: 12, color: t.muted, marginTop: 2 }}>{msg.data.titulo} · {msg.data.data}</div>
            </div>
          </div>
        )}
        {(!msg.type || msg.type === "text") && (
          <div style={{ whiteSpace: "pre-wrap" }}>{msg.content}</div>
        )}
      </div>
      {!isUser && (!msg.type || msg.type === "text") && (
        <button onClick={handleCopy} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 10, color: t.muted, padding: "2px 4px", fontFamily: "'DM Mono', monospace" }}>
          {copied ? "✓ copiado" : "copiar"}
        </button>
      )}
    </div>
  );
}

// ── APP ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [isDark, setIsDark] = useLS("hub_dark3", true);
  const [messages, setMessages] = useLS("hub_msgs3", []);
  const [provas, setProvas] = useLS("hub_provas3", []);
  const [trabalhos, setTrabalhos] = useLS("hub_trabalhos3", []);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pdfData, setPdfData] = useState(null);
  const [pdfName, setPdfName] = useState("");
  const bottomRef = useRef(null);
  const fileRef = useRef(null);
  const inputRef = useRef(null);
  const t = isDark ? DARK : LIGHT;

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, loading]);

  const addMsg = (msg) => setMessages(prev => [...prev, msg]);

  const handleSend = useCallback(async (text) => {
    const userText = (text || input).trim();
    if (!userText || loading) return;
    setInput("");
    addMsg({ role: "user", content: userText });
    setLoading(true);

    try {
      const intent = await detectIntent(userText, !!pdfData);

      const buildMsg = (prompt) => {
        if (pdfData) return [{ role: "user", content: [
          { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdfData }},
          { type: "text", text: prompt }
        ]}];
        return [{ role: "user", content: prompt }];
      };

      if (intent.intent === "flashcards") {
        const topic = intent.topic || userText;
        const prompt = `${pdfData?"Com base no PDF, gere":"Gere"} 8 flashcards sobre "${topic}".
Responda APENAS JSON: [{"frente":"pergunta","verso":"resposta (máx 3 linhas)"},...]`;
        const cards = await aiJSON(buildMsg(prompt));
        if (cards?.length) {
          addMsg({ role: "ai", type: "flashcards", data: cards, content: "" });
        } else {
          addMsg({ role: "ai", type: "text", content: "Não consegui gerar os flashcards. Seja mais específico sobre o tema." });
        }

      } else if (intent.intent === "mapa") {
        const topic = intent.topic || userText;
        const prompt = `${pdfData?"Com base no PDF,":""}Mapa mental sobre "${topic}".
JSON: {"centro":"${topic}","ramos":[{"nome":"Nome","cor":"#hex","subitens":["a","b","c"]},...]}
5 ramos, 3-4 subitens, cores vibrantes. Só JSON.`;
        const mapa = await aiJSON(buildMsg(prompt));
        if (mapa?.ramos) addMsg({ role: "ai", type: "mapa", data: mapa, content: "" });

      } else if (intent.intent === "resumo") {
        const topic = intent.topic || userText;
        const prompt = `${pdfData?"Com base no PDF,":""}Resumo estruturado de "${topic}":

📌 VISÃO GERAL (2-3 frases)

🔑 CONCEITOS PRINCIPAIS
• conceito com explicação

📐 FÓRMULAS/REGRAS (se houver)

💡 PONTOS DE ATENÇÃO

Linguagem clara. Máx 350 palavras.`;
        const resp = await ai(buildMsg(prompt), { maxTokens: 1200 });
        addMsg({ role: "ai", type: "text", content: resp });

      } else if (intent.intent === "explicar") {
        const topic = intent.topic || userText;
        const prompt = `${pdfData?"Com base no PDF,":""}Explique "${topic}" simplesmente:
1. Analogia do dia a dia
2. Conceito central (2-3 frases)
3. Exemplo prático`;
        const resp = await ai(buildMsg(prompt), { maxTokens: 1000 });
        addMsg({ role: "ai", type: "text", content: resp });

      } else if (intent.intent === "erros") {
        const prompt = `Tutor. Aluno disse: "${userText}"
🔍 ERRO: o equívoco
✅ O CORRETO: como é
💡 DICA: como não errar mais
Seja específico e encorajador.`;
        const resp = await ai([{ role: "user", content: prompt }], { maxTokens: 800 });
        addMsg({ role: "ai", type: "text", content: resp });

      } else if (intent.intent === "passos") {
        const topic = intent.topic || userText;
        const prompt = `${pdfData?"Com base no PDF,":""}Tutorial passo a passo de "${topic}".
JSON: {"titulo":"título","passos":[{"numero":1,"titulo":"passo","explicacao":"explicação","exemplo":"exemplo","pergunta":"pergunta de verificação"},...]}
5-6 passos. Só JSON.`;
        const passos = await aiJSON(buildMsg(prompt), 2500);
        if (passos?.passos) addMsg({ role: "ai", type: "passos", data: passos, content: "" });

      } else if (intent.intent === "prova") {
        const extractPrompt = `Da mensagem "${userText}":
JSON: {"materia":"matéria","data":"YYYY-MM-DD","anotacao":"detalhes"}
Só JSON.`;
        const extracted = await aiJSON([{ role: "user", content: extractPrompt }], 300);
        if (extracted?.materia && extracted?.data) {
          const prova = { materia: extracted.materia, data: extracted.data, status: "agendada", nota: "", anotacao: extracted.anotacao || "" };
          setProvas(prev => [...prev, prova]);
          addMsg({ role: "ai", type: "prova_saved", data: prova });
          const tips = await ai([{role:"user",content:`Prova de ${extracted.materia} em ${extracted.data}. 3 dicas rápidas de revisão.`}], { maxTokens: 400 });
          addMsg({ role: "ai", type: "text", content: tips });
        }

      } else if (intent.intent === "trabalho") {
        const extractPrompt = `Da mensagem "${userText}":
JSON: {"titulo":"trabalho","materia":"matéria","data":"YYYY-MM-DD","anotacao":"detalhes"}
Só JSON.`;
        const extracted = await aiJSON([{ role: "user", content: extractPrompt }], 300);
        if (extracted?.titulo && extracted?.data) {
          const trabalho = { titulo: extracted.titulo, materia: extracted.materia||"", data: extracted.data, status: "pendente", prog: 0, anotacao: extracted.anotacao||"" };
          setTrabalhos(prev => [...prev, trabalho]);
          addMsg({ role: "ai", type: "trabalho_saved", data: trabalho });
        }

      } else {
        const systemCtx = `Você é um tutor inteligente. Responda de forma direta, clara e útil.${pdfData?" O aluno enviou um PDF.":""}`;
        const resp = await ai(buildMsg(systemCtx + "\n\nPergunta: " + userText), { maxTokens: 1200, search: true });
        addMsg({ role: "ai", type: "text", content: resp });
      }

    } catch (e) {
      addMsg({ role: "ai", type: "text", content: "Algo deu errado. Tente de novo." });
    }

    setLoading(false);
    inputRef.current?.focus();
  }, [input, loading, pdfData]);

  const handleFile = (e) => {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => { setPdfData(ev.target.result.split(",")[1]); setPdfName(file.name); };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: ${t.bg}; font-family: 'DM Sans', sans-serif; color: ${t.text}; }
        input, select, button, textarea { font-family: 'DM Sans', sans-serif; }
        ::-webkit-scrollbar { width: 3px; }
        ::-webkit-scrollbar-thumb { background: ${t.border}; border-radius: 3px; }
        textarea { resize: none; }
        button:disabled { opacity: 0.35; cursor: not-allowed; }
        @keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.5;transform:scale(0.85)} }
        @keyframes fadeSlide { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }
        .msg-enter { animation: fadeSlide .3s cubic-bezier(.4,0,.2,1); }
        .chip:hover { border-color: ${t.accent} !important; color: ${t.accent} !important; transform: translateY(-1px); }
        .chip { transition: all .2s; }
        .send-btn:hover { opacity: 0.88; transform: scale(0.97); }
        .send-btn { transition: all .15s; }
      `}</style>

      <div style={{ display: "flex", height: "100vh", background: t.bg, overflow: "hidden" }}>

        {/* ── SIDEBAR ─────────────────────────────────────────────────────── */}
        <div style={{
          width: 214, background: t.surface, borderRight: `1px solid ${t.border}`,
          display: "flex", flexDirection: "column", padding: "22px 14px", gap: 22,
          flexShrink: 0, overflowY: "auto",
        }}>
          {/* Logo */}
          <div style={{ paddingLeft: 2 }}>
            <div style={{ fontSize: 9, color: t.muted, letterSpacing: 2, textTransform: "uppercase", fontFamily: "'DM Mono', monospace", marginBottom: 3 }}>pequeno gênio</div>
            <div style={{ fontSize: 17, fontWeight: 800, color: t.text, fontFamily: "'Syne', sans-serif", letterSpacing: -0.5 }}>Hub de Estudos</div>
          </div>

          {/* Divider */}
          <div style={{ height: 1, background: t.border }} />

          {/* Timer */}
          <div>
            <SectionLabel label="timer" t={t} />
            <PomodoroMini t={t} />
          </div>

          {/* Provas */}
          {provas.filter(p=>p.data>=todayISO()).length > 0 && (
            <div>
              <SectionLabel label="provas" t={t} />
              <ProvasSidebar provas={provas} t={t} />
            </div>
          )}

          {/* Trabalhos */}
          {trabalhos.filter(tr=>tr.data>=todayISO()).length > 0 && (
            <div>
              <SectionLabel label="trabalhos" t={t} />
              <TrabalhosSidebar trabalhos={trabalhos} t={t} />
            </div>
          )}

          {/* Bottom actions */}
          <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 5 }}>
            <button onClick={() => { if(window.confirm("Limpar todo o histórico?")) setMessages([]); }}
              style={{ ...ghostBtn(t), width: "100%", fontSize: 11 }}>
              limpar histórico
            </button>
            <button onClick={() => setIsDark(d => !d)}
              style={{ ...ghostBtn(t), width: "100%", fontSize: 11 }}>
              {isDark ? "☀ modo claro" : "◐ modo escuro"}
            </button>
          </div>
        </div>

        {/* ── CHAT AREA ────────────────────────────────────────────────────── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, position: "relative" }}>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: "auto", padding: "32px 36px 20px" }}>

            {/* Empty state */}
            {messages.length === 0 && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 32, paddingBottom: 80 }}>
                {/* Hero */}
                <div style={{ textAlign: "center", maxWidth: 420 }}>
                  <div style={{
                    width: 64, height: 64, borderRadius: 20, margin: "0 auto 18px",
                    background: `linear-gradient(135deg, ${t.accent}22, ${t.accent2}22)`,
                    border: `1px solid ${t.accent}30`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 28,
                  }}>🧠</div>
                  <div style={{ fontSize: 24, fontWeight: 800, color: t.text, fontFamily: "'Syne', sans-serif", letterSpacing: -0.5, marginBottom: 8 }}>
                    O que vamos estudar?
                  </div>
                  <div style={{ fontSize: 14, color: t.muted, lineHeight: 1.6 }}>
                    Fale naturalmente. Crio flashcards, resumos, mapas mentais e muito mais.
                  </div>
                </div>

                {/* Chips */}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", maxWidth: 520 }}>
                  {SUGGESTIONS.map((s, i) => (
                    <button key={i} className="chip" onClick={() => handleSend(s.text)} style={{
                      background: t.surface2, border: `1px solid ${t.border}`,
                      borderRadius: 20, padding: "8px 14px", fontSize: 13, color: t.text, cursor: "pointer",
                      display: "flex", alignItems: "center", gap: 6,
                    }}>
                      <span style={{ fontSize: 14 }}>{s.icon}</span>
                      {s.text}
                    </button>
                  ))}
                </div>

                {/* Capabilities row */}
                <div style={{ display: "flex", gap: 10 }}>
                  {[["🃏","Flashcards"],["🗺️","Mapas"],["📝","Resumos"],["🪜","Passos"],["📅","Agenda"]].map(([icon, label]) => (
                    <div key={label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "10px 12px", background: t.surface2, borderRadius: 10, border: `1px solid ${t.border}`, minWidth: 62 }}>
                      <span style={{ fontSize: 18 }}>{icon}</span>
                      <span style={{ fontSize: 10, color: t.muted, fontFamily: "'DM Mono', monospace" }}>{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Messages */}
            {messages.map((msg, i) => (
              <div key={i} className="msg-enter">
                <Message msg={msg} t={t} />
              </div>
            ))}

            {/* Loading indicator */}
            {loading && (
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 20 }}>
                <div style={{ fontSize: 9, color: t.muted, letterSpacing: 1.5, textTransform: "uppercase", fontFamily: "'DM Mono', monospace", paddingTop: 16 }}>gênio</div>
                <div style={{ padding: "14px 18px", background: t.surface2, border: `1px solid ${t.border}`, borderRadius: "18px 18px 18px 5px", display: "flex", gap: 5, alignItems: "center" }}>
                  {[0,1,2].map(i => (
                    <div key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: t.accent, animation: `pulse 1.2s ease-in-out ${i*0.18}s infinite` }}/>
                  ))}
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* ── INPUT BAR ─────────────────────────────────────────────────── */}
          <div style={{ padding: "12px 24px 18px", borderTop: `1px solid ${t.border}`, background: t.surface }}>

            {/* PDF badge */}
            {pdfData && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, padding: "7px 12px", background: t.accentBg, border: `1px solid ${t.accent}25`, borderRadius: 8 }}>
                <span style={{ fontSize: 12 }}>📄</span>
                <span style={{ fontSize: 12, color: t.accent, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: "'DM Mono', monospace" }}>{pdfName}</span>
                <button onClick={() => { setPdfData(null); setPdfName(""); }} style={{ background: "none", border: "none", cursor: "pointer", color: t.muted, fontSize: 14, lineHeight: 1 }}>✕</button>
              </div>
            )}

            <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
              <input type="file" accept=".pdf" ref={fileRef} onChange={handleFile} style={{ display: "none" }}/>
              <button onClick={() => fileRef.current.click()} style={{
                ...ghostBtn(t), padding: "10px 11px", fontSize: 15, flexShrink: 0,
                borderColor: pdfData ? t.accent+"50" : t.border, color: pdfData ? t.accent : t.muted,
              }}>📎</button>

              <textarea
                ref={inputRef}
                value={input}
                onChange={e => { setInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 140)+"px"; }}
                onKeyDown={handleKeyDown}
                placeholder="Explica, cria flashcards, faz resumo, agenda prova…"
                rows={1}
                style={{
                  flex: 1, background: t.input, border: `1px solid ${t.inputBorder}`,
                  borderRadius: 12, color: t.text, padding: "11px 14px",
                  fontSize: 14, outline: "none", lineHeight: 1.55, minHeight: 44, maxHeight: 140,
                  transition: "border-color .2s",
                }}
                onFocus={e => e.target.style.borderColor = t.accent+"55"}
                onBlur={e => e.target.style.borderColor = t.inputBorder}
              />

              <button className="send-btn" onClick={() => handleSend()} disabled={!input.trim() || loading} style={{
                background: `linear-gradient(135deg, ${t.accent}, ${t.accent2})`,
                color: "#fff", border: "none", borderRadius: 12,
                padding: "11px 18px", flexShrink: 0, fontSize: 16,
                cursor: "pointer", boxShadow: `0 4px 16px ${t.accentGlow}`,
                opacity: (!input.trim() || loading) ? 0.35 : 1,
              }}>→</button>
            </div>

            <div style={{ fontSize: 10, color: t.muted, marginTop: 7, textAlign: "center", fontFamily: "'DM Mono', monospace", letterSpacing: 0.5 }}>
              enter enviar · shift+enter nova linha · 📎 pdf
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function SectionLabel({ label, t }) {
  return <div style={{ fontSize: 9, fontWeight: 600, color: t.muted, letterSpacing: 2, textTransform: "uppercase", fontFamily: "'DM Mono', monospace", marginBottom: 8 }}>{label}</div>;
}
