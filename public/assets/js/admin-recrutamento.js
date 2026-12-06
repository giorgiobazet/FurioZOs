// Painel da Diretoria: inscritos do recrutamento. Leitura e avaliacao so de admin (regras do Firestore).
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { startAppCheck } from "./appcheck.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, collection, doc, getDoc, updateDoc, deleteDoc, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { APP_ID, firebaseConfig, esc, toDate, shortDateTime, RECRUIT_AREAS, RECRUIT_STATUS } from "./fz-config.js";

const app = initializeApp(firebaseConfig);
startAppCheck(app);
const auth = getAuth(app);
const db = getFirestore(app);
auth.languageCode = "pt-BR";

const STATUS_CLASS = { novo: "bg-neon text-ink border-neon", avaliando: "border-amber-400/60 text-amber-300", aprovado: "border-emerald-400/60 text-emerald-300", recusado: "border-ash text-smoke line-through" };
const state = { recruits: [], selected: null, unsub: null, area: "", status: "", q: "" };
const byId = function (id) { return document.getElementById(id); };
const col = collection(db, "artifacts", APP_ID, "public", "data", "recruits");

function toast(msg, type) {
    const el = document.createElement("div");
    el.className = "toast" + (type === "error" ? " !bg-red-600" : "");
    el.textContent = msg;
    byId("toast-container").appendChild(el);
    setTimeout(function () { el.remove(); }, 4000);
}
function show(id) {
    ["adm-loading", "adm-login", "adm-denied", "adm-app"].forEach(function (x) { byId(x).classList.toggle("hidden", x !== id); });
}
const areaLabel = function (k) { return RECRUIT_AREAS[k] ? RECRUIT_AREAS[k].label : k; };
const norm = function (s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); };
const sel = function () { return state.recruits.find(function (r) { return r.id === state.selected; }) || null; };

// ---------------- acesso ----------------
onAuthStateChanged(auth, async function (user) {
    if (state.unsub) { state.unsub(); state.unsub = null; }
    const u = user && !user.isAnonymous ? user : null;
    byId("adm-user").textContent = u ? (u.email || "") : "";
    if (!u) { show("adm-login"); return; }
    show("adm-loading");
    try {
        const snap = await getDoc(doc(db, "artifacts", APP_ID, "admins", u.uid));
        if (!snap.exists()) { show("adm-denied"); return; }
    } catch (e) { show("adm-denied"); return; }
    show("adm-app");
    state.unsub = onSnapshot(col, function (snap) {
        state.recruits = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); })
            .sort(function (a, b) { return (toDate(b.createdAt) || 0) - (toDate(a.createdAt) || 0); });
        render();
    }, function () { toast("Não foi possível carregar as inscrições.", "error"); });
});
byId("adm-login-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    const err = byId("adm-login-error");
    err.classList.add("hidden");
    try { await signInWithEmailAndPassword(auth, byId("adm-email").value.trim(), byId("adm-pass").value); }
    catch (x) { err.textContent = "E-mail ou senha incorretos."; err.classList.remove("hidden"); }
});
byId("adm-logout-denied").addEventListener("click", function () { signOut(auth); });

// ---------------- filtros ----------------
byId("rc-f-area").innerHTML = '<option value="">Todas as áreas</option>' + Object.keys(RECRUIT_AREAS).map(function (k) { return '<option value="' + k + '">' + esc(areaLabel(k)) + '</option>'; }).join("");
byId("rc-f-status").innerHTML = '<option value="">Todos os status</option>' + Object.keys(RECRUIT_STATUS).map(function (k) { return '<option value="' + k + '">' + RECRUIT_STATUS[k] + '</option>'; }).join("");
byId("rc-f-area").addEventListener("change", function (e) { state.area = e.target.value; render(); });
byId("rc-f-status").addEventListener("change", function (e) { state.status = e.target.value; render(); });
byId("rc-search").addEventListener("input", function (e) { state.q = norm(e.target.value); render(); });

function filtered() {
    return state.recruits.filter(function (r) {
        if (state.area && (r.areas || []).indexOf(state.area) === -1) return false;
        if (state.status && r.status !== state.status) return false;
        if (state.q && norm(r.name + " " + r.matricula + " " + r.curso).indexOf(state.q) === -1) return false;
        return true;
    });
}

