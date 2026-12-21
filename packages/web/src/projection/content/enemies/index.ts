import type { PresentationModule } from "../../presentations.js";

const loadArmorHand = () => import("./armor-hand.js");
const loadCatapult = () => import("./catapult.js");
const loadConfinement = () => import("./confinement.js");
const loadDuckLord = () => import("./duck-lord.js");
const loadGiantBoss = () => import("./giant-boss.js");
const loadGravekeeperGargoyle = () => import("./gravekeeper-gargoyle.js");
const loadHunterSpring = () => import("./hunter-spring.js");
const loadNucleusBroodling = () => import("./nucleus-broodling.js");
const loadPathfinderShot = () => import("./pathfinder-shot.js");
const loadRebirth = () => import("./rebirth.js");
const loadSimulatedHunter = () => import("./simulated-hunter.js");
const loadSimulatedMachine = () => import("./simulated-machine.js");
const loadSinfulChimera = () => import("./sinful-chimera.js");
const loadYuanZai = () => import("./yuan-zai.js");

export const loaders = new Map<string, () => Promise<PresentationModule>>([
    ["enemy_10001_trslim", () => import("./domesticated-originium-slug.js")],
    ["enemy_10003_trwlpl_2", () => import("./rampaging-maneater.js")],
    ["enemy_10034_cnvsax", () => import("./festival-saxophonist.js")],
    ["enemy_10044_wintun", () => import("./brine-peddler.js")],
    ["enemy_10045_parrot", () => import("./auspicious-parrot.js")],
    ["enemy_10065_ftzlc", () => import("./cabbage-seed.js")],
    ["enemy_10081_mpplai", () => import("./translation-substrate.js")],
    ["enemy_10116_ymgtop", () => import("./water-ninja.js")],
    ["enemy_10138_xdsnow", () => import("./snow-child.js")],
    ["enemy_10141_xdpeng_2", () => import("./frost-featherbeast.js")],
    ["enemy_1040_bombd", () => import("./bombtail.js")],
    ["enemy_1103_wdkght_2", () => import("./boilblood-knight.js")],
    ["enemy_1116_liprr", loadConfinement],
    ["enemy_1116_liprr_2", loadConfinement],
    ["enemy_1118_lidbox_2", loadConfinement],
    ["enemy_1119_vofsd", loadConfinement],
    ["enemy_1121_lifbos", loadConfinement],
    ["enemy_1121_lifbos_2", loadConfinement],
    ["enemy_1158_divman", () => import("./diver.js")],
    ["enemy_1172_dugago", loadGravekeeperGargoyle],
    ["enemy_1172_dugago_2", loadGravekeeperGargoyle],
    ["enemy_1213_mtrsnp", loadPathfinderShot],
    ["enemy_1216_cansld", loadPathfinderShot],
    ["enemy_1219_mtrbty", loadPathfinderShot],
    ["enemy_1288_duskls", loadRebirth],
    ["enemy_1288_duskls_2", loadRebirth],
    ["enemy_1292_duskld", loadRebirth],
    ["enemy_1388_wingnt", loadCatapult],
    ["enemy_1388_wingnt_2", loadCatapult],
    ["enemy_1425_lrcmra", loadSinfulChimera],
    ["enemy_1425_lrcmra_2", loadSinfulChimera],
    ["enemy_1438_dspred", () => import("./current-envoy.js")],
    ["enemy_1439_dslntf", loadNucleusBroodling],
    ["enemy_1439_dslntf_2", loadNucleusBroodling],
    ["enemy_1500_skulsr", () => import("./skullshatterer.js")],
    ["enemy_1504_cqbw", () => import("./w.js")],
    ["enemy_1509_mousek", () => import("./rat-king.js")],
    ["enemy_1511_mdrock", () => import("./mudrock.js")],
    ["enemy_1512_mcmstr", () => import("./big-ugly-thing.js")],
    ["enemy_1516_jakill", () => import("./jesselton.js")],
    ["enemy_1517_xi", () => import("./free.js")],
    ["enemy_1521_dslily", () => import("./quintus.js")],
    ["enemy_1525_blkswb", () => import("./degenbrecher.js")],
    ["enemy_1535_wlfmster", () => import("./zaaro.js")],
    ["enemy_1539_reid", () => import("./the-avenger.js")],
    ["enemy_2001_duckmi", loadDuckLord],
    ["enemy_2001_duckmi_2", loadDuckLord],
    ["enemy_2004_balloon", () => import("./jetman.js")],
    ["enemy_2008_flking", () => import("./tombstone.js")],
    ["enemy_2025_syufo", () => import("./sea-skimmer.js")],
    ["enemy_2085_skzjxd", loadYuanZai],
    ["enemy_2085_skzjxd_2", loadYuanZai],
    ["enemy_9007_acelem", () => import("./simulated-parasite.js")],
    ["enemy_9008_acbunn", () => import("./simulated-spine.js")],
    ["enemy_9010_acpupp", loadRebirth],
    ["enemy_9011_acrefr", () => import("./simulated-mirror-membrane.js")],
    ["enemy_9012_acloon", () => import("./yan-guardian.js")],
    ["enemy_9013_acstmk", loadGiantBoss],
    ["enemy_9013_acstmk_2", loadGiantBoss],
    ["enemy_9014_acstma", loadArmorHand],
    ["enemy_9015_acstmb", loadArmorHand],
    ["enemy_9016_acstmr", () => Promise.resolve({ visualKind: "PROJECTILE" })],
    ["enemy_9017_achunt", loadSimulatedHunter],
    ["enemy_9017_achunt_2", loadSimulatedHunter],
    ["enemy_9018_actrpa", loadHunterSpring],
    ["enemy_9019_actrpb", loadHunterSpring],
    ["enemy_9020_actrpc", loadHunterSpring],
    ["enemy_9021_acduml", loadGiantBoss],
    ["enemy_9021_acduml_2", loadGiantBoss],
    ["enemy_9023_acdums", () => import("./reverberation.js")],
    ["enemy_9024_acsgnt", () => import("./sleepless-mountain.js")],
    ["enemy_9027_acfnca", () => import("./impact-machine.js")],
    ["enemy_9029_acfnc", loadSimulatedMachine],
    ["enemy_9029_acfnc_2", loadSimulatedMachine],
    ["enemy_9032_aclionk", () => import("./alistair.js")],
    ["enemy_9033_acdeer", () => import("./will-of-sami.js")],
    ["enemy_9035_acspider", loadGiantBoss],
    ["enemy_9035_acspider_2", loadGiantBoss],
    ["enemy_9036_acweb", () => import("./binding-cocoon.js")],
]);
