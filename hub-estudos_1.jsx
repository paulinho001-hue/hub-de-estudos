import { useState, useEffect, useRef, useCallback } from "react";

// ── THEME ─────────────────────────────────────────────────────────────────────
const DARK = {
  bg: "#0a0a0a", surface: "#111", surface2: "#161616", border: "#222",
  text: "#f0f0ec", muted: "#555", soft: "#333", accent: "#6366f1",
  accentBg: "#6366f115", input: "#141414", inputBorder: "#252525",
};
const LIGHT = {
  bg: "#f5f5f1", surface: "#fff", surface2: "#f9f9f6", border: "#e8e8e4",
  text: "#1a1a1a", muted: "#999", soft: "#ddd", accent: "#6366f1",
  accentBg: "#6366f110", input: "#f0f0ec", inputBorder: "#e0e0dc",
};

// ── API ───────────────────────────────────────────────────────────────────────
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

// ── HELPERS ───────────────────────────────────────────────────────────────────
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

// ── INTENT DETECTION ─────────────────────────────────────────────────────────
// The AI classifies the user's message and returns structured intent
async function detectIntent(userMsg, pdfAvailable) {
  const prompt = `Você é um classificador de intenção para um hub de estudos. 
Dado o texto do usuário, retorne APENAS JSON com:
{
  "intent": "flashcards"|"resumo"|"mapa"|"explicar"|"erros"|"passos"|"prova"|"trabalho"|"chat"|"pomodoro",
  "topic": "tema extraído (string)",
  "extra": {} 
}

Regras:
- "flashcards": quer criar cards, estudar com flashcards
- "resumo": quer resumo, síntese, recapitulação
- "mapa": quer mapa mental, mapa conceitual
- "explicar": quer entender algo, explicação simples, o que é X
- "erros": quer corrigir raciocínio, identificar erro, por que errei
- "passos": quer aprender passo a passo, tutorial, como fazer X
- "prova": menciona prova, data, matéria, quando é, tenho prova
- "trabalho": menciona trabalho, entrega, deadline, tarefa
- "pomodoro": quer iniciar timer, focar, pomodoro
- "chat": conversa geral, dúvida pontual, qualquer outra coisa

PDF disponível: ${pdfAvailable}
Mensagem: "${userMsg}"

Só JSON, sem mais nada.`;

  const result = await aiJSON([{ role: "user", content: prompt }], 300);
  return result || { intent: "chat", topic: userMsg, extra: {} };
}

