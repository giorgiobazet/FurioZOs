import assert from "node:assert/strict";
const src = (await import("node:fs")).readFileSync(new URL("../public/assets/js/provador.js", import.meta.url), "utf8");
const { recommendSize, sizesFor, groupPaidItems } = await import("data:text/javascript," + encodeURIComponent(src));
assert.equal(recommendSize("tradicional", 52, 73).size, "M");
assert.equal(recommendSize("tradicional", 53, 0).size, "G");      // empate: maior
assert.equal(recommendSize("tradicional", 60, 80).size, "XG");
assert.equal(recommendSize("babylook", 45, 63).size, "MBL");
assert.equal(recommendSize("tradicional", 90, 0).far, true);
assert.equal(recommendSize("tradicional", NaN, 70), null);
assert.equal(recommendSize("atleticaAdulto", 54, 77).size, "M");
assert.equal(recommendSize("atleticaInfantil", 44, 57).size, "8 anos");
assert.ok(sizesFor("p3", "adulto").includes("G3"));
assert.ok(!sizesFor("p2", "adulto").includes("XXG"));
assert.equal(sizesFor("p2", "infantil"), null);
assert.equal(sizesFor("__proto__", "adulto"), null);
const item = (fit, size, quantity) => ({ id: "p2", name: "Especial", fit, size, quantity });
const g = groupPaidItems([
    { status: "ok", items: [item("adulto", "G", 1), item("", "P", 2), item("babylook", "PBL", 1)] },
    { status: "pendente", items: [item("adulto", "G", 9)] }
], "ok");
assert.deepEqual(g.map(x => [x.fit, x.total, x.sizeList]), [["adulto", 3, ["P", "G"]], ["babylook", 1, ["PBL"]]]);
console.log("provador ok");
