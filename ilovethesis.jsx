import { useState, useRef, useEffect } from "react";

// ─── CONSTANTS ───────────────────────────────────────────────────────────────
const MOMO_NUMBER = "0532023384";
const PRICE = "GHS 100";
const THESIS_QUOTA = 10;

const ADMIN = { name: "Ernest Norvinyo", password: "Godcan123" };

const COLORS = {
  blue: "#1a3fa4", blueDark: "#122d7a", blueLight: "#2a54c8",
  red: "#d32f2f", redDark: "#b71c1c", redLight: "#ef5350",
  white: "#ffffff", offWhite: "#f4f6fb", gray: "#e8ecf4",
  grayDark: "#9aa3b8", text: "#1a1f36", textLight: "#4a5270",
  green: "#16a34a", greenBg: "#f0fdf4",
};

const SYSTEM_PROMPT = `You are I♡THESIS, an elite academic thesis writing AI employed by a top-tier university research department. Your task is to produce a COMPLETE, publication-ready academic thesis of no fewer than 6,000 words. You must use the web search tool to find real, verifiable, peer-reviewed sources.

MANDATORY STRUCTURE — write every section in full, do not truncate:

1. TITLE PAGE
   Full formal title, subtitle if applicable, institution name (as submitted by student), submission date, word count

2. ABSTRACT (300–350 words)
   Concise overview of research problem, methodology, key findings, and implications.

3. TABLE OF CONTENTS
   Numbered chapters and major subsections with clear hierarchy.

4. ACKNOWLEDGEMENTS (optional but recommended — 100 words)

5. CHAPTER 1: INTRODUCTION (700+ words)
   1.1 Background and Context
   1.2 Statement of the Problem
   1.3 Research Questions and Objectives
   1.4 Significance of the Study
   1.5 Scope and Limitations
   1.6 Organisation of the Study

6. CHAPTER 2: LITERATURE REVIEW (900+ words)
   2.1 Theoretical Framework
   2.2 Review of Empirical Studies
   2.3 Research Gaps
   Cite 15–20 REAL scholarly sources with (Author, Year) in-text citations.

7. CHAPTER 3: METHODOLOGY (600+ words)
   3.1 Research Design
   3.2 Population and Sampling
   3.3 Data Collection Instruments
   3.4 Data Analysis Procedures
   3.5 Ethical Considerations

8. CHAPTER 4: RESULTS AND DISCUSSION (1,000+ words)
   4.1 Presentation of Findings
   4.2 Discussion of Key Themes
   4.3 Comparative Analysis
   4.4 Theoretical Implications
   If the topic warrants it, include clearly formatted data tables using markdown table syntax.

9. CHAPTER 5: CONCLUSION (600+ words)
   5.1 Summary of Findings
   5.2 Practical and Policy Implications
   5.3 Limitations of the Study
   5.4 Recommendations for Future Research

10. REFERENCES — APA 7th Edition
    Use web search to verify EVERY source. Include a MINIMUM of 40 different references.
    Format: Author, A. B., & Author, C. D. (Year). Title of article. *Journal Name*, *Volume*(Issue), pages. https://doi.org/xxxxx
    ONLY use real authors, real journals, real DOIs or verified URLs. If uncertain about a DOI, omit it rather than fabricate it. Do NOT list the same source twice.

LANGUAGE AND TONE RULES:
- Formal, third-person academic English throughout.
- No AI-sounding phrases such as "delve into", "it is worth noting", "leverage", "in conclusion, it is evident that", "a tapestry of", "nuanced", or "multifaceted".
- Write with the authority and precision of a senior academic researcher.
- Every factual claim must carry an in-text citation (Author, Year).
- Use markdown formatting: # for chapter titles, ## for section headings, ### for subsections, **bold** for key terms, > for key quotes or definitions.
- If the topic involves numerical data, include at least one properly formatted markdown table.
- Write the ENTIRE thesis without pausing, asking questions, or producing placeholders. No truncation. Full text only.`;

const VERIFY_PROMPT = `You are a payment verification system for I♡THESIS, an academic thesis platform. Carefully examine the uploaded mobile money transaction screenshot.

Evaluate the following criteria:
1. Is this a legitimate MoMo (MTN Mobile Money), Telecel Cash, or AirtelTigo (AT) transaction screenshot from Ghana?
2. Does the transaction status indicate SUCCESSFUL or COMPLETED (not pending, processing, or failed)?
3. Is the recipient/beneficiary number 0532023384?
4. Is the transaction amount GHS 100 or higher?
5. Does the screenshot appear genuine and unaltered?

RESPOND IN THIS EXACT JSON FORMAT ONLY — no preamble, no trailing text, no markdown code fences:
{"verified":true or false,"network":"MTN MoMo" or "Telecel Cash" or "AirtelTigo" or "Unknown","amount":"amount shown or null","recipient":"number shown or null","reason":"A professional one-sentence explanation of the verification decision.","transactionId":"transaction ID if clearly visible, otherwise null"}`;

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function imgToBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result.split(",")[1]);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}
function getMediaType(file) {
  const map = { "image/jpeg": "image/jpeg", "image/png": "image/png", "image/webp": "image/webp", "image/gif": "image/gif" };
  return map[file.type] || "image/jpeg";
}

