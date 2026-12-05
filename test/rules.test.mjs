// Ataques e fluxos legitimos contra firestore.rules, so no Emulator (precisa de Java):
//   firebase emulators:exec --only firestore --project demo-fz "node test/rules.test.mjs"
// Sem dependencias: API REST do emulador com token sem assinatura.
import assert from "node:assert/strict";

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
assert.ok(HOST, "rode dentro de firebase emulators:exec");
const P = "demo-fz";
const BASE = "http://" + HOST + "/v1/projects/" + P + "/databases/(default)/documents";
const A = "artifacts/furiozos-app";
const D = A + "/public/data";

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const token = (uid, extra) => b64({ alg: "none", typ: "JWT" }) + "." + b64({
    sub: uid, user_id: uid, aud: P, iss: "https://securetoken.google.com/" + P, iat: 0, exp: 9999999999,
    firebase: { sign_in_provider: "password" }, ...extra
}) + ".";
const enc = (v) => v === null ? { nullValue: null } : typeof v === "boolean" ? { booleanValue: v }
    : typeof v === "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
    : typeof v === "string" ? { stringValue: v } : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } }
    : { mapValue: { fields: fields(v) } };
const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));

// uid null = visitante sem login; "owner" = ignora as regras (so para preparar dados)
async function req(method, path, uid, data) {
    const mask = method === "PATCH" && data ? "?" + Object.keys(data).map((k) => "updateMask.fieldPaths=" + k).join("&") : "";
    const headers = { "Content-Type": "application/json" };
    if (uid) headers.Authorization = "Bearer " + (uid === "owner" ? "owner" : token(uid));
    const r = await fetch(BASE + "/" + path + mask, { method, headers, body: data ? JSON.stringify({ fields: fields(data) }) : undefined });
    return r.status;
}
const get = (path, uid) => req("GET", path, uid);
const set = (path, uid, data) => req("PATCH", path, uid, data);

let failed = 0;
async function check(allowed, name, pending) {
    const status = await pending;
    const ok = allowed ? status === 200 : status === 403;
    if (!ok) failed++;
    console.log((ok ? "  ok    " : "FALHA   ") + (allowed ? "permite: " : "bloqueia: ") + name + " [" + status + "]");
}
const permite = (name, p) => check(true, name, p);
const bloqueia = (name, p) => check(false, name, p);

const seed = (path, data) => set(path, "owner", data);
await seed(A + "/admins/chefe", { ok: true });
await seed(A + "/staff/porteiro", { name: "P" });
await seed(A + "/staff/porteiro2", { name: "Q" });
await seed(D + "/orders/FZ-VITIMA", { userId: "vitima", status: "Aguardando pagamento", total: 100 });
await seed(D + "/products/p1", { name: "Camisa", price: 100, status: "disponivel" });
await seed(D + "/events/pub", { title: "Festa", status: "published" });
await seed(D + "/events/pub/batches/l1", { price: 10 });
await seed(D + "/events/rasc", { title: "X", status: "draft" });
await seed(D + "/events/rasc/batches/l1", { price: 10 });
const ticket = { ownerUid: "vitima", status: "valid", comboRedeemed: false, checkedInBy: null };
await seed(D + "/tickets/t1", ticket);
await seed(D + "/tickets/t2", ticket);

console.log("Pedidos, preços e papéis");
await permite("dono lê o próprio pedido", get(D + "/orders/FZ-VITIMA", "vitima"));
await bloqueia("ler pedido alheio", get(D + "/orders/FZ-VITIMA", "mal"));
await bloqueia("listar todos os pedidos", get(D + "/orders", "mal"));
await bloqueia("se promover a admin", set(A + "/admins/mal", "mal", { ok: true }));
await bloqueia("marcar o próprio pedido como pago", set(D + "/orders/FZ-VITIMA", "vitima", { status: "Pago / Confirmado" }));
await bloqueia("criar pedido já pago", set(D + "/orders/FZ-FALSO", "mal", { userId: "mal", status: "Pago / Confirmado" }));
await bloqueia("alterar preço", set(D + "/products/p1", "mal", { price: 1 }));
await bloqueia("virar sócio", set(A + "/members/mal", "mal", { name: "x" }));
await permite("catálogo público", get(D + "/products/p1", null));
await permite("admin altera preço", set(D + "/products/p1", "chefe", { name: "Camisa", price: 90, status: "disponivel" }));