// ── RENDERERS ─────────────────────────────────────────────────────────────────
// Each renderer takes (data, theme) and returns JSX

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
      {/* Stats bar */}
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <span style={{ fontSize: 11, color: t.muted }}>{idx+1}/{cards.length}</span>
        <div style={{ flex: 1, height: 3, background: t.border, borderRadius: 4 }}>
          <div style={{ width: `${((idx+1)/cards.length)*100}%`, height: "100%", background: t.accent, borderRadius: 4, transition: "width .3s" }} />
        </div>
        <span style={{ fontSize: 11, color: "#10b981" }}>✓ {ok}</span>
        <span style={{ fontSize: 11, color: "#ef4444" }}>✗ {err}</span>
      </div>

      {/* Card */}
      <div
        onClick={() => setFlipped(f => !f)}
        style={{
          minHeight: 160, borderRadius: 14, border: `1.5px solid ${res==="ok"?"#10b98144":res==="err"?"#ef444444":t.accent+"44"}`,
          background: res==="ok"?"#10b98108":res==="err"?"#ef444408":t.surface2,
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          padding: "28px 24px", cursor: "pointer", textAlign: "center", gap: 10, userSelect: "none",
          transition: "all .2s",
        }}
      >
        <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: t.accent, textTransform: "uppercase" }}>
          {flipped ? "RESPOSTA" : "PERGUNTA"}
        </div>
        <div style={{ fontSize: 15, color: t.text, lineHeight: 1.7, fontWeight: flipped ? 400 : 600 }}>
          {flipped ? card.verso : card.frente}
        </div>
        {!flipped && <div style={{ fontSize: 11, color: t.muted }}>toque para revelar</div>}
      </div>

      {/* Actions */}
      {flipped && !res && (
        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => { setResults(r => ({...r,[idx]:"ok"})); setTimeout(() => { if(idx<cards.length-1){setIdx(i=>i+1);setFlipped(false);}},350); }}
            style={btnStyle("#10b981")}>✓ Sabia</button>
          <button onClick={() => { setResults(r => ({...r,[idx]:"err"})); setTimeout(() => { if(idx<cards.length-1){setIdx(i=>i+1);setFlipped(false);}},350); }}
            style={btnStyle("#ef4444")}>✗ Errei</button>
        </div>
      )}

      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={() => { if(idx>0){setIdx(i=>i-1);setFlipped(false);} }} style={ghostBtn(t)} disabled={idx===0}>← Ant</button>
        <button onClick={() => { if(idx<cards.length-1){setIdx(i=>i+1);setFlipped(false);} }} style={ghostBtn(t)} disabled={idx===cards.length-1}>Próx →</button>
        {Object.keys(results).length > 0 && (
          <button onClick={() => { setIdx(0); setFlipped(false); setResults({}); }} style={ghostBtn(t)}>↺ Reiniciar</button>
        )}
      </div>

      {/* List */}
      <div style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 200, overflowY: "auto" }}>
        {cards.map((c, i) => (
          <div key={i} onClick={() => { setIdx(i); setFlipped(false); }} style={{
            padding: "7px 12px", borderRadius: 8, cursor: "pointer", fontSize: 12,
            background: i===idx ? t.accentBg : t.input,
            borderLeft: `3px solid ${results[i]==="ok"?"#10b981":results[i]==="err"?"#ef4444":i===idx?t.accent:"transparent"}`,
            color: t.text,
          }}>{c.frente}</div>
        ))}
      </div>
    </div>
  );
}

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
                <line x1={cx} y1={cy} x2={bx} y2={by} stroke={ramo.cor} strokeWidth="2" opacity="0.4"/>
                <circle cx={bx} cy={by} r={50} fill={ramo.cor+"18"} stroke={ramo.cor} strokeWidth="1.5"/>
                <text x={bx} y={by} textAnchor="middle" dominantBaseline="middle" fontSize="11" fontWeight="700" fill={ramo.cor}>
                  {ramo.nome.length>11?ramo.nome.slice(0,11)+"…":ramo.nome}
                </text>
                {ramo.subitens?.map((sub, j) => {
                  const sa = angle+(j-(ramo.subitens.length-1)/2)*0.52;
                  const sx = bx+105*Math.cos(sa), sy = by+105*Math.sin(sa);
                  return (
                    <g key={j}>
                      <line x1={bx} y1={by} x2={sx} y2={sy} stroke={ramo.cor} strokeWidth="1" opacity="0.3" strokeDasharray="3,2"/>
                      <rect x={sx-32} y={sy-11} width="64" height="22" rx="5" fill={t.surface} stroke={ramo.cor} strokeWidth="1" opacity="0.9"/>
                      <text x={sx} y={sy} textAnchor="middle" dominantBaseline="middle" fontSize="9" fill={t.text}>
                        {sub.length>13?sub.slice(0,13)+"…":sub}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
          <circle cx={cx} cy={cy} r={55} fill={t.accent}/>
          <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" fontSize="12" fontWeight="700" fill="#fff">
            {mapa.centro?.length>10?mapa.centro.slice(0,10)+"…":mapa.centro}
          </text>
        </svg>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(180px,1fr))", gap: 10 }}>
        {mapa.ramos.map((r, i) => (
          <div key={i} style={{ background: r.cor+"10", border: `1px solid ${r.cor}30`, borderRadius: 10, padding: "10px 12px" }}>
            <div style={{ fontWeight: 700, fontSize: 12, color: r.cor, marginBottom: 6 }}>{r.nome}</div>
            {r.subitens?.map((s, j) => <div key={j} style={{ fontSize: 11, color: t.text, marginBottom: 2 }}>· {s}</div>)}
          </div>
        ))}
      </div>
      <button onClick={() => copy(mapa.ramos.map(r=>`▸ ${r.nome}\n${r.subitens?.map(s=>`  · ${s}`).join("\n")}`).join("\n\n"))}
        style={{ ...ghostBtn(t), marginTop: 10, fontSize: 11 }}>📋 Copiar texto</button>
    </div>
  );
}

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
    const f = await ai([{role:"user",content:`Tutor. Passo: "${passo.titulo}". Pergunta: "${passo.pergunta}". Resposta do aluno: "${resp}". Avalie em 2 frases, seja encorajador.`}], { maxTokens: 400 });
    setFeedback(f); setLoading(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {/* Progress dots */}
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        {data.passos.map((_, i) => (
          <div key={i} onClick={() => { setAtual(i); setResp(""); setFeedback(""); }} style={{
            width: i===atual?24:8, height: 8, borderRadius: 4, cursor: "pointer",
            background: i<atual?"#10b981":i===atual?t.accent:t.border,
            transition: "all .2s",
          }}/>
        ))}
        <span style={{ fontSize: 11, color: t.muted, marginLeft: 4 }}>{atual+1}/{data.passos.length}</span>
      </div>

      <div style={{ background: t.accentBg, border: `1px solid ${t.accent}22`, borderRadius: 12, padding: "14px 16px" }}>
        <div style={{ fontSize: 10, color: t.accent, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 }}>{data.titulo}</div>
        <div style={{ fontSize: 15, fontWeight: 700, color: t.text }}>{passo.titulo}</div>
      </div>

      <div style={{ fontSize: 13, lineHeight: 1.9, color: t.text, whiteSpace: "pre-wrap" }}>{passo.explicacao}</div>

      <div style={{ background: t.input, borderRadius: 10, padding: "12px 14px", fontFamily: "monospace", fontSize: 12, lineHeight: 1.7, color: t.text }}>
        💡 {passo.exemplo}
      </div>

      <div>
        <div style={{ fontSize: 13, fontWeight: 600, color: t.text, marginBottom: 8 }}>{passo.pergunta}</div>
        <textarea value={resp} onChange={e => setResp(e.target.value)}
          placeholder="Sua resposta…"
          style={{ width: "100%", background: t.input, border: `1px solid ${t.inputBorder}`, borderRadius: 8, color: t.text, padding: "9px 12px", fontSize: 13, outline: "none", fontFamily: "inherit", minHeight: 70, resize: "vertical", lineHeight: 1.6 }}
        />
        <button onClick={verificar} disabled={loading || !resp.trim()} style={{ ...btnStyle(t.accent), marginTop: 6, fontSize: 12 }}>
          {loading ? "Verificando…" : "✓ Verificar"}
        </button>
        {feedback && (
          <div style={{ marginTop: 10, padding: "12px", background: "#10b98110", border: "1px solid #10b98130", borderRadius: 10, fontSize: 13, color: t.text, lineHeight: 1.7 }}>
            {feedback}
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        {atual > 0 && <button onClick={() => { setAtual(i=>i-1); setResp(""); setFeedback(""); }} style={ghostBtn(t)}>← Anterior</button>}
        {atual < data.passos.length-1
          ? <button onClick={() => { setAtual(i=>i+1); setResp(""); setFeedback(""); }} style={btnStyle(t.accent)}>Próximo →</button>
          : <div style={{ padding: "9px 16px", background: "#10b98115", border: "1px solid #10b98130", borderRadius: 8, fontSize: 13, color: "#10b981", fontWeight: 600 }}>🎉 Concluído!</div>
        }
      </div>
    </div>
  );
}

// ── BUTTON STYLES ─────────────────────────────────────────────────────────────
const btnStyle = (color) => ({
  background: color, color: "#fff", border: "none", borderRadius: 8,
  padding: "9px 18px", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
});
const ghostBtn = (t) => ({
  background: "transparent", color: t.muted, border: `1px solid ${t.border}`,
  borderRadius: 8, padding: "7px 14px", fontSize: 12, fontWeight: 500, cursor: "pointer", fontFamily: "inherit",
});

// ── SUGGESTION CHIPS ──────────────────────────────────────────────────────────
const SUGGESTIONS = [
  "Explica termodinâmica de forma simples",
  "Cria flashcards sobre derivadas",
  "Faz um resumo de eletromagnetismo",
  "Ensina passo a passo como resolver EDO",
  "Mapa mental de mecânica clássica",
];

// ── CHAT MESSAGE ──────────────────────────────────────────────────────────────
function Message({ msg, t }) {
  const isUser = msg.role === "user";
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (typeof msg.content === "string") { copy(msg.content); setCopied(true); setTimeout(() => setCopied(false), 1500); }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: isUser ? "flex-end" : "flex-start", gap: 4, marginBottom: 18 }}>
      {/* Label */}
      <div style={{ fontSize: 10, color: t.muted, letterSpacing: 1, textTransform: "uppercase", paddingLeft: isUser ? 0 : 2 }}>
        {isUser ? "você" : "ia"}
      </div>

      {/* Bubble */}
      <div style={{
        maxWidth: "88%", padding: "12px 16px", borderRadius: isUser ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
        background: isUser ? t.accent : t.surface2,
        border: isUser ? "none" : `1px solid ${t.border}`,
        fontSize: 14, lineHeight: 1.75, color: isUser ? "#fff" : t.text,
      }}>
        {/* Rendered content */}
        {msg.type === "flashcards" && <FlashcardsResult cards={msg.data} t={t} />}
        {msg.type === "mapa" && <MapaResult mapa={msg.data} t={t} />}
        {msg.type === "passos" && <PassosResult passos={msg.data} t={t} />}
        {msg.type === "prova_saved" && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 20 }}>📝</span>
            <div>
              <div style={{ fontWeight: 600 }}>Prova adicionada!</div>
              <div style={{ fontSize: 12, color: t.muted, marginTop: 2 }}>{msg.data.materia} · {msg.data.data}</div>
            </div>
          </div>
        )}
        {msg.type === "trabalho_saved" && (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 20 }}>📋</span>
            <div>
              <div style={{ fontWeight: 600 }}>Trabalho adicionado!</div>
              <div style={{ fontSize: 12, color: t.muted, marginTop: 2 }}>{msg.data.titulo} · {msg.data.data}</div>
            </div>
          </div>
        )}
        {(!msg.type || msg.type === "text") && (
          <div style={{ whiteSpace: "pre-wrap" }}>{msg.content}</div>
        )}
      </div>

      {/* Copy for AI messages */}
      {!isUser && (!msg.type || msg.type === "text") && (
        <button onClick={handleCopy} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 11, color: t.muted, padding: "2px 4px" }}>
          {copied ? "✓ copiado" : "📋 copiar"}
        </button>
      )}
    </div>
  );
}