// ---------------- telas ----------------
function render() {
    const total = state.recruits.length;
    byId("rc-counters").innerHTML = '<span class="label border border-ash px-3 py-2">Total <b class="text-neon">' + total + '</b></span>' +
        Object.keys(RECRUIT_STATUS).map(function (k) {
            const n = state.recruits.filter(function (r) { return r.status === k; }).length;
            return '<span class="label border border-ash px-3 py-2">' + RECRUIT_STATUS[k] + ' <b class="text-neon">' + n + '</b></span>';
        }).join("");

    const list = filtered();
    byId("rc-list").innerHTML = list.length ? list.map(function (r) {
        const on = r.id === state.selected;
        return '<button type="button" data-id="' + esc(r.id) + '" class="w-full text-left fz-panel p-3 ' + (on ? "!border-neon" : "") + '">' +
            '<div class="flex items-start justify-between gap-2"><span class="font-semibold truncate">' + esc(r.name) + '</span>' +
            '<span class="label border px-2 py-0.5 shrink-0 ' + (STATUS_CLASS[r.status] || "border-ash") + '">' + esc(RECRUIT_STATUS[r.status] || r.status) + '</span></div>' +
            '<div class="text-xs text-smoke mt-1 truncate">' + esc(r.curso) + ' • ' + esc(r.matricula) + '</div>' +
            '<div class="text-xs text-smoke mt-1 truncate">' + (r.areas || []).map(areaLabel).map(esc).join(", ") + '</div></button>';
    }).join("") : '<p class="label text-smoke py-8 text-center">Nenhuma inscrição encontrada.</p>';

    renderDetail();
}

function detailLines(r) {
    const d = r.details || {};
    return (r.areas || []).map(function (k) {
        const x = d[k] || {};
        const rows = [];
        if (x.position) rows.push(["Posição", x.position]);
        if (x.level) rows.push(["Nível/experiência", x.level]);
        const skills = x.skills || x.tools;
        if (skills && skills.length) rows.push(["Habilidades", skills.join(", ")]);
        if (x.link) rows.push(["Portfólio", x.link]);
        if (x.note) rows.push(["Relato", x.note]);
        return '<div class="border-t border-ash pt-3"><div class="label text-neon mb-1">' + esc(areaLabel(k)) + '</div>' +
            (rows.length ? rows.map(function (p) {
                const v = p[0] === "Portfólio" && /^https?:\/\//i.test(p[1])
                    ? '<a class="text-neon underline break-all" target="_blank" rel="noopener noreferrer" href="' + esc(p[1]) + '">' + esc(p[1]) + '</a>' : esc(p[1]);
                return '<p class="text-sm"><span class="text-smoke">' + p[0] + ':</span> ' + v + '</p>';
            }).join("") : '<p class="text-sm text-smoke">Sem detalhes preenchidos.</p>') + '</div>';
    }).join("");
}