console.log("Perfil, carrinho e appId");
await permite("gravar o próprio carrinho", set(A + "/users/mal/cart/current", "mal", { items: [] }));
await permite("gravar o próprio perfil", set(A + "/users/mal/cart/profile", "mal", { name: "Mal" }));
await bloqueia("gravar CPF no perfil", set(A + "/users/mal/cart/profile", "mal", { cpf: "1" }));
await bloqueia("campo isAdmin no perfil", set(A + "/users/mal/cart/profile", "mal", { isAdmin: true }));
await bloqueia("carrinho alheio", get(A + "/users/vitima/cart/current", "mal"));
await bloqueia("gravar em outro appId", set("artifacts/qualquer/users/mal/cart/current", "mal", { items: [] }));

console.log("Eventos");
await permite("lote de evento publicado, sem login", get(D + "/events/pub/batches/l1", null));
await permite("listar lotes publicados, sem login", get(D + "/events/pub/batches", null));
await bloqueia("lote de evento rascunho, sem login", get(D + "/events/rasc/batches/l1", null));
await bloqueia("listar lotes de rascunho", get(D + "/events/rasc/batches", "mal"));
await bloqueia("evento rascunho", get(D + "/events/rasc", "mal"));
await permite("portaria lê lote de rascunho", get(D + "/events/rasc/batches/l1", "porteiro"));

console.log("Ingressos e portaria");
await bloqueia("criar ingresso", set(D + "/tickets/falso", "mal", { ownerUid: "mal", status: "valid" }));
await bloqueia("ler ingresso alheio", get(D + "/tickets/t1", "mal"));
await bloqueia("dono dá baixa no próprio ingresso", set(D + "/tickets/t1", "vitima", { status: "used" }));
await bloqueia("baixa assinada por quem não é da equipe", set(D + "/tickets/t1", "porteiro", { status: "used", checkedInBy: "mal" }));
await permite("portaria registra a entrada", set(D + "/tickets/t1", "porteiro", { status: "used", checkedInBy: "porteiro" }));
await permite("sincronizar leitura offline de outro porteiro", set(D + "/tickets/t2", "porteiro", { status: "used", checkedInBy: "porteiro2" }));
await bloqueia("reescrever quem registrou a entrada", set(D + "/tickets/t1", "porteiro", { checkedInBy: "chefe" }));
await bloqueia("desfazer a entrada", set(D + "/tickets/t1", "porteiro", { status: "valid" }));
await permite("entregar o kit", set(D + "/tickets/t1", "porteiro", { comboRedeemed: true, comboRedeemedBy: "porteiro" }));
await bloqueia("desfazer a retirada do kit", set(D + "/tickets/t1", "porteiro", { comboRedeemed: false }));
await bloqueia("reescrever quem entregou o kit", set(D + "/tickets/t1", "porteiro", { comboRedeemedBy: "porteiro2" }));

console.log("Recrutamento");
const inscricao = { name: "Ana Lima", matricula: "1234", curso: "ADS", whatsapp: "21999998888", areas: ["cheer"], details: {}, status: "novo" };
async function inscrever(uid, extra) { // createdAt precisa ser a hora do servidor
    const r = await fetch(BASE + ":commit", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token(uid, extra) },
        body: JSON.stringify({ writes: [{
            update: { name: "projects/" + P + "/databases/(default)/documents/" + D + "/recruits/" + uid, fields: fields(inscricao) },
            updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }]
        }] })
    });
    return r.status;
}
await bloqueia("inscrição sem e-mail confirmado", inscrever("novato"));
await permite("inscrição com e-mail confirmado", inscrever("novato", { email_verified: true }));

console.log(failed ? "\n" + failed + " falha(s)" : "\nregras ok");
process.exitCode = failed ? 1 : 0;
