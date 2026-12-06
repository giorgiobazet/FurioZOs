// Formulario publico de recrutamento. Grava em recruits/{matricula}; as regras do
// Firestore deixam so a diretoria ler e impedem sobrescrever uma inscricao.
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { startAppCheck } from "./appcheck.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import {
    getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
    updateProfile, sendPasswordResetEmail, sendEmailVerification, signOut
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { APP_ID, SITE_URL, firebaseConfig, esc, RECRUIT_AREAS } from "./fz-config.js";

const fbApp = initializeApp(firebaseConfig);
startAppCheck(fbApp);
const db = getFirestore(fbApp);
const auth = getAuth(fbApp);
auth.languageCode = "pt-BR";
let currentUser = null;
const byId = function (id) { return document.getElementById(id); };

const POSITIONS = {
    futsal: ["Goleiro(a)", "Fixo", "Ala", "Pivô", "Ainda não sei"],
    volei: ["Levantador(a)", "Ponteiro(a)", "Central", "Oposto(a)", "Líbero", "Ainda não sei"]
};
const LEVELS = ["Nunca joguei em time", "Jogo por diversão", "Já joguei em time/escola", "Já joguei em campeonato federado"];
const SKILL_LEVELS = ["Iniciante", "Intermediário", "Avançado"];
const SKILLS = {
    bateria: ["Surdo", "Caixa", "Repique", "Tamborim", "Chocalho", "Agogô", "Cuíca", "Já toco outro instrumento", "Quero aprender do zero"],
    cheer: ["Dança", "Ginástica ou acrobacia", "Flexibilidade", "Força para base de pirâmide", "Já fui flyer (sobe nas pirâmides)", "Criação de coreografia", "Animação de torcida", "Quero aprender do zero"],
    marketing: ["Canva", "Photoshop", "Illustrator", "Figma", "Lightroom", "Premiere", "CapCut", "After Effects", "Edição de vídeo no celular", "Fotografia", "Gestão de redes sociais", "Redação de legendas e textos"],
    eventos: ["Planejamento", "Orçamento e controle de gastos", "Logística e montagem", "Produção de festas", "Contato com fornecedores", "Busca de patrocínio", "Divulgação do evento", "Recepção e atendimento", "Liderança de equipe"],
    secretaria: ["Redação de atas", "Anotações rápidas em reunião", "Organização de documentos", "Google Docs, Drive e Planilhas", "Controle de prazos e pendências", "Ofícios e e-mails formais", "Organização de agenda", "Comunicação com a diretoria"]
};
const EXP_LABEL = {
    bateria: "Conte sua experiência com música ou bateria (mesmo que pequena)",
    cheer: "Conte sua experiência com dança, cheer ou ginástica (mesmo que pequena)",
    marketing: "Conte sua experiência com criação (mesmo que pequena)",
    eventos: "Conte sua experiência com eventos (mesmo que pequena)",
    secretaria: "Conte sua experiência com atas e organização (mesmo que pequena)"
};

const chip = function (name, value, text) {
    return '<label class="cursor-pointer"><input type="checkbox" class="peer sr-only" name="' + name + '" value="' + esc(value) + '">' +
        '<span class="block border border-ash px-3 py-2 text-sm peer-checked:bg-neon peer-checked:text-ink peer-checked:border-neon peer-focus-visible:ring-2 ring-neon transition-colors">' + esc(text) + '</span></label>';
};
const select = function (id, label, options) {
    return '<div><label for="' + id + '" class="fz-label">' + label + '</label><select id="' + id + '" class="fz-input"><option value="">Selecione</option>' +
        options.map(function (o) { return '<option>' + esc(o) + '</option>'; }).join("") + '</select></div>';
};
const text = function (id, label, ph, rows) {
    return '<div><label for="' + id + '" class="fz-label">' + label + '</label><textarea id="' + id + '" class="fz-input" rows="' + (rows || 2) + '" maxlength="500" placeholder="' + esc(ph || "") + '"></textarea></div>';
};

function detailBlock(key) {
    const a = RECRUIT_AREAS[key];
    let body = "";
    if (a.sport) {
        body = '<div class="grid sm:grid-cols-2 gap-4">' + select("d-" + key + "-pos", "Posição", POSITIONS[a.sport]) + select("d-" + key + "-lvl", "Experiência", LEVELS) + '</div>';
    } else {
        body = '<div><span class="fz-label">O que você sabe fazer? (marque as habilidades)</span><div class="flex flex-wrap gap-2">' +
            SKILLS[key].map(function (t) { return chip("skills-" + key, t, t); }).join("") + '</div></div>';
        if (key === "marketing") {
            body += '<div class="grid sm:grid-cols-2 gap-4">' + select("d-marketing-lvl", "Seu nível", SKILL_LEVELS) +
                '<div><label for="d-marketing-link" class="fz-label">Portfólio ou perfil (link)</label><input id="d-marketing-link" class="fz-input" maxlength="200" placeholder="Instagram, Behance, Drive..."></div></div>';
        }
        body += text("d-" + key + "-note", EXP_LABEL[key], "Escreva do seu jeito: o que já fez, onde, como foi. Se ainda não tem experiência, conte o que quer aprender.", 3);
    }
    return '<section class="fz-panel p-6 space-y-4" data-detail="' + key + '"><h2 class="label text-neon"><i class="fa-solid ' + a.icon + ' mr-2"></i>' + esc(a.label) + '</h2>' + body + '</section>';
}