// ── PROVAS SIDEBAR ────────────────────────────────────────────────────────────
function ProvasSidebar({ provas, t }) {
  const sorted = [...provas].filter(p => p.data >= todayISO()).sort((a,b) => a.data.localeCompare(b.data)).slice(0,5);
  if (!sorted.length) return null;
  const daysLeft = iso => Math.ceil((new Date(iso)-new Date(todayISO()))/86400000);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {sorted.map((p, i) => {
        const d = daysLeft(p.data);
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: t.surface2, borderRadius: 10, border: `1px solid ${t.border}` }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: d<=3?"#ef4444":d<=7?"#f59e0b":"#10b981", flexShrink: 0 }}/>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: t.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.materia}</div>
              <div style={{ fontSize: 10, color: t.muted }}>{d===0?"Hoje":d===1?"Amanhã":`${d}d`}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── TRABALHOS SIDEBAR ─────────────────────────────────────────────────────────
function TrabalhosSidebar({ trabalhos, t }) {
  const sorted = [...trabalhos].filter(p => p.data >= todayISO()).sort((a,b) => a.data.localeCompare(b.data)).slice(0,5);
  if (!sorted.length) return null;
  const daysLeft = iso => Math.ceil((new Date(iso)-new Date(todayISO()))/86400000);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {sorted.map((tr, i) => {
        const d = daysLeft(tr.data);
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: t.surface2, borderRadius: 10, border: `1px solid ${t.border}` }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: t.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{tr.titulo}</div>
              <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 2 }}>
                <div style={{ height: 3, width: 50, background: t.border, borderRadius: 4 }}>
                  <div style={{ width: `${tr.prog||0}%`, height: "100%", background: t.accent, borderRadius: 4 }}/>
                </div>
                <span style={{ fontSize: 10, color: t.muted }}>{d===0?"Hoje":d===1?"Amanhã":`${d}d`}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── POMODORO MINI ─────────────────────────────────────────────────────────────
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
  const color = isBreak ? "#10b981" : t.accent;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", background: t.surface2, borderRadius: 12, border: `1px solid ${t.border}` }}>
      <div style={{ position: "relative", width: 44, height: 44, flexShrink: 0 }}>
        <svg width="44" height="44" style={{ transform: "rotate(-90deg)" }}>
          <circle cx="22" cy="22" r="18" fill="none" stroke={t.border} strokeWidth="3"/>
          <circle cx="22" cy="22" r="18" fill="none" stroke={color} strokeWidth="3"
            strokeDasharray={`${2*Math.PI*18}`}
            strokeDashoffset={`${2*Math.PI*18*(1-pct/100)}`}
            strokeLinecap="round" style={{ transition: "stroke-dashoffset 1s linear" }}
          />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 700, color: t.text }}>{m}:{s}</div>
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 11, color: t.muted }}>{isBreak ? "☕ Pausa" : "🎯 Foco"}</div>
      </div>
      <button onClick={() => setRunning(r=>!r)} style={{ ...btnStyle(color), padding: "6px 12px", fontSize: 12 }}>
        {running ? "⏸" : "▶"}
      </button>
      <button onClick={() => { setRunning(false); setSecs(isBreak?BREAK:WORK); }} style={{ ...ghostBtn(t), padding: "6px 10px" }}>↺</button>
    </div>
  );
}

