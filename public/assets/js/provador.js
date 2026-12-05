// Provador de camisas: tabelas das fabricas, em cm. Especial Limitada: SJ Sports 2026; Camisa de Jogo: gabarito proprio.
// [tamanho, altura, largura]
export const SIZE_CHART = {
    tradicional: { label: "Especial Limitada — Adulto", rows: [["PP", 68, 48], ["P", 70, 50], ["M", 73, 52], ["G", 76, 54], ["GG", 80, 58], ["XG", 80, 60], ["XG2", 83, 64], ["XG3", 86, 68], ["XG4", 76, 71]] },
    babylook: { label: "Especial Limitada — Baby look", rows: [["PPBL", 59, 42], ["PBL", 61, 44], ["MBL", 63, 45], ["GBL", 64, 47], ["GGBL", 70, 52], ["XGBL", 72, 54]] },
    infantil: { label: "Especial Limitada — Infantil", rows: [["1A", 38, 27], ["2A", 44, 31], ["4A", 46, 33], ["6A", 50, 35], ["8A", 52, 37], ["10A", 55, 38], ["12A", 58, 41], ["14A", 61, 43]] },
    atleticaAdulto: { label: "Camisa de Jogo — Adulto", rows: [["PP", 72, 49], ["P", 74, 51], ["M", 77, 54], ["G", 78, 59], ["GG", 82, 61], ["XG", 85, 65], ["G1", 87, 70], ["G2", 89, 75], ["G3", 92, 81]] },
    atleticaBabylook: { label: "Camisa de Jogo — Baby look", rows: [["PP", 63, 50], ["P", 65, 51], ["M", 68, 55], ["G", 71, 57], ["GG", 73, 60], ["XG", 76, 62]] },
    atleticaInfantil: { label: "Camisa de Jogo — Infantil", rows: [["2 anos", 49, 35], ["4 anos", 52, 37], ["6 anos", 54, 41], ["8 anos", 57, 44], ["10 anos", 59, 45], ["12 anos", 66, 48], ["14 anos", 68, 51]] }
};

// Compara com a camisa que ja veste bem. Largura pesa o dobro; empate fica com o maior.
// "far" avisa que a medida ficou mais de 3 cm fora do tamanho sugerido (a tabela varia ate 2 cm).
export function recommendSize(group, width, height) {
    if (!SIZE_CHART[group] || !(width > 0)) return null;
    let best = null;
    SIZE_CHART[group].rows.forEach(function (r) {
        const score = Math.abs(r[2] - width) * 2 + (height > 0 ? Math.abs(r[1] - height) : 0);
        if (!best || score < best.score || (score === best.score && r[2] > best.width)) {
            best = { size: r[0], height: r[1], width: r[2], score: score };
        }
    });
    best.far = Math.abs(best.width - width) > 3;
    return best;
}

// Modelagens a venda (tambem usado pelo Worker no checkout): produto -> tabela de cada uma
export const MODEL_LABELS = { adulto: "Adulto", babylook: "Baby look" };
export const SHIRT_MODELS = {
    p2: { adulto: "tradicional", babylook: "babylook" },
    p3: { adulto: "atleticaAdulto", babylook: "atleticaBabylook" }
};

export function sizesFor(productId, fit) {
    const models = Object.prototype.hasOwnProperty.call(SHIRT_MODELS, productId) ? SHIRT_MODELS[productId] : null;
    if (!models || !Object.prototype.hasOwnProperty.call(models, fit)) return null;
    return SIZE_CHART[models[fit]].rows.map(function (r) { return r[0]; });
}

export function sizeText(item) {
    return item.fitLabel ? item.fitLabel + " " + item.size : item.size;
}

// Painel: pecas pagas separadas por produto e modelagem, com total de cada tamanho
export function groupPaidItems(orders, paidStatus) {
    const groups = {};
    orders.forEach(function (o) {
        if (o.status !== paidStatus) return;
        (o.items || []).forEach(function (it) {
            // pedidos anteriores as modelagens eram todos adulto
            const fit = it.fit || (SHIRT_MODELS[it.id] ? "adulto" : "");
            const key = it.name + "|" + fit;
            const g = groups[key] || (groups[key] = { name: it.name, fit: fit, fitLabel: MODEL_LABELS[fit] || "", order: sizesFor(it.id, fit) || [], total: 0, sizes: {}, pieces: [] });
            const qty = Number(it.quantity) || 1;
            const size = it.size || "Único";
            g.total += qty;
            g.sizes[size] = (g.sizes[size] || 0) + qty;
            g.pieces.push({ size: size, qty: qty, customName: it.customName || "", customNumber: it.customNumber || "", buyer: o.customerName || "-", orderId: o.orderId || "-", immediate: it.deliveryMode === "imediata" });
        });
    });
    return Object.keys(groups).sort().map(function (k) {
        const g = groups[k];
        const rank = function (s) { const i = g.order.indexOf(s); return i < 0 ? 99 : i; };
        g.pieces.sort(function (a, b) { return rank(a.size) - rank(b.size); });
        g.sizeList = Object.keys(g.sizes).sort(function (a, b) { return rank(a) - rank(b); });
        return g;
    });
}