const areaGroup = function (a) { return a.sport ? "sport" : a.crowd ? "crowd" : "admin"; };
const areaChips = function (group) {
    return Object.keys(RECRUIT_AREAS).filter(function (k) { return areaGroup(RECRUIT_AREAS[k]) === group; })
        .map(function (k) { return chip("areas", k, RECRUIT_AREAS[k].label); }).join("");
};
byId("rc-areas-sport").innerHTML = areaChips("sport");
byId("rc-areas-crowd").innerHTML = areaChips("crowd");
byId("rc-areas-admin").innerHTML = areaChips("admin");

const selectedAreas = function () {
    return Array.prototype.map.call(document.querySelectorAll('input[name="areas"]:checked'), function (i) { return i.value; });
};

byId("rc-areas").addEventListener("change", function () {
    const box = byId("rc-details");
    const keep = {};
    box.querySelectorAll("[data-detail]").forEach(function (el) { keep[el.dataset.detail] = el; });
    box.innerHTML = "";
    selectedAreas().forEach(function (k) {
        if (keep[k]) { box.appendChild(keep[k]); return; }
        const wrap = document.createElement("div");
        wrap.innerHTML = detailBlock(k);
        box.appendChild(wrap.firstChild);
    });
});

// ---------------- login: so quem esta logado envia ----------------
const panels = ["rc-loading", "rc-auth", "rc-already", "rc-form", "rc-done"];
function showOnly(id) {
    panels.forEach(function (x) { byId(x).classList.toggle("hidden", x !== id); });
    byId("rc-userbar").classList.toggle("hidden", !currentUser);
}

onAuthStateChanged(auth, async function (user) {
    // sessao anonima (visitante da loja) nao conta como login
    currentUser = user && !user.isAnonymous ? user : null;
    if (!currentUser) { showOnly("rc-auth"); return; }
    byId("rc-user").textContent = currentUser.email || currentUser.displayName || "";
    showOnly("rc-loading");
    byId("rc-userbar").classList.remove("hidden");
    try {
        const mine = await getDoc(doc(db, "artifacts", APP_ID, "public", "data", "recruits", currentUser.uid));
        if (mine.exists()) { showOnly("rc-already"); return; }
    } catch (e) { /* sem leitura: segue para o formulario; o envio e validado pelas regras */ }
    if (!byId("rc-name").value) byId("rc-name").value = currentUser.displayName || "";
    if (!byId("rc-email").value) byId("rc-email").value = currentUser.email || "";
    showOnly("rc-form");
});

let authMode = "login";
document.querySelectorAll("[data-auth-mode]").forEach(function (b) {
    b.addEventListener("click", function () {
        authMode = b.dataset.authMode;
        document.querySelectorAll("[data-auth-mode]").forEach(function (x) { x.classList.toggle("is-active", x === b); });
        const signup = authMode === "signup";
        byId("rc-auth-name-wrap").classList.toggle("hidden", !signup);
        byId("rc-auth-hint").classList.toggle("hidden", !signup);
        byId("rc-auth-pass").autocomplete = signup ? "new-password" : "current-password";
        byId("rc-auth-submit").firstElementChild.textContent = signup ? "Criar conta" : "Entrar";
        byId("rc-auth-error").classList.add("hidden");
    });
});

const authFail = function (msg) { const el = byId("rc-auth-error"); el.textContent = msg; el.classList.remove("hidden"); };
function authMessage(code) {
    if (code === "auth/email-already-in-use") return "E-mail já cadastrado. Use \"Já tenho conta\".";
    if (code === "auth/wrong-password" || code === "auth/user-not-found" || code === "auth/invalid-credential") return "E-mail ou senha incorretos.";
    if (code === "auth/weak-password" || code === "auth/password-does-not-meet-requirements") return "Senha fraca. Use pelo menos 8 caracteres, com letras e números.";
    if (code === "auth/too-many-requests") return "Muitas tentativas. Aguarde alguns minutos.";
    if (code === "auth/invalid-email") return "O e-mail não parece válido.";
    return "Não foi possível entrar agora. Tente de novo.";
}

