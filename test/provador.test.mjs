import assert from "node:assert/strict";
const src = (await import("node:fs")).readFileSync(new URL("../public/assets/js/provador.js", import.meta.url), "utf8");
const { recommendSize } = await import("data:text/javascript," + encodeURIComponent(src));
assert.equal(recommendSize("tradicional", 52, 73).size, "M");
assert.equal(recommendSize("tradicional", 53, 0).size, "G");      // empate: maior
assert.equal(recommendSize("tradicional", 60, 80).size, "XG");
assert.equal(recommendSize("babylook", 45, 63).size, "MBL");
assert.equal(recommendSize("tradicional", 90, 0).far, true);
assert.equal(recommendSize("tradicional", NaN, 70), null);
console.log("provador ok");