// ── MAIN APP ──────────────────────────────────────────────────────────────────
export default function App() {
  const [isDark, setIsDark] = useLS("hub_dark2", true);
  const [messages, setMessages] = useLS("hub_msgs", []);
  const [provas, setProvas] = useLS("hub_provas", []);
  const [trabalhos, setTrabalhos] = useLS("hub_trabalhos", []);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pdfData, setPdfData] = useState(null);
  const [pdfName, setPdfName] = useState("");
  const [showRight, setShowRight] = useState(true);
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
      // Detect intent
      const intent = await detectIntent(userText, !!pdfData);

      // Build base messages with PDF if available
      const buildMsg = (prompt) => {
        if (pdfData) return [{ role: "user", content: [
          { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdfData }},
          { type: "text", text: prompt }
        ]}];
        return [{ role: "user", content: prompt }];
      };

      if (intent.intent === "flashcards") {
        const topic = intent.topic || userText;
        const prompt = `${pdfData?"Com base no PDF enviado, gere":"Gere"} 8 flashcards sobre "${topic}".
Responda APENAS com JSON: [{"frente":"pergunta","verso":"resposta (máx 3 linhas)"},...]
Nada além do JSON.`;
        const cards = await aiJSON(buildMsg(prompt));
        if (cards?.length) {
          addMsg({ role: "ai", type: "flashcards", data: cards, content: `Aqui estão ${cards.length} flashcards sobre **${topic}**:` });
        } else {
          addMsg({ role: "ai", type: "text", content: "Não consegui gerar os flashcards. Tente ser mais específico sobre o tema." });
        }

      } else if (intent.intent === "mapa") {
        const topic = intent.topic || userText;
        const prompt = `${pdfData?"Com base no PDF,":""}Crie um mapa mental sobre "${topic}".
JSON: {"centro":"${topic}","ramos":[{"nome":"Nome","cor":"#hex","subitens":["a","b","c"]},...]}
5 ramos, 3-4 subitens cada, cores vibrantes. Só JSON.`;
        const mapa = await aiJSON(buildMsg(prompt));
        if (mapa?.ramos) {
          addMsg({ role: "ai", type: "mapa", data: mapa, content: "" });
        }

      } else if (intent.intent === "resumo") {
        const topic = intent.topic || userText;
        const prompt = `${pdfData?"Com base no PDF enviado,":""} Crie um resumo estruturado sobre "${topic}":

📌 VISÃO GERAL (2-3 frases)

🔑 CONCEITOS PRINCIPAIS
• conceito com explicação breve

📐 FÓRMULAS/REGRAS (se houver)

💡 PONTOS DE ATENÇÃO

Use linguagem clara. Máximo 350 palavras.`;
        const resp = await ai(buildMsg(prompt), { maxTokens: 1200 });
        addMsg({ role: "ai", type: "text", content: resp });

      } else if (intent.intent === "explicar") {
        const topic = intent.topic || userText;
        const prompt = `${pdfData?"Com base no PDF,":""}Explique "${topic}" de forma bem simples:
1. Comece com uma analogia do dia a dia
2. Explique o conceito central em 2-3 frases simples
3. Um exemplo prático concreto
Use linguagem acessível.`;
        const resp = await ai(buildMsg(prompt), { maxTokens: 1000 });
        addMsg({ role: "ai", type: "text", content: resp });

      } else if (intent.intent === "erros") {
        const prompt = `Você é um tutor. O aluno disse: "${userText}"
Analise e responda:
🔍 ERRO IDENTIFICADO: o equívoco ou confusão
✅ O CORRETO: como é na verdade
💡 DICA: forma prática de não errar mais
Seja específico e encorajador.`;
        const resp = await ai([{ role: "user", content: prompt }], { maxTokens: 800 });
        addMsg({ role: "ai", type: "text", content: resp });

      } else if (intent.intent === "passos") {
        const topic = intent.topic || userText;
        const prompt = `${pdfData?"Com base no PDF,":""}Crie tutorial passo a passo para "${topic}".
JSON: {"titulo":"título","passos":[{"numero":1,"titulo":"passo","explicacao":"explicação","exemplo":"exemplo","pergunta":"pergunta de verificação"},...]}
5-6 passos progressivos. Só JSON.`;
        const passos = await aiJSON(buildMsg(prompt), 2500);
        if (passos?.passos) {
          addMsg({ role: "ai", type: "passos", data: passos, content: "" });
        }

      } else if (intent.intent === "prova") {
        // Extract date and subject from message with AI
        const extractPrompt = `Da mensagem "${userText}", extraia:
JSON: {"materia":"nome da matéria","data":"YYYY-MM-DD","anotacao":"detalhes extras se houver"}
Se não tiver data clara, use uma data próxima plausível. Só JSON.`;
        const extracted = await aiJSON([{ role: "user", content: extractPrompt }], 300);
        if (extracted?.materia && extracted?.data) {
          const prova = { materia: extracted.materia, data: extracted.data, status: "agendada", nota: "", anotacao: extracted.anotacao || "" };
          setProvas(prev => [...prev, prova]);
          addMsg({ role: "ai", type: "prova_saved", data: prova });
          // Also give study tips
          const tips = await ai([{role:"user",content:`Prova de ${extracted.materia} em ${extracted.data}. Dê 3 dicas rápidas de revisão de última hora.`}], { maxTokens: 400 });
          addMsg({ role: "ai", type: "text", content: tips });
        }

      } else if (intent.intent === "trabalho") {
        const extractPrompt = `Da mensagem "${userText}", extraia:
JSON: {"titulo":"título do trabalho","materia":"matéria","data":"YYYY-MM-DD","anotacao":"detalhes extras"}
Se não tiver data clara, use uma data próxima plausível. Só JSON.`;
        const extracted = await aiJSON([{ role: "user", content: extractPrompt }], 300);
        if (extracted?.titulo && extracted?.data) {
          const trabalho = { titulo: extracted.titulo, materia: extracted.materia||"", data: extracted.data, status: "pendente", prog: 0, anotacao: extracted.anotacao||"" };
          setTrabalhos(prev => [...prev, trabalho]);
          addMsg({ role: "ai", type: "trabalho_saved", data: trabalho });
        }

      } else {
        // General chat — answer the question
        const systemCtx = `Você é um tutor de estudos inteligente. Responda de forma direta, clara e útil.${pdfData?" O aluno enviou um PDF como material de estudo.":""}`;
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

  const hasEvents = provas.length > 0 || trabalhos.length > 0;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: ${t.bg}; font-family: 'DM Sans', sans-serif; color: ${t.text}; }
        input, select, button, textarea { font-family: 'DM Sans', sans-serif; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-thumb { background: ${t.border}; border-radius: 4px; }
        textarea { resize: none; }
        button:disabled { opacity: 0.4; cursor: not-allowed; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(6px)} to{opacity:1;transform:translateY(0)} }
      `}</style>

      <div style={{ display: "flex", height: "100vh", background: t.bg }}>

        {/* ── LEFT SIDEBAR ───────────────────────────────────────────────── */}
        <div style={{ width: 220, background: t.surface, borderRight: `1px solid ${t.border}`, display: "flex", flexDirection: "column", padding: "20px 14px", gap: 20, flexShrink: 0, overflowY: "auto" }}>
          {/* Pomodoro */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: t.muted, letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 10 }}>Timer</div>
            <PomodoroMini t={t} />
          </div>

          {/* Provas */}
          {provas.filter(p=>p.data>=todayISO()).length > 0 && (
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: t.muted, letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 10 }}>Provas</div>
              <ProvasSidebar provas={provas} t={t} />
            </div>
          )}

          {/* Trabalhos */}
          {trabalhos.filter(tr=>tr.data>=todayISO()).length > 0 && (
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: t.muted, letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 10 }}>Trabalhos</div>
              <TrabalhosSidebar trabalhos={trabalhos} t={t} />
            </div>
          )}

          {/* Bottom */}
          <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
            <button onClick={() => { if(window.confirm("Limpar todo o histórico?")) setMessages([]); }}
              style={{ ...ghostBtn(t), width: "100%", fontSize: 11, padding: "7px 10px" }}>
              🗑 Limpar histórico
            </button>
            <button onClick={() => setIsDark(d => !d)}
              style={{ ...ghostBtn(t), width: "100%", fontSize: 11, padding: "7px 10px" }}>
              {isDark ? "☀️ Modo claro" : "🌙 Modo escuro"}
            </button>
          </div>
        </div>

        {/* ── MAIN CHAT ──────────────────────────────────────────────────── */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: "auto", padding: "28px 32px 16px" }}>

            {/* Empty state */}
            {messages.length === 0 && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 28, paddingBottom: 60 }}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}>🧠</div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: t.text, marginBottom: 6 }}>O que você quer estudar?</div>
                  <div style={{ fontSize: 14, color: t.muted }}>Digite em linguagem natural — eu entendo e faço automaticamente.</div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", maxWidth: 560 }}>
                  {SUGGESTIONS.map((s, i) => (
                    <button key={i} onClick={() => handleSend(s)} style={{
                      background: t.surface2, border: `1px solid ${t.border}`, borderRadius: 20,
                      padding: "8px 16px", fontSize: 13, color: t.text, cursor: "pointer",
                      transition: "all .15s",
                    }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = t.accent; e.currentTarget.style.color = t.accent; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = t.border; e.currentTarget.style.color = t.text; }}
                    >{s}</button>
                  ))}
                </div>
              </div>
            )}

            {/* Messages */}
            {messages.map((msg, i) => (
              <div key={i} style={{ animation: "fadeIn .3s ease" }}>
                <Message msg={msg} t={t} />
              </div>
            ))}

            {/* Loading */}
            {loading && (
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 18 }}>
                <div style={{ fontSize: 10, color: t.muted, letterSpacing: 1, textTransform: "uppercase", paddingTop: 2 }}>ia</div>
                <div style={{ display: "flex", gap: 5, padding: "14px 18px", background: t.surface2, border: `1px solid ${t.border}`, borderRadius: "16px 16px 16px 4px" }}>
                  {[0,1,2].map(i => (
                    <div key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: t.muted, animation: `pulse 1.2s ease-in-out ${i*0.2}s infinite` }}/>
                  ))}
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* ── INPUT BAR ────────────────────────────────────────────────── */}
          <div style={{ padding: "14px 24px 20px", borderTop: `1px solid ${t.border}`, background: t.surface }}>
            {/* PDF badge */}
            {pdfData && (
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, padding: "7px 12px", background: t.accentBg, border: `1px solid ${t.accent}33`, borderRadius: 8 }}>
                <span style={{ fontSize: 13 }}>📄</span>
                <span style={{ fontSize: 12, color: t.accent, flex: 1 }}>{pdfName}</span>
                <button onClick={() => { setPdfData(null); setPdfName(""); }} style={{ background: "none", border: "none", cursor: "pointer", color: t.muted, fontSize: 14 }}>✕</button>
              </div>
            )}

            <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
              {/* PDF button */}
              <input type="file" accept=".pdf" ref={fileRef} onChange={handleFile} style={{ display: "none" }}/>
              <button onClick={() => fileRef.current.click()} style={{
                ...ghostBtn(t), padding: "10px 12px", fontSize: 16, flexShrink: 0,
                borderColor: pdfData ? t.accent+"44" : t.border,
                color: pdfData ? t.accent : t.muted,
              }}>📎</button>

              {/* Text input */}
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => { setInput(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 140)+"px"; }}
                onKeyDown={handleKeyDown}
                placeholder="Me explica, cria flashcards, faz um resumo… só digitar"
                rows={1}
                style={{
                  flex: 1, background: t.input, border: `1px solid ${t.inputBorder}`,
                  borderRadius: 12, color: t.text, padding: "11px 14px",
                  fontSize: 14, outline: "none", lineHeight: 1.5, minHeight: 44, maxHeight: 140,
                  transition: "border-color .15s",
                }}
                onFocus={e => e.target.style.borderColor = t.accent+"66"}
                onBlur={e => e.target.style.borderColor = t.inputBorder}
              />

              {/* Send button */}
              <button onClick={() => handleSend()} disabled={!input.trim() || loading} style={{
                ...btnStyle(t.accent), padding: "11px 18px", flexShrink: 0, fontSize: 15,
              }}>→</button>
            </div>

            <div style={{ fontSize: 11, color: t.muted, marginTop: 8, textAlign: "center" }}>
              Enter para enviar · Shift+Enter nova linha · 📎 para carregar PDF
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