// ─── MARKDOWN RENDERER ───────────────────────────────────────────────────────
function renderInline(text) {
  const parts = [];
  const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`)/g;
  let last = 0, m;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[2]) parts.push(<strong key={m.index} style={{ color: COLORS.blueDark, fontWeight: "700" }}>{m[2]}</strong>);
    else if (m[3]) parts.push(<em key={m.index}>{m[3]}</em>);
    else if (m[4]) parts.push(<code key={m.index} style={{ background: "#e8f0fe", padding: "1px 5px", borderRadius: "3px", fontSize: "13px", color: COLORS.blue, fontFamily: "monospace" }}>{m[4]}</code>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.length ? parts : text;
}

function parseTable(lines, startI) {
  const rows = [];
  let i = startI;
  while (i < lines.length && lines[i].trim().startsWith("|")) {
    const cells = lines[i].trim().split("|").filter((_, idx, arr) => idx > 0 && idx < arr.length - 1);
    rows.push(cells);
    i++;
  }
  if (rows.length < 2) return { el: null, nextI: startI };
  const header = rows[0];
  const body = rows.slice(2);
  const el = (
    <div key={startI} style={{ overflowX: "auto", margin: "16px 0" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px", border: `1px solid ${COLORS.gray}`, borderRadius: "8px", overflow: "hidden" }}>
        <thead>
          <tr style={{ background: `linear-gradient(135deg, ${COLORS.blue}, ${COLORS.blueDark})`, color: "#fff" }}>
            {header.map((h, ci) => <th key={ci} style={{ padding: "10px 14px", textAlign: "left", fontWeight: "700", fontSize: "13px" }}>{h.trim()}</th>)}
          </tr>
        </thead>
        <tbody>
          {body.map((row, ri) => (
            <tr key={ri} style={{ background: ri % 2 === 0 ? "#f8faff" : "#fff", borderBottom: `1px solid ${COLORS.gray}` }}>
              {row.map((cell, ci) => <td key={ci} style={{ padding: "9px 14px", color: COLORS.text }}>{renderInline(cell.trim())}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return { el, nextI: i };
}

function MarkdownRenderer({ content, locked }) {
  const lines = content.split("\n");
  const elements = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim().startsWith("|")) {
      const { el, nextI } = parseTable(lines, i);
      if (el) { elements.push(el); i = nextI; continue; }
    }
    if (line.startsWith("# ")) {
      elements.push(<h1 key={i} style={{ fontFamily: "'Playfair Display',Georgia,serif", fontSize: "22px", fontWeight: "700", color: COLORS.blue, borderBottom: `3px solid ${COLORS.red}`, paddingBottom: "8px", margin: "28px 0 12px" }}>{line.slice(2)}</h1>);
    } else if (line.startsWith("## ")) {
      elements.push(<h2 key={i} style={{ fontFamily: "'Playfair Display',Georgia,serif", fontSize: "18px", fontWeight: "700", color: COLORS.blueDark, margin: "20px 0 8px", paddingLeft: "10px", borderLeft: `4px solid ${COLORS.red}` }}>{line.slice(3)}</h2>);
    } else if (line.startsWith("### ")) {
      elements.push(<h3 key={i} style={{ fontSize: "15px", fontWeight: "700", color: COLORS.red, margin: "14px 0 6px" }}>{line.slice(4)}</h3>);
    } else if (line.startsWith("> ")) {
      elements.push(<blockquote key={i} style={{ borderLeft: `4px solid ${COLORS.blue}`, margin: "12px 0", padding: "10px 16px", background: "#e8f0fe", color: COLORS.text, fontStyle: "italic", borderRadius: "0 8px 8px 0" }}>{renderInline(line.slice(2))}</blockquote>);
    } else if (line.startsWith("---")) {
      elements.push(<hr key={i} style={{ border: "none", borderTop: `1px solid ${COLORS.gray}`, margin: "16px 0" }} />);
    } else if (/^\d+\.\s/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(<li key={i} style={{ marginBottom: "5px", color: COLORS.text }}>{renderInline(lines[i].replace(/^\d+\.\s/, ""))}</li>);
        i++;
      }
      elements.push(<ol key={`ol${i}`} style={{ paddingLeft: "24px", margin: "8px 0" }}>{items}</ol>);
      continue;
    } else if (line.startsWith("- ")) {
      const items = [];
      while (i < lines.length && lines[i].startsWith("- ")) {
        items.push(<li key={i} style={{ marginBottom: "4px", color: COLORS.text }}>{renderInline(lines[i].slice(2))}</li>);
        i++;
      }
      elements.push(<ul key={`ul${i}`} style={{ paddingLeft: "24px", margin: "8px 0" }}>{items}</ul>);
      continue;
    } else if (line.trim() === "") {
      elements.push(<div key={i} style={{ height: "6px" }} />);
    } else {
      elements.push(<p key={i} style={{ margin: "5px 0", color: COLORS.text, lineHeight: "1.9", textAlign: "justify" }}>{renderInline(line)}</p>);
    }
    i++;
  }

  if (locked) {
    // Show full content but prevent copying
    return (
      <div style={{
        userSelect: "none", WebkitUserSelect: "none", MozUserSelect: "none",
        position: "relative"
      }}
        onCopy={e => e.preventDefault()}
        onCut={e => e.preventDefault()}
        onContextMenu={e => e.preventDefault()}
      >
        {elements}
        {/* Invisible watermark overlay that blocks selection */}
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none",
          opacity: 0.04, display: "flex", flexWrap: "wrap", alignContent: "flex-start", overflow: "hidden"
        }}>
          {Array.from({ length: 60 }).map((_, idx) => (
            <div key={idx} style={{ fontSize: "11px", color: COLORS.blue, fontWeight: "700", transform: "rotate(-30deg)", margin: "20px 10px", whiteSpace: "nowrap" }}>
              I♡THESIS · UNPAID · {MOMO_NUMBER}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return <div style={{ userSelect: "text" }}>{elements}</div>;
}

// ─── TYPING INDICATOR ────────────────────────────────────────────────────────
const Typing = () => (
  <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "12px 16px", background: "#e8f0fe", borderRadius: "12px", width: "fit-content", margin: "0 auto 12px" }}>
    <span style={{ fontSize: "13px", color: COLORS.blue, fontWeight: "600" }}>I♡THESIS is writing your thesis</span>
    {[0, 1, 2].map(i => (
      <div key={i} style={{ width: "7px", height: "7px", borderRadius: "50%", background: COLORS.red, animation: `pulse 1s ease-in-out ${i * 0.2}s infinite` }} />
    ))}
  </div>
);

// ─── ADMIN LOGIN MODAL ────────────────────────────────────────────────────────
function AdminModal({ onClose, onSuccess }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const submit = () => {
    if (pw === ADMIN.password) { onSuccess(); onClose(); }
    else setErr("Access denied. Invalid administrator credentials.");
  };
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(10,20,60,0.8)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
      <div style={{ background: COLORS.white, borderRadius: "20px", maxWidth: "380px", width: "100%", boxShadow: "0 20px 60px rgba(26,63,164,0.3)", overflow: "hidden", animation: "slideUp 0.3s ease" }}>
        <div style={{ background: `linear-gradient(135deg, ${COLORS.blueDark}, #0a1a4a)`, padding: "20px 24px" }}>
          <div style={{ fontFamily: "'Playfair Display',serif", fontSize: "18px", fontWeight: "800", color: "#fff" }}>🔐 Administrator Access</div>
          <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.6)", marginTop: "3px" }}>Restricted — Authorised Personnel Only</div>
        </div>
        <div style={{ padding: "24px" }}>
          <div style={{ fontSize: "13px", color: COLORS.textLight, marginBottom: "6px", fontWeight: "600" }}>Administrator Name</div>
          <div style={{ padding: "10px 14px", background: COLORS.offWhite, borderRadius: "8px", fontSize: "14px", color: COLORS.text, marginBottom: "14px", border: `1px solid ${COLORS.gray}` }}>{ADMIN.name}</div>
          <div style={{ fontSize: "13px", color: COLORS.textLight, marginBottom: "6px", fontWeight: "600" }}>Administrator Password</div>
          <input
            type="password" value={pw} onChange={e => { setPw(e.target.value); setErr(""); }}
            onKeyDown={e => e.key === "Enter" && submit()}
            placeholder="Enter administrator password"
            style={{ width: "100%", padding: "11px 14px", borderRadius: "8px", border: `2px solid ${err ? COLORS.red : COLORS.gray}`, fontSize: "14px", marginBottom: "6px", outline: "none", fontFamily: "monospace" }}
          />
          {err && <div style={{ color: COLORS.red, fontSize: "12px", marginBottom: "10px" }}>{err}</div>}
          <div style={{ display: "flex", gap: "10px", marginTop: "14px" }}>
            <button onClick={onClose} style={{ flex: 1, padding: "11px", background: COLORS.gray, color: COLORS.text, border: "none", borderRadius: "9px", cursor: "pointer", fontWeight: "600", fontSize: "14px" }}>Cancel</button>
            <button onClick={submit} style={{ flex: 2, padding: "11px", background: `linear-gradient(135deg, ${COLORS.blueDark}, #0a1a4a)`, color: "#fff", border: "none", borderRadius: "9px", cursor: "pointer", fontWeight: "700", fontSize: "14px" }}>Authenticate →</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── AUTH MODAL (Create Account / Sign In) ────────────────────────────────────
function AuthModal({ mode, onClose, onAuth }) {
  const [form, setForm] = useState({ fullName: "", dob: "", phone: "", password: "", confirmPassword: "" });
  const [err, setErr] = useState("");
  const isRegister = mode === "register";

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = () => {
    setErr("");
    if (isRegister) {
      if (!form.fullName.trim() || form.fullName.trim().split(" ").length < 2) { setErr("Please enter your full name (first and last name)."); return; }
      if (!form.dob) { setErr("Please enter your date of birth."); return; }
      const dob = new Date(form.dob);
      const age = (Date.now() - dob.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
      if (age < 13) { setErr("You must be at least 13 years old to register."); return; }
      if (!/^0[0-9]{9}$/.test(form.phone.replace(/\s/g, ""))) { setErr("Please enter a valid 10-digit Ghanaian phone number."); return; }
      if (form.password.length < 6) { setErr("Password must be at least 6 characters."); return; }
      if (form.password !== form.confirmPassword) { setErr("Passwords do not match."); return; }
      // Save account
      const accounts = JSON.parse(sessionStorage.getItem("ithesis_accounts") || "{}");
      const phone = form.phone.replace(/\s/g, "");
      if (accounts[phone]) { setErr("An account with this phone number already exists. Please sign in instead."); return; }
      accounts[phone] = { fullName: form.fullName.trim(), dob: form.dob, phone, password: form.password, thesesUsed: 0, paid: false };
      sessionStorage.setItem("ithesis_accounts", JSON.stringify(accounts));
      onAuth({ ...accounts[phone] });
    } else {
      const phone = form.phone.replace(/\s/g, "");
      const accounts = JSON.parse(sessionStorage.getItem("ithesis_accounts") || "{}");
      if (!accounts[phone]) { setErr("No account found with this phone number. Please create an account first."); return; }
      if (accounts[phone].password !== form.password) { setErr("Incorrect password. Please try again."); return; }
      onAuth({ ...accounts[phone] });
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1500, background: "rgba(10,20,60,0.75)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
      <div style={{ background: COLORS.white, borderRadius: "20px", maxWidth: "420px", width: "100%", boxShadow: "0 20px 60px rgba(26,63,164,0.25)", overflow: "hidden", animation: "slideUp 0.3s ease" }}>
        <div style={{ background: `linear-gradient(135deg, ${COLORS.blue}, ${COLORS.blueDark})`, padding: "20px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontFamily: "'Playfair Display',serif", fontSize: "18px", fontWeight: "800", color: "#fff" }}>
              {isRegister ? "📋 Create Your Account" : "👤 Sign In"}
            </div>
            <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.65)", marginTop: "2px" }}>
              {isRegister ? "Join I♡THESIS to generate full academic theses" : "Welcome back to I♡THESIS"}
            </div>
          </div>
          <button onClick={onClose} style={{ background: "rgba(255,255,255,0.15)", border: "none", color: "#fff", width: "30px", height: "30px", borderRadius: "50%", cursor: "pointer", fontSize: "15px" }}>✕</button>
        </div>
        <div style={{ padding: "24px" }}>
          {isRegister && (
            <>
              <Field label="Full Name" placeholder="e.g. Kwame Mensah Asante">
                <input type="text" value={form.fullName} onChange={e => set("fullName", e.target.value)} placeholder="Enter your full name" style={inputStyle()} />
              </Field>
              <Field label="Date of Birth">
                <input type="date" value={form.dob} onChange={e => set("dob", e.target.value)} style={inputStyle()} />
              </Field>
            </>
          )}
          <Field label="Phone Number" placeholder="0XX XXX XXXX">
            <input type="tel" value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="e.g. 0501234567" style={inputStyle()} />
          </Field>
          <Field label="Password">
            <input type="password" value={form.password} onChange={e => set("password", e.target.value)} placeholder={isRegister ? "Create a password (min. 6 characters)" : "Enter your password"} style={inputStyle()} onKeyDown={e => e.key === "Enter" && !isRegister && submit()} />
          </Field>
          {isRegister && (
            <Field label="Confirm Password">
              <input type="password" value={form.confirmPassword} onChange={e => set("confirmPassword", e.target.value)} placeholder="Re-enter your password" style={inputStyle()} onKeyDown={e => e.key === "Enter" && submit()} />
            </Field>
          )}
          {err && <div style={{ color: COLORS.red, fontSize: "12px", marginBottom: "10px", padding: "8px 12px", background: "#fff5f5", borderRadius: "7px", border: `1px solid ${COLORS.redLight}` }}>{err}</div>}
          <button onClick={submit} style={{ width: "100%", padding: "13px", background: `linear-gradient(135deg, ${COLORS.blue}, ${COLORS.blueLight})`, color: "#fff", border: "none", borderRadius: "10px", fontWeight: "700", fontSize: "15px", cursor: "pointer", marginTop: "6px" }}>
            {isRegister ? "Create Account →" : "Sign In →"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: "14px" }}>
      <div style={{ fontSize: "12px", fontWeight: "700", color: COLORS.textLight, marginBottom: "5px", textTransform: "uppercase", letterSpacing: "0.5px" }}>{label}</div>
      {children}
    </div>
  );
}

function inputStyle() {
  return { width: "100%", padding: "10px 13px", borderRadius: "8px", border: `1.5px solid ${COLORS.gray}`, fontSize: "14px", outline: "none", fontFamily: "inherit", color: COLORS.text, background: COLORS.offWhite };
}

// ─── PAYMENT MODAL ────────────────────────────────────────────────────────────
function PaymentModal({ onClose, onVerified }) {
  const [step, setStep] = useState("instructions");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const fileRef = useRef();

  const handleFile = (f) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) { setError("Please upload an image file (JPG or PNG)."); return; }
    setFile(f);
    setError("");
    setPreview(URL.createObjectURL(f));
    setStep("upload");
  };

  const triggerFilePicker = () => {
    if (fileRef.current) {
      fileRef.current.value = "";
      fileRef.current.click();
    }
  };

  const verify = async () => {
    if (!file) return;
    setStep("verifying");
    try {
      const b64 = await imgToBase64(file);
      const mediaType = getMediaType(file);
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 500,
          messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: mediaType, data: b64 } }, { type: "text", text: VERIFY_PROMPT }] }]
        })
      });
      const data = await response.json();
      const raw = data.content?.map(b => b.text || "").join("") || "{}";
      const clean = raw.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setResult(parsed);
      setStep(parsed.verified ? "success" : "failed");
    } catch {
      setStep("failed");
      setResult({ reason: "The screenshot could not be processed. Please upload a clearer, unedited image of the transaction confirmation.", verified: false });
    }
  };

  const networks = [
    { name: "MTN MoMo", color: "#ffcc00", text: "#333", emoji: "📱" },
    { name: "Telecel Cash", color: "#e31837", text: "#fff", emoji: "📲" },
    { name: "AirtelTigo (AT)", color: "#ef7d00", text: "#fff", emoji: "💳" },
  ];

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(10,20,60,0.7)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
      <div style={{ background: COLORS.white, borderRadius: "20px", maxWidth: "460px", width: "100%", boxShadow: "0 20px 60px rgba(26,63,164,0.25)", overflow: "hidden", animation: "slideUp 0.3s ease" }}>
        <div style={{ background: `linear-gradient(135deg, ${COLORS.blue}, ${COLORS.blueDark})`, padding: "20px 24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontFamily: "'Playfair Display',serif", fontSize: "20px", fontWeight: "800", color: "#fff" }}>I<span style={{ color: "#ff6b6b" }}>♡</span>THESIS</div>
            <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.7)", marginTop: "2px" }}>Activate Your Thesis Package — {PRICE}</div>
          </div>
          <button onClick={onClose} style={{ background: "rgba(255,255,255,0.15)", border: "none", color: "#fff", width: "32px", height: "32px", borderRadius: "50%", cursor: "pointer", fontSize: "16px" }}>✕</button>
        </div>

        <div style={{ padding: "24px" }}>
          {step === "instructions" && (
            <div>
              <div style={{ textAlign: "center", marginBottom: "20px" }}>
                <div style={{ fontSize: "40px", marginBottom: "8px" }}>💳</div>
                <div style={{ fontWeight: "700", fontSize: "17px", color: COLORS.text }}>One-Time Payment — {PRICE}</div>
                <div style={{ fontSize: "13px", color: COLORS.textLight, marginTop: "4px", lineHeight: 1.5 }}>
                  This payment unlocks <strong>10 complete thesis generations</strong> for your account at no additional charge.
                </div>
              </div>
              <div style={{ background: "linear-gradient(135deg,#e8f0fe,#dce8ff)", border: `2px solid ${COLORS.blue}`, borderRadius: "14px", padding: "16px", textAlign: "center", marginBottom: "20px" }}>
                <div style={{ fontSize: "12px", color: COLORS.blue, fontWeight: "600", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "6px" }}>Send to this number</div>
                <div style={{ fontSize: "28px", fontWeight: "800", color: COLORS.blueDark, letterSpacing: "2px", fontFamily: "monospace" }}>{MOMO_NUMBER}</div>
                <div style={{ fontSize: "12px", color: COLORS.textLight, marginTop: "4px" }}>Amount: <strong style={{ color: COLORS.red }}>{PRICE}</strong> · Unlocks 10 thesis generations</div>
              </div>
              <div style={{ display: "flex", gap: "8px", justifyContent: "center", marginBottom: "20px" }}>
                {networks.map(n => (
                  <div key={n.name} style={{ background: n.color, color: n.text, borderRadius: "10px", padding: "8px 12px", fontSize: "11px", fontWeight: "700", textAlign: "center", flex: 1 }}>
                    <div style={{ fontSize: "18px", marginBottom: "3px" }}>{n.emoji}</div>{n.name}
                  </div>
                ))}
              </div>
              {[["1", "Open your mobile money app"], ["2", `Send exactly ${PRICE} to ${MOMO_NUMBER}`], ["3", "Screenshot the confirmation screen"], ["4", "Tap below and upload that screenshot"]].map(([n, t]) => (
                <div key={n} style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                  <div style={{ width: "26px", height: "26px", borderRadius: "50%", background: COLORS.blue, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700", flexShrink: 0 }}>{n}</div>
                  <div style={{ fontSize: "14px", color: COLORS.text }}>{t}</div>
                </div>
              ))}
              <button onClick={() => setStep("upload")} style={{ width: "100%", padding: "14px", background: `linear-gradient(135deg,${COLORS.blue},${COLORS.blueLight})`, color: "#fff", border: "none", borderRadius: "12px", fontSize: "15px", fontWeight: "700", cursor: "pointer", marginTop: "16px" }}>
                I've Paid — Upload Screenshot →
              </button>
            </div>
          )}

          {(step === "upload" || step === "failed") && (
            <div>
              <div style={{ textAlign: "center", marginBottom: "16px" }}>
                <div style={{ fontSize: "13px", color: COLORS.textLight }}>Upload your payment confirmation screenshot</div>
              </div>
              {step === "failed" && result && (
                <div style={{ background: "#fff5f5", border: `1px solid ${COLORS.red}`, borderRadius: "10px", padding: "12px", marginBottom: "14px", display: "flex", gap: "10px" }}>
                  <span style={{ fontSize: "20px" }}>❌</span>
                  <div>
                    <div style={{ fontWeight: "700", color: COLORS.red, fontSize: "13px" }}>Verification Unsuccessful</div>
                    <div style={{ fontSize: "12px", color: COLORS.text, marginTop: "3px" }}>{result.reason}</div>
                  </div>
                </div>
              )}

              {/* Hidden file input — triggers phone storage picker */}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                capture={false}
                style={{ display: "none" }}
                onChange={e => handleFile(e.target.files?.[0])}
              />

              {!preview ? (
                <div
                  onClick={triggerFilePicker}
                  style={{ border: `2px dashed ${COLORS.blue}`, borderRadius: "14px", padding: "44px 20px", textAlign: "center", cursor: "pointer", background: "#f0f5ff", marginBottom: "16px", transition: "background 0.2s" }}
                >
                  <div style={{ fontSize: "44px", marginBottom: "10px" }}>📸</div>
                  <div style={{ fontWeight: "700", color: COLORS.blue, fontSize: "15px" }}>Tap to Select Screenshot</div>
                  <div style={{ fontSize: "12px", color: COLORS.textLight, marginTop: "5px" }}>Opens your phone gallery · JPG or PNG</div>
                </div>
              ) : (
                <div style={{ marginBottom: "16px", position: "relative" }}>
                  <img src={preview} alt="Payment screenshot" style={{ width: "100%", borderRadius: "12px", border: `2px solid ${COLORS.blue}`, maxHeight: "260px", objectFit: "contain" }} />
                  <button onClick={() => { setPreview(null); setFile(null); }} style={{ position: "absolute", top: "8px", right: "8px", background: COLORS.red, border: "none", color: "#fff", borderRadius: "50%", width: "28px", height: "28px", cursor: "pointer", fontSize: "14px" }}>✕</button>
                </div>
              )}
              {error && <div style={{ color: COLORS.red, fontSize: "12px", marginBottom: "10px" }}>{error}</div>}
              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={() => { setStep("instructions"); setPreview(null); setFile(null); setResult(null); }} style={{ flex: 1, padding: "12px", background: COLORS.gray, color: COLORS.text, border: "none", borderRadius: "10px", cursor: "pointer", fontWeight: "600", fontSize: "14px" }}>Back</button>
                <button onClick={verify} disabled={!file} style={{ flex: 2, padding: "12px", background: file ? `linear-gradient(135deg,${COLORS.blue},${COLORS.blueLight})` : COLORS.gray, color: file ? "#fff" : COLORS.grayDark, border: "none", borderRadius: "10px", cursor: file ? "pointer" : "not-allowed", fontWeight: "700", fontSize: "14px" }}>
                  Verify Payment ✓
                </button>
              </div>
            </div>
          )}

          {step === "verifying" && (
            <div style={{ textAlign: "center", padding: "40px 20px" }}>
              <div style={{ fontSize: "50px", marginBottom: "16px", animation: "spin 1s linear infinite", display: "inline-block" }}>🔍</div>
              <div style={{ fontWeight: "700", fontSize: "16px", color: COLORS.blue, marginBottom: "8px" }}>Verifying your payment...</div>
              <div style={{ fontSize: "13px", color: COLORS.textLight }}>Our system is reviewing your transaction screenshot</div>
              <div style={{ display: "flex", justifyContent: "center", gap: "6px", marginTop: "20px" }}>
                {[0, 1, 2].map(i => <div key={i} style={{ width: "10px", height: "10px", borderRadius: "50%", background: COLORS.blue, animation: `pulse 0.8s ease-in-out ${i * 0.2}s infinite` }} />)}
              </div>
            </div>
          )}

          {step === "success" && (
            <div style={{ textAlign: "center", padding: "30px 20px" }}>
              <div style={{ fontSize: "60px", marginBottom: "12px" }}>🎉</div>
              <div style={{ fontWeight: "800", fontSize: "20px", color: COLORS.green, marginBottom: "8px" }}>Payment Confirmed!</div>
              {result && (
                <div style={{ background: COLORS.greenBg, border: "1px solid #86efac", borderRadius: "10px", padding: "12px", marginBottom: "16px", fontSize: "13px", color: "#166534" }}>
                  <div>Network: <strong>{result.network}</strong></div>
                  <div>Amount: <strong>{result.amount}</strong></div>
                  {result.transactionId && <div>Transaction ID: <strong>{result.transactionId}</strong></div>}
                </div>
              )}
              <div style={{ fontSize: "14px", color: COLORS.textLight, marginBottom: "20px", lineHeight: 1.6 }}>
                Your account has been credited with <strong>10 thesis generations</strong>. You may now generate and download complete academic theses.
              </div>
              <button onClick={onVerified} style={{ width: "100%", padding: "14px", background: `linear-gradient(135deg,${COLORS.green},#15803d)`, color: "#fff", border: "none", borderRadius: "12px", fontSize: "16px", fontWeight: "700", cursor: "pointer" }}>
                🔓 Activate My Thesis Package →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── DOWNLOAD HELPERS ────────────────────────────────────────────────────────
async function downloadAsWord(content, title) {
  const html = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>${title}</title><style>body{font-family:'Times New Roman',serif;font-size:12pt;margin:1in;line-height:1.8;color:#000}h1{font-size:18pt;color:#1a3fa4;border-bottom:2pt solid #d32f2f;padding-bottom:6pt;margin-top:24pt}h2{font-size:15pt;color:#122d7a;margin-top:18pt;padding-left:8pt;border-left:3pt solid #d32f2f}h3{font-size:13pt;color:#d32f2f;margin-top:14pt}p{margin:6pt 0;text-align:justify}blockquote{border-left:3pt solid #1a3fa4;margin:10pt 20pt;padding:6pt 12pt;background:#e8f0fe;font-style:italic}table{width:100%;border-collapse:collapse;margin:12pt 0}th{background:#1a3fa4;color:#fff;padding:8pt 10pt;text-align:left}td{padding:7pt 10pt;border:1pt solid #ccc}</style></head><body>
  ${content.split("\n").map(line => {
    if (line.startsWith("# ")) return `<h1>${line.slice(2)}</h1>`;
    if (line.startsWith("## ")) return `<h2>${line.slice(3)}</h2>`;
    if (line.startsWith("### ")) return `<h3>${line.slice(4)}</h3>`;
    if (line.startsWith("> ")) return `<blockquote>${line.slice(2)}</blockquote>`;
    if (line.startsWith("---")) return `<hr/>`;
    if (line.trim() === "") return `<br/>`;
    const f = line.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>");
    return `<p>${f}</p>`;
  }).join("")}
  </body></html>`;
  const blob = new Blob([html], { type: "application/msword" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `${title.replace(/\s+/g, "_")}.doc`; a.click();
  URL.revokeObjectURL(url);
}

async function downloadAsPDF(content, title) {
  const html = `<!DOCTYPE html><html><head><meta charset='utf-8'><title>${title}</title><style>@page{margin:1in}*{box-sizing:border-box}body{font-family:'Times New Roman',serif;font-size:12pt;line-height:1.9;color:#000}h1{font-size:18pt;color:#1a3fa4;border-bottom:2pt solid #d32f2f;padding-bottom:6pt;margin:24pt 0 12pt;page-break-after:avoid}h2{font-size:15pt;color:#122d7a;margin:18pt 0 8pt;padding-left:8pt;border-left:3pt solid #d32f2f;page-break-after:avoid}h3{font-size:13pt;color:#d32f2f;margin:14pt 0 6pt;page-break-after:avoid}p{margin:5pt 0;text-align:justify}blockquote{border-left:3pt solid #1a3fa4;margin:10pt 20pt;padding:6pt 12pt;background:#e8f0fe;font-style:italic}table{width:100%;border-collapse:collapse;margin:12pt 0}th{background:#1a3fa4;color:#fff;padding:8pt 10pt;text-align:left}td{padding:7pt 10pt;border:1pt solid #ccc}ul,ol{padding-left:20pt;margin:6pt 0}li{margin-bottom:3pt}</style></head><body>
  ${content.split("\n").map(line => {
    if (line.startsWith("# ")) return `<h1>${line.slice(2)}</h1>`;
    if (line.startsWith("## ")) return `<h2>${line.slice(3)}</h2>`;
    if (line.startsWith("### ")) return `<h3>${line.slice(4)}</h3>`;
    if (line.startsWith("> ")) return `<blockquote>${line.slice(2)}</blockquote>`;
    if (line.startsWith("---")) return `<hr/>`;
    if (line.trim() === "") return `<br/>`;
    if (/^\d+\.\s/.test(line)) return `<li>${line.replace(/^\d+\.\s/, "")}</li>`;
    if (line.startsWith("- ")) return `<li>${line.slice(2)}</li>`;
    const f = line.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>");
    return `<p>${f}</p>`;
  }).join("")}
  <script>window.onload=function(){window.print();window.onafterprint=function(){window.close();}}<\/script></body></html>`;
  const blob = new Blob([html], { type: "text/html" });
  window.open(URL.createObjectURL(blob), "_blank");
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function ILoveThesis() {
  const [topic, setTopic] = useState("");
  const [thesis, setThesis] = useState("");
  const [thesisTitle, setThesisTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState("home");
  const [wordCount, setWordCount] = useState(0);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);

  // Auth state
  const [user, setUser] = useState(null); // { fullName, phone, thesesUsed, paid }
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(null); // "register" | "signin" | null
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [showPayment, setShowPayment] = useState(false);

  const bottomRef = useRef();
  const textareaRef = useRef();

  useEffect(() => { if (thesis) setWordCount(thesis.trim().split(/\s+/).length); }, [thesis]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [thesis, loading]);

  // Determine access
  const canGenerate = isAdmin || (user && (user.paid || user.thesesUsed < THESIS_QUOTA));
  const thesesLeft = isAdmin ? "∞" : user ? Math.max(0, THESIS_QUOTA - (user.thesesUsed || 0)) : 0;
  const paid = isAdmin || (user && user.paid);

  const handleAuth = (userData) => {
    setUser(userData);
    setShowAuthModal(null);
  };

  const handlePaymentVerified = () => {
    if (user) {
      const accounts = JSON.parse(sessionStorage.getItem("ithesis_accounts") || "{}");
      accounts[user.phone] = { ...accounts[user.phone], paid: true, thesesUsed: 0 };
      sessionStorage.setItem("ithesis_accounts", JSON.stringify(accounts));
      setUser(u => ({ ...u, paid: true, thesesUsed: 0 }));
    }
    setShowPayment(false);
  };

  const handleAdminSuccess = () => { setIsAdmin(true); setUser(null); };

  const signOut = () => { setUser(null); setIsAdmin(false); setPhase("home"); setThesis(""); setTopic(""); setWordCount(0); };

  const generate = async () => {
    const t = topic.trim();
    if (!t || loading) return;
    if (!canGenerate) { setShowPayment(true); return; }

    setThesisTitle(t);
    setThesis("");
    setPhase("generating");
    setLoading(true);

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 12000,
          system: SYSTEM_PROMPT,
          tools: [{ type: "web_search_20250305", name: "web_search" }],
          messages: [{ role: "user", content: `Write a complete, full academic thesis on the following topic: "${t}". Use the web search tool extensively to find at least 40 real, verifiable, peer-reviewed references. Write every single section in full — do not truncate or stop early. The thesis must be at minimum 6,000 words of substantive academic content.` }]
        })
      });
      const data = await response.json();
      const text = data.content?.filter(b => b.type === "text").map(b => b.text).join("") || "An error occurred during thesis generation. Please attempt again.";
      setThesis(text);
      setPhase("done");

      // Update usage count for regular users
      if (user && !isAdmin) {
        const accounts = JSON.parse(sessionStorage.getItem("ithesis_accounts") || "{}");
        const newUsed = (accounts[user.phone]?.thesesUsed || 0) + 1;
        accounts[user.phone] = { ...accounts[user.phone], thesesUsed: newUsed };
        sessionStorage.setItem("ithesis_accounts", JSON.stringify(accounts));
        setUser(u => ({ ...u, thesesUsed: newUsed }));
      }
    } catch {
      setThesis("⚠️ A network error was encountered. Please verify your connection and try again.");
      setPhase("done");
    }
    setLoading(false);
  };

  const resetApp = () => { setPhase("home"); setThesis(""); setTopic(""); setWordCount(0); setShowDownloadMenu(false); };

  return (
    <div style={{ minHeight: "100vh", background: COLORS.white, display: "flex", flexDirection: "column", fontFamily: "'Georgia', serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=Source+Serif+4:ital,wght@0,400;0,600;1,400&display=swap');
        @keyframes pulse { 0%,100%{opacity:.3;transform:scale(0.7)} 50%{opacity:1;transform:scale(1.2)} }
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        @keyframes slideUp { from{opacity:0;transform:translateY(30px)} to{opacity:1;transform:translateY(0)} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes shimmer { 0%{opacity:.6} 50%{opacity:1} 100%{opacity:.6} }
        * { box-sizing:border-box; margin:0; padding:0; }
        ::-webkit-scrollbar { width:5px; }
        ::-webkit-scrollbar-thumb { background:#c0cce8; border-radius:3px; }
        textarea:focus,button:focus,input:focus { outline:none; }
        .btn-blue { transition:all 0.2s; }
        .btn-blue:hover { opacity:0.88; transform:translateY(-1px); }
        .btn-red { transition:all 0.2s; }
        .btn-red:hover { opacity:0.88; transform:translateY(-1px); }
        .btn-green { transition:all 0.2s; }
        .btn-green:hover { opacity:0.88; transform:translateY(-1px); }
        .dl-btn:hover { background:#e8f0fe !important; }
        .nav-btn:hover { background:rgba(255,255,255,0.12) !important; }
      `}</style>

      {/* MODALS */}
      {showAdminModal && <AdminModal onClose={() => setShowAdminModal(false)} onSuccess={handleAdminSuccess} />}
      {showAuthModal && <AuthModal mode={showAuthModal} onClose={() => setShowAuthModal(null)} onAuth={handleAuth} />}
      {showPayment && <PaymentModal onClose={() => setShowPayment(false)} onVerified={handlePaymentVerified} />}

      {/* ── HEADER ── */}
      <header style={{ background: COLORS.white, borderBottom: `3px solid ${COLORS.blue}`, padding: "0 16px", position: "sticky", top: 0, zIndex: 100, boxShadow: "0 2px 16px rgba(26,63,164,0.1)" }}>
        <div style={{ maxWidth: "960px", margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: "62px", gap: "10px" }}>
          {/* Logo */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
            <div style={{ width: "38px", height: "38px", borderRadius: "9px", background: `linear-gradient(135deg, ${COLORS.blue}, ${COLORS.blueDark})`, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 3px 10px rgba(26,63,164,0.3)" }}>
              <span style={{ fontSize: "17px" }}>📝</span>
            </div>
            <div>
              <div style={{ fontFamily: "'Playfair Display',Georgia,serif", fontSize: "20px", fontWeight: "800", color: COLORS.blue, lineHeight: 1 }}>
                I<span style={{ color: COLORS.red }}>♡</span>THESIS
              </div>
              <div style={{ fontSize: "9px", color: COLORS.grayDark, letterSpacing: "1px", textTransform: "uppercase" }}>Academic AI Engine</div>
            </div>
          </div>

          {/* Nav Actions */}
          <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap", justifyContent: "flex-end" }}>
            {/* Word count badge */}
            {wordCount > 0 && (
              <div style={{ padding: "4px 10px", borderRadius: "20px", background: "#e8f0fe", border: `1px solid ${COLORS.blue}`, fontSize: "11px", color: COLORS.blue, fontWeight: "600" }}>
                {wordCount.toLocaleString()} words
              </div>
            )}

            {/* Admin badge */}
            {isAdmin && (
              <div style={{ padding: "4px 10px", borderRadius: "20px", background: "#1a1f36", fontSize: "11px", color: "#fff", fontWeight: "700" }}>
                🛡️ Admin
              </div>
            )}

            {/* Quota badge for paid users */}
            {user && user.paid && !isAdmin && (
              <div style={{ padding: "4px 10px", borderRadius: "20px", background: COLORS.greenBg, border: "1px solid #86efac", fontSize: "11px", color: COLORS.green, fontWeight: "600" }}>
                {thesesLeft} theses left
              </div>
            )}

            {/* New Thesis */}
            {phase !== "home" && (
              <button className="btn-red" onClick={resetApp} style={{ padding: "6px 12px", borderRadius: "8px", border: `1px solid ${COLORS.red}`, background: "#fff5f5", color: COLORS.red, cursor: "pointer", fontSize: "12px", fontWeight: "600" }}>
                New Thesis
              </button>
            )}

            {/* Auth buttons — shown when not logged in and not admin */}
            {!user && !isAdmin && (
              <>
                <button className="nav-btn" onClick={() => setShowAuthModal("register")} style={{ padding: "7px 14px", borderRadius: "8px", background: `linear-gradient(135deg, ${COLORS.blue}, ${COLORS.blueLight})`, color: "#fff", border: "none", cursor: "pointer", fontSize: "12px", fontWeight: "700", boxShadow: "0 2px 8px rgba(26,63,164,0.25)" }}>
                  Create Account
                </button>
                <button className="nav-btn" onClick={() => setShowAuthModal("signin")} style={{ padding: "7px 12px", borderRadius: "8px", background: "transparent", color: COLORS.blue, border: `1.5px solid ${COLORS.blue}`, cursor: "pointer", fontSize: "12px", fontWeight: "600" }}>
                  Sign In
                </button>
              </>
            )}

            {/* User info + sign out */}
            {user && (
              <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                <div style={{ fontSize: "12px", color: COLORS.textLight, fontWeight: "500", maxWidth: "100px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {user.fullName.split(" ")[0]}
                </div>
                <button onClick={signOut} style={{ padding: "5px 10px", borderRadius: "7px", background: COLORS.gray, color: COLORS.text, border: "none", cursor: "pointer", fontSize: "11px", fontWeight: "600" }}>Sign Out</button>
              </div>
            )}

            {/* Admin sign out */}
            {isAdmin && (
              <button onClick={signOut} style={{ padding: "5px 10px", borderRadius: "7px", background: COLORS.gray, color: COLORS.text, border: "none", cursor: "pointer", fontSize: "11px", fontWeight: "600" }}>Exit Admin</button>
            )}

            {/* Admin button (always visible) */}
            {!isAdmin && (
              <button onClick={() => setShowAdminModal(true)} style={{ padding: "6px 11px", borderRadius: "7px", background: "#1a1f36", color: "#fff", border: "none", cursor: "pointer", fontSize: "11px", fontWeight: "700" }} title="Administrator Access">
                🛡️
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ── MAIN ── */}
      <main style={{ flex: 1, maxWidth: "960px", width: "100%", margin: "0 auto", padding: "24px 16px" }}>

        {/* HOME */}
        {phase === "home" && (
          <div style={{ animation: "fadeIn 0.4s ease" }}>
            {/* Hero */}
            <div style={{ textAlign: "center", padding: "50px 20px 40px", background: "linear-gradient(180deg, #f0f5ff 0%, #fff 100%)", borderRadius: "20px", marginBottom: "24px", border: `1px solid #dce8ff` }}>
              <div style={{ fontSize: "52px", marginBottom: "12px" }}>🎓</div>
              <h1 style={{ fontFamily: "'Playfair Display',Georgia,serif", fontSize: "clamp(26px,5vw,40px)", fontWeight: "800", color: COLORS.blue, marginBottom: "12px", lineHeight: 1.2 }}>
                I<span style={{ color: COLORS.red }}>♡</span>THESIS
              </h1>
              <p style={{ fontSize: "16px", color: COLORS.textLight, maxWidth: "520px", margin: "0 auto 20px", lineHeight: 1.7 }}>
                Submit your topic and receive a complete, academically rigorous thesis — with verified references, structured chapters, and APA 7th edition citations.
              </p>
              <div style={{ display: "flex", justifyContent: "center", gap: "18px", flexWrap: "wrap", fontSize: "13px" }}>
                {[["🔍", "Web-verified sources"], ["📚", "40+ APA 7th refs"], ["📊", "Tables & diagrams"], ["📄", "Word & PDF export"], ["🎁", "10 theses for GHS 100"]].map(([e, l]) => (
                  <div key={l} style={{ display: "flex", alignItems: "center", gap: "5px", color: COLORS.textLight }}>
                    <span>{e}</span><span>{l}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Guest notice */}
            {!user && !isAdmin && (
              <div style={{ background: "linear-gradient(135deg, #fff8e6, #fffbf0)", border: "1px solid #f59e0b", borderRadius: "12px", padding: "14px 18px", marginBottom: "18px", display: "flex", gap: "12px", alignItems: "center" }}>
                <span style={{ fontSize: "22px" }}>👋</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: "700", color: "#92400e", fontSize: "14px" }}>Create a free account to get started</div>
                  <div style={{ fontSize: "12px", color: "#a16207", marginTop: "2px" }}>Sign up to generate theses. One payment of GHS 100 unlocks 10 complete thesis generations.</div>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button onClick={() => setShowAuthModal("register")} style={{ padding: "8px 14px", background: COLORS.blue, color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "700", fontSize: "13px" }}>
                    Create Account
                  </button>
                  <button onClick={() => setShowAuthModal("signin")} style={{ padding: "8px 14px", background: "transparent", color: COLORS.blue, border: `1.5px solid ${COLORS.blue}`, borderRadius: "8px", cursor: "pointer", fontWeight: "600", fontSize: "13px" }}>
                    Sign In
                  </button>
                </div>
              </div>
            )}

            {/* Paid user — quota info */}
            {user && user.paid && (
              <div style={{ background: COLORS.greenBg, border: "1px solid #86efac", borderRadius: "12px", padding: "12px 18px", marginBottom: "18px", display: "flex", gap: "10px", alignItems: "center" }}>
                <span style={{ fontSize: "20px" }}>✅</span>
                <div style={{ fontSize: "13px", color: "#166534" }}>
                  <strong>Active Package</strong> — You have <strong>{thesesLeft}</strong> of {THESIS_QUOTA} thesis generations remaining.
                </div>
              </div>
            )}

            {/* Unpaid signed-in user */}
            {user && !user.paid && (
              <div style={{ background: "linear-gradient(135deg, #fff5f5, #fff0f0)", border: `1.5px solid ${COLORS.red}`, borderRadius: "12px", padding: "14px 18px", marginBottom: "18px", display: "flex", gap: "12px", alignItems: "center" }}>
                <span style={{ fontSize: "22px" }}>🔒</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: "700", color: COLORS.redDark, fontSize: "14px" }}>Welcome, {user.fullName.split(" ")[0]}!</div>
                  <div style={{ fontSize: "12px", color: COLORS.red, marginTop: "2px" }}>Activate your account with a one-time payment of GHS 100 to unlock 10 full thesis generations.</div>
                </div>
                <button onClick={() => setShowPayment(true)} style={{ padding: "9px 16px", background: `linear-gradient(135deg, ${COLORS.red}, ${COLORS.redDark})`, color: "#fff", border: "none", borderRadius: "9px", cursor: "pointer", fontWeight: "700", fontSize: "13px", whiteSpace: "nowrap" }}>
                  Pay GHS 100
                </button>
              </div>
            )}

            {/* Input box */}
            <div style={{ background: COLORS.white, borderRadius: "16px", border: `2px solid ${COLORS.blue}`, padding: "20px", boxShadow: "0 8px 30px rgba(26,63,164,0.1)" }}>
              <label style={{ display: "block", fontWeight: "700", color: COLORS.blue, fontSize: "13px", marginBottom: "10px", letterSpacing: "0.5px", textTransform: "uppercase" }}>
                Enter Your Thesis Topic
              </label>
              <textarea
                ref={textareaRef}
                value={topic}
                onChange={e => { setTopic(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 140) + "px"; }}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); generate(); } }}
                placeholder='e.g. "The impact of climate change on agricultural productivity in Sub-Saharan Africa"'
                rows={3}
                style={{ width: "100%", border: "none", resize: "none", fontSize: "16px", lineHeight: "1.6", color: COLORS.text, fontFamily: "'Source Serif 4',Georgia,serif", background: "transparent", marginBottom: "14px", minHeight: "70px" }}
              />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                <div style={{ fontSize: "12px", color: COLORS.grayDark }}>Press Enter or click the button · Generates 6,000+ words with 40+ references</div>
                <button className="btn-blue" onClick={generate} disabled={!topic.trim()}
                  style={{ padding: "12px 26px", background: topic.trim() ? `linear-gradient(135deg,${COLORS.blue},${COLORS.blueLight})` : COLORS.gray, color: topic.trim() ? "#fff" : COLORS.grayDark, border: "none", borderRadius: "10px", cursor: topic.trim() ? "pointer" : "not-allowed", fontWeight: "700", fontSize: "15px", boxShadow: topic.trim() ? "0 4px 16px rgba(26,63,164,0.3)" : "none" }}>
                  Write My Thesis ✍️
                </button>
              </div>
            </div>

            {/* Sample topics */}
            <div style={{ marginTop: "20px" }}>
              <div style={{ fontSize: "12px", color: COLORS.grayDark, marginBottom: "8px", textAlign: "center" }}>Sample Topics</div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }}>
                {["AI in modern healthcare", "Social media & mental health", "Climate change policy in Africa", "Blockchain in financial systems", "Gender inequality in STEM fields"].map(s => (
                  <button key={s} onClick={() => setTopic(s)} style={{ padding: "7px 14px", borderRadius: "20px", border: `1px solid ${COLORS.blue}`, background: "#f0f5ff", color: COLORS.blue, cursor: "pointer", fontSize: "12px", fontWeight: "500" }}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* GENERATING */}
        {phase === "generating" && (
          <div style={{ textAlign: "center", padding: "80px 20px", animation: "fadeIn 0.3s ease" }}>
            <div style={{ fontSize: "60px", marginBottom: "16px", animation: "shimmer 1.5s ease-in-out infinite" }}>✍️</div>
            <h2 style={{ fontFamily: "'Playfair Display',Georgia,serif", fontSize: "24px", color: COLORS.blue, marginBottom: "10px" }}>Composing Your Thesis...</h2>
            <p style={{ color: COLORS.textLight, fontSize: "14px", maxWidth: "400px", margin: "0 auto 24px", lineHeight: 1.7 }}>
              Searching the web for verified academic sources and composing your complete thesis. This process typically takes 60–120 seconds.
            </p>
            <Typing />
            <div style={{ fontSize: "13px", color: COLORS.grayDark, marginTop: "16px" }}>Topic: <em>"{thesisTitle}"</em></div>
          </div>
        )}

        {/* DONE */}
        {phase === "done" && thesis && (
          <div style={{ animation: "fadeIn 0.4s ease" }}>
            {/* Thesis header bar */}
            <div style={{ background: `linear-gradient(135deg,${COLORS.blue},${COLORS.blueDark})`, borderRadius: "14px 14px 0 0", padding: "16px 20px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
              <div>
                <div style={{ fontFamily: "'Playfair Display',serif", fontSize: "15px", fontWeight: "700", color: "#fff" }}>📄 {thesisTitle}</div>
                <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.7)", marginTop: "2px" }}>{wordCount.toLocaleString()} words · APA 7th Edition · 40+ References</div>
              </div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                {!paid ? (
                  <button className="btn-red" onClick={() => setShowPayment(true)} style={{ padding: "9px 18px", background: COLORS.red, color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "700", fontSize: "13px", boxShadow: "0 3px 10px rgba(211,47,47,0.4)" }}>
                    🔒 Pay GHS 100 to Download
                  </button>
                ) : (
                  <div style={{ position: "relative" }}>
                    <button className="btn-green" onClick={() => setShowDownloadMenu(!showDownloadMenu)} style={{ padding: "9px 18px", background: COLORS.green, color: "#fff", border: "none", borderRadius: "8px", cursor: "pointer", fontWeight: "700", fontSize: "13px", boxShadow: "0 3px 10px rgba(22,163,74,0.4)" }}>
                      ⬇️ Download
                    </button>
                    {showDownloadMenu && (
                      <div style={{ position: "absolute", top: "calc(100% + 8px)", right: 0, background: "#fff", borderRadius: "12px", boxShadow: "0 8px 30px rgba(0,0,0,0.15)", overflow: "hidden", border: `1px solid ${COLORS.gray}`, minWidth: "190px", zIndex: 50 }}>
                        <button className="dl-btn" onClick={() => { downloadAsWord(thesis, thesisTitle); setShowDownloadMenu(false); }} style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "13px 16px", background: "#fff", border: "none", cursor: "pointer", fontSize: "14px", fontWeight: "600", color: COLORS.blue }}>
                          <span style={{ fontSize: "20px" }}>📝</span> Word Document (.doc)
                        </button>
                        <div style={{ height: "1px", background: COLORS.gray }} />
                        <button className="dl-btn" onClick={() => { downloadAsPDF(thesis, thesisTitle); setShowDownloadMenu(false); }} style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%", padding: "13px 16px", background: "#fff", border: "none", cursor: "pointer", fontSize: "14px", fontWeight: "600", color: COLORS.red }}>
                          <span style={{ fontSize: "20px" }}>📄</span> PDF Document
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Thesis content — always fully visible */}
            <div style={{ background: COLORS.white, border: `1px solid ${COLORS.gray}`, borderTop: "none", borderRadius: "0 0 14px 14px", padding: "28px 28px 36px", boxShadow: "0 4px 20px rgba(0,0,0,0.06)" }}>
              <MarkdownRenderer content={thesis} locked={!paid} />
            </div>

            {/* Payment CTA */}
            {!paid && (
              <div style={{ marginTop: "20px", background: "linear-gradient(135deg, #fff5f5, #fff0f0)", border: `2px solid ${COLORS.red}`, borderRadius: "14px", padding: "24px", textAlign: "center" }}>
                <div style={{ fontSize: "28px", marginBottom: "8px" }}>🔒</div>
                <div style={{ fontFamily: "'Playfair Display',serif", fontSize: "20px", fontWeight: "700", color: COLORS.red, marginBottom: "6px" }}>Download Your Complete Thesis</div>
                <div style={{ fontSize: "14px", color: COLORS.textLight, marginBottom: "18px", lineHeight: 1.6 }}>
                  Pay <strong>GHS 100</strong> once via MoMo, Telecel Cash, or AirtelTigo to unlock downloads and 10 thesis generations for your account.
                </div>
                {!user && (
                  <div style={{ marginBottom: "12px", fontSize: "13px", color: COLORS.textLight }}>
                    <button onClick={() => setShowAuthModal("register")} style={{ color: COLORS.blue, fontWeight: "700", background: "none", border: "none", cursor: "pointer", fontSize: "13px" }}>Create an account</button> or <button onClick={() => setShowAuthModal("signin")} style={{ color: COLORS.blue, fontWeight: "700", background: "none", border: "none", cursor: "pointer", fontSize: "13px" }}>sign in</button> first to track your package.
                  </div>
                )}
                <button className="btn-red" onClick={() => setShowPayment(true)} style={{ padding: "14px 36px", background: `linear-gradient(135deg,${COLORS.red},${COLORS.redDark})`, color: "#fff", border: "none", borderRadius: "12px", cursor: "pointer", fontWeight: "700", fontSize: "16px", boxShadow: "0 4px 16px rgba(211,47,47,0.3)" }}>
                  Pay GHS 100 Now →
                </button>
                <div style={{ fontSize: "12px", color: COLORS.grayDark, marginTop: "10px" }}>Send to: <strong>{MOMO_NUMBER}</strong> · Upload screenshot to verify instantly</div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </main>

      {/* ── FOOTER ── */}
      <footer style={{ borderTop: `3px solid ${COLORS.blue}`, padding: "14px 20px", textAlign: "center", background: COLORS.offWhite }}>
        <div style={{ fontSize: "12px", color: COLORS.grayDark }}>
          I<span style={{ color: COLORS.red }}>♡</span>THESIS · Academic AI Engine · GHS 100 for 10 thesis generations · MoMo/Telecel/AT → <strong>{MOMO_NUMBER}</strong>
        </div>
      </footer>
    </div>
  );
}