function renderDetail() {
    const box = byId("rc-detail");
    const r = sel();
    if (!r) { box.innerHTML = '<div class="fz-panel p-10 text-center label text-smoke">Escolha uma inscrição na lista para ver o perfil.</div>'; return; }
    const zap = String(r.whatsapp || "").replace(/\D/g, "");
    const wa = zap ? "https://wa.me/" + (zap.length <= 11 ? "55" + zap : zap) : "";
    box.innerHTML = '<div class="fz-panel p-6 space-y-4">' +
        '<div class="flex flex-wrap items-start justify-between gap-3"><div><span class="label text-neon">Perfil</span>' +
        '<h2 class="font-sport font-black uppercase text-4xl leading-none mt-1">' + esc(r.name) + '</h2>' +
        '<p class="text-sm text-smoke mt-1">Enviado em ' + esc(shortDateTime(toDate(r.createdAt))) + '</p></div>' +
        (wa ? '<a href="' + wa + '" target="_blank" rel="noopener noreferrer" class="label border border-neon text-neon hover:bg-neon hover:text-ink px-3 py-2 transition-colors"><i class="fa-brands fa-whatsapp mr-1"></i> Chamar</a>' : "") + '</div>' +
        '<div class="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm">' +
        [["Matrícula", r.matricula], ["Curso", r.curso], ["Período", r.periodo], ["WhatsApp", r.whatsapp], ["E-mail", r.email]]
            .map(function (p) { return '<p><span class="text-smoke">' + p[0] + ':</span> ' + esc(p[1] || "—") + '</p>'; }).join("") + '</div>' +
        detailLines(r) +
        '<div class="border-t border-ash pt-3 text-sm space-y-2"><p><span class="text-smoke">Disponibilidade:</span> ' + esc(r.availability || "—") + '</p>' +
        '<p><span class="text-smoke">Por que quer entrar:</span> ' + esc(r.motivation || "—") + '</p></div>' +
        '<div class="border-t border-ash pt-3 space-y-3"><span class="label text-neon">Avaliação</span>' +
        '<div class="flex flex-wrap gap-2">' + Object.keys(RECRUIT_STATUS).map(function (k) {
            return '<button type="button" data-status="' + k + '" class="seg-tab !flex-none px-4 ' + (r.status === k ? "is-active" : "") + '">' + RECRUIT_STATUS[k] + '</button>';
        }).join("") + '</div>' +
        '<textarea id="rc-notes" class="fz-input" rows="3" maxlength="3000" placeholder="Anotações internas (só a diretoria vê)">' + esc(r.notes || "") + '</textarea>' +
        '<div class="flex flex-wrap gap-2 justify-between"><button type="button" id="rc-save-notes" class="btn-razor btn-razor--solid"><span>Salvar anotações</span><span class="arrow">→</span></button>' +
        '<button type="button" id="rc-delete" class="label border border-red-400/50 text-red-300 hover:bg-red-400/10 px-3 py-2 transition-colors"><i class="fa-solid fa-trash mr-1"></i> Apagar inscrição</button></div></div></div>';
}

byId("rc-list").addEventListener("click", function (e) {
    const b = e.target.closest("[data-id]");
    if (!b) return;
    state.selected = b.dataset.id;
    render();
});

async function patch(r, fields, okMsg) {
    try {
        await updateDoc(doc(col, r.id), Object.assign({ updatedAt: serverTimestamp() }, fields));
        toast(okMsg);
    } catch (err) { console.error(err); toast("Não foi possível salvar.", "error"); }
}

byId("rc-detail").addEventListener("click", async function (e) {
    const r = sel();
    if (!r) return;
    const st = e.target.closest("[data-status]");
    if (st) return patch(r, { status: st.dataset.status }, "Status atualizado.");
    if (e.target.closest("#rc-save-notes")) return patch(r, { notes: byId("rc-notes").value.trim() }, "Anotações salvas.");
    if (e.target.closest("#rc-delete")) {
        if (!confirm("Apagar a inscrição de " + r.name + "? Isso não pode ser desfeito.")) return;
        try { await deleteDoc(doc(col, r.id)); state.selected = null; toast("Inscrição apagada."); }
        catch (err) { console.error(err); toast("Não foi possível apagar.", "error"); }
    }
});

// ---------------- exportar ----------------
byId("rc-export").addEventListener("click", function () {
    const cell = function (v) {
        let s = String(v === undefined || v === null ? "" : v);
        if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // evita formula em planilha
        return '"' + s.replace(/"/g, '""') + '"';
    };
    const rows = [["Nome", "Matrícula", "Curso", "Período", "WhatsApp", "E-mail", "Áreas", "Status", "Disponibilidade", "Motivação", "Anotações", "Enviado em"]];
    filtered().forEach(function (r) {
        rows.push([r.name, r.matricula, r.curso, r.periodo, r.whatsapp, r.email, (r.areas || []).map(areaLabel).join("; "),
            RECRUIT_STATUS[r.status] || r.status, r.availability, r.motivation, r.notes, shortDateTime(toDate(r.createdAt))]);
    });
    const csv = "﻿" + rows.map(function (row) { return row.map(cell).join(";"); }).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "recrutamento-furiozos.csv";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
});
