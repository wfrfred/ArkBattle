import type { PresentationModule } from "../../presentations.js";

const loadRoberta = () => import("./roberta.js");

export const loaders = new Map<string, () => Promise<PresentationModule>>([
    ["char_1016_agoat2", () => import("./eyjafjalla-the-hvit-aska.js")],
    ["char_1023_ghost2", () => import("./specter-the-unchained.js")],
    ["char_1040_blaze2", () => import("./blaze-the-igniting-spark.js")],
    ["char_311_mudrok", () => import("./mudrock.js")],
    ["char_4016_kazema", () => import("./dollkeeper.js")],
    ["char_4037_demetr", () => import("./bellone.js")],
    ["char_4047_pianst", () => import("./czerny.js")],
    ["char_4065_judge", () => import("./penance.js")],
    ["char_4098_vvana", () => import("./viviana.js")],
    ["char_4133_logos", () => import("./logos.js")],
    ["char_4145_ulpia", () => import("./ulpianus.js")],
    ["char_4165_ctrail", () => import("./cloudtrail.js")],
    ["char_4179_monstr", () => import("./mon3tr.js")],
    ["char_4193_lemuen", () => import("./lemuen.js")],
    ["char_4222_taraxa", () => import("./taraxacum.js")],
    ["char_426_billro", () => import("./carnelian.js")],
    ["char_484_robrta", loadRoberta],
    ["token_10018_robrta_mach", loadRoberta],
]);