byId("rc-auth-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    byId("rc-auth-error").classList.add("hidden");
    const email = byId("rc-auth-email").value.trim();
    const pass = byId("rc-auth-pass").value;
    const btn = byId("rc-auth-submit");
    btn.disabled = true;
    try {
        if (authMode === "login") {
            await signInWithEmailAndPassword(auth, email, pass);
        } else {
            const name = byId("rc-auth-name").value.trim();
            if (name.length < 3) { authFail("Informe seu nome."); return; }
            const cred = await createUserWithEmailAndPassword(auth, email, pass);
            await updateProfile(cred.user, { displayName: name });
            sendEmailVerification(cred.user, { url: SITE_URL + "/" }).catch(function () { });
        }
    } catch (err) {
        console.error(err && err.code ? err.code : err);
        authFail(authMessage(err && err.code));
    } finally {
        btn.disabled = false;
    }
});

byId("rc-auth-reset").addEventListener("click", async function () {
    const email = byId("rc-auth-email").value.trim();
    if (!email) return authFail("Digite seu e-mail acima e clique de novo.");
    try { await sendPasswordResetEmail(auth, email); } catch (err) { /* nao revela se o e-mail existe */ }
    authFail("Se o e-mail estiver cadastrado, enviamos o link para criar uma nova senha.");
});
byId("rc-logout").addEventListener("click", function () { signOut(auth); });

const val = function (id) { const el = byId(id); return el ? el.value.trim() : ""; };

function collectDetails(areas) {
    const details = {};
    areas.forEach(function (k) {
        const a = RECRUIT_AREAS[k];
        if (a.sport) details[k] = { position: val("d-" + k + "-pos"), level: val("d-" + k + "-lvl") };
        else {
            details[k] = {
                skills: Array.prototype.map.call(document.querySelectorAll('input[name="skills-' + k + '"]:checked'), function (c) { return c.value; }),
                note: val("d-" + k + "-note")
            };
            if (k === "marketing") { details[k].level = val("d-marketing-lvl"); details[k].link = val("d-marketing-link"); }
        }
    });
    return details;
}

function fail(msg) {
    const el = byId("rc-error");
    el.textContent = msg;
    el.classList.remove("hidden");
    el.scrollIntoView({ behavior: "smooth", block: "center" });
}

byId("rc-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    byId("rc-error").classList.add("hidden");
    if (byId("rc-trap").value) return; // robo
    if (!currentUser) return showOnly("rc-auth");

    const matricula = val("rc-mat").replace(/[^0-9A-Za-z]/g, "");
    const zap = val("rc-zap");
    const areas = selectedAreas();
    const email = val("rc-email");

    if (val("rc-name").length < 3) return fail("Informe seu nome completo.");
    if (matricula.length < 4) return fail("Informe sua matrícula.");
    if (val("rc-curso").length < 2) return fail("Informe seu curso.");
    if (zap.replace(/\D/g, "").length < 10) return fail("Informe um WhatsApp com DDD.");
    if (email && !/^\S+@\S+\.\S+$/.test(email)) return fail("O e-mail não parece válido.");
    if (areas.length === 0) return fail("Marque pelo menos uma área.");
    if (!byId("rc-lgpd").checked) return fail("Marque a concordância com o uso dos dados.");

    const data = {
        name: val("rc-name"), matricula: matricula, curso: val("rc-curso"), periodo: val("rc-periodo"),
        whatsapp: zap, email: email, areas: areas, details: collectDetails(areas),
        availability: val("rc-avail"), motivation: val("rc-why"),
        status: "novo", createdAt: serverTimestamp()
    };

    const btn = byId("rc-submit");
    btn.disabled = true;
    try {
        // As regras so aceitam e-mail confirmado: recarrega a conta e renova o token
        await currentUser.reload();
        if (!currentUser.emailVerified) {
            const sent = await sendEmailVerification(currentUser, { url: SITE_URL + "/recrutamento" })
                .then(function () { return true; }, function () { return false; });
            fail("Confirme seu e-mail antes de enviar: " + (sent ? "mandamos um link para " : "use o link que já mandamos para ") +
                currentUser.email + " (veja o spam). Depois volte aqui e clique em Enviar de novo, sem recarregar a página.");
            btn.disabled = false;
            return;
        }
        await currentUser.getIdToken(true);
        await setDoc(doc(db, "artifacts", APP_ID, "public", "data", "recruits", currentUser.uid), data);
        showOnly("rc-done");
        window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
        console.error(err);
        const denied = err && String(err.code).indexOf("permission-denied") !== -1;
        fail(denied ? "A inscrição não foi aceita: você já enviou uma ou algum campo está fora do tamanho. Se precisar corrigir, fale com a diretoria." : "Não foi possível enviar agora. Tente de novo.");
        btn.disabled = false;
    }
});
