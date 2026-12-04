// Provador de camisas: tabela da fabrica (SJ Sports 2026), em cm.
// [tamanho, altura, largura]
export const SIZE_CHART = {
    tradicional: { label: "Tradicional", rows: [["PP", 68, 48], ["P", 70, 50], ["M", 73, 52], ["G", 76, 54], ["GG", 80, 58], ["XG", 80, 60], ["XG2", 83, 64], ["XG3", 86, 68], ["XG4", 76, 71]] },
    babylook: { label: "Babylook", rows: [["PPBL", 59, 42], ["PBL", 61, 44], ["MBL", 63, 45], ["GBL", 64, 47], ["GGBL", 70, 52], ["XGBL", 72, 54]] },
    infantil: { label: "Infantil", rows: [["1A", 38, 27], ["2A", 44, 31], ["4A", 46, 33], ["6A", 50, 35], ["8A", 52, 37], ["10A", 55, 38], ["12A", 58, 41], ["14A", 61, 43]] }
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
