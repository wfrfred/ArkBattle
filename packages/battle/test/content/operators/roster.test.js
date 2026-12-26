// Contract: [content](../../../../../docs/architecture/content.md).
import { player } from "../../helpers/battle.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../helpers/tables.js";
import { initialize } from "../../../dist/core/battle/index.js";
import * as cards from "../../../dist/core/battle/deployment/deck/card/index.js";
import { create as createMap } from "../../../dist/core/battlefield/map/map.js";
import { create as createTile } from "../../../dist/core/battlefield/map/tile.js";
import { Tiles } from "../../../dist/core/battlefield/map/tiles.js";
import { normal } from "../../../dist/content/terrain/definition.js";
import { createOperatorResolver } from "../../../dist/content/operators/catalog.js";

const resolveOperator = createOperatorResolver(tables);

function entry(id, column, modules, skillCount = 2, level = 70) {
    const positions = (Array.isArray(column) ? column : [column]).map(x => [x, 0]);
    return { id, positions, modules, skillCount, level };
}
const roster = [
    entry("char_127_estell", 0, ["uniequip_002_estell"]),
    entry("char_185_frncat", 0, ["uniequip_002_frncat"]),
    entry("char_199_yak", 0, ["uniequip_002_yak"]),
    entry("char_469_indigo", 1, ["uniequip_002_indigo"]),
    entry("char_328_cammou", 1, ["uniequip_002_cammou"]),
    entry("char_347_jaksel", 0, ["uniequip_002_jaksel"]),
    entry("char_193_frostl", 0, ["uniequip_002_frostl"]),
    entry("char_4041_chnut", 1, ["uniequip_002_chnut"]),
    entry("char_183_skgoat", 1, ["uniequip_002_skgoat"]),
    entry("char_381_bubble", 0, ["uniequip_002_bubble"]),
    entry("char_150_snakek", 0, ["uniequip_002_snakek"]),
    entry("char_237_gravel", 0, ["uniequip_002_gravel"]),
    entry("char_4165_ctrail", 0, []),
    entry("char_258_podego", 1, ["uniequip_002_podego"]),
    entry("char_337_utage", 0, ["uniequip_002_utage"]),
    entry("char_355_ethan", 0, ["uniequip_002_ethan"]),
    entry("char_484_robrta", 0, ["uniequip_002_robrta"]),
    entry("char_422_aurora", 0, ["uniequip_002_aurora"]),
    entry("char_4137_udflow", 0, ["uniequip_002_udflow"]),
    entry("char_4232_hbound", 1, ["uniequip_002_hbound"]),
    entry("char_4222_taraxa", 1, []),
];
const fiveStarRoster = [
    entry("char_143_ghost", 0, ["uniequip_002_ghost"]),
    entry("char_496_wildmn", 0, ["uniequip_002_wildmn"]),
    entry("char_367_swllow", 1, ["uniequip_002_swllow"]),
    entry("char_4166_varkis", 0, ["uniequip_002_varkis"]),
    entry("char_492_quercu", 1, ["uniequip_002_quercu"]),
    entry("char_325_bison", 0, ["uniequip_002_bison"]),
    entry("char_194_leto", 0, ["uniequip_002_leto"]),
    entry("char_140_whitew", 0, ["uniequip_002_whitew"]),
    entry("char_219_meteo", 1, ["uniequip_002_meteo"]),
    entry("char_4207_branch", 0, ["uniequip_002_branch"]),
    entry("char_4169_caledo", 0, ["uniequip_002_caledo"]),
    entry("char_129_bluep", 1, ["uniequip_002_bluep"]),
    entry("char_195_glassb", 1, ["uniequip_002_glassb"]),
    entry("char_274_astesi", 0, ["uniequip_002_astesi"]),
    entry("char_333_sidero", 0, ["uniequip_002_sidero"]),
    entry("char_4114_harold", 1, ["uniequip_002_harold"]),
    entry("char_218_cuttle", 1, ["uniequip_002_cuttle"]),
    entry("char_346_aosta", 1, ["uniequip_002_aosta"]),
    entry("char_4163_rosesa", 1, ["uniequip_002_rosesa"]),
    entry("char_4031_liesel", 1, ["uniequip_002_liesel"]),
    entry("char_135_halo", 1, ["uniequip_002_halo"]),
    entry("char_4139_papyrs", 1, ["uniequip_002_papyrs"]),
    entry("char_499_kaitou", 1, ["uniequip_002_kaitou"]),
    entry("char_4198_christ", 1, ["uniequip_002_christ"]),
    entry("char_4078_bdhkgt", 1, ["uniequip_002_bdhkgt"]),
    entry("char_1027_greyy2", 1, ["uniequip_002_greyy2"]),
    entry("char_4151_tinman", 1, ["uniequip_002_tinman"]),
    entry("char_4211_snhunt", 1, ["uniequip_002_snhunt"]),
    entry("char_4147_mitm", 1, ["uniequip_002_mitm"]),
    entry("char_4203_kichi", 1, ["uniequip_002_kichi"]),
    entry("char_1036_fang2", 0, ["uniequip_002_fang2"]),
    entry("char_4013_kjera", 1, ["uniequip_002_kjera"]),
    entry("char_4054_malist", 1, ["uniequip_002_malist"]),
    entry("char_308_swire", 0, ["uniequip_002_swire"]),
    entry("char_4245_alga", 0, ["uniequip_002_alga"]),
    entry("char_488_buildr", 0, ["uniequip_002_buildr"]),
    entry("char_174_slbell", 1, ["uniequip_002_slbell"]),
    entry("char_4047_pianst", 0, ["uniequip_002_pianst"]),
    entry("char_4066_highmo", 0, ["uniequip_002_highmo"]),
    entry("char_4224_turdus", 1, ["uniequip_002_turdus"]),
    entry("char_4162_cathy", 0, ["uniequip_002_cathy"]),
    entry("char_4177_brigid", 1, ["uniequip_002_brigid"]),
    entry("char_4016_kazema", 0, ["uniequip_002_kazema"]),
].map(entry => ({ ...entry, level: 80 }));
const sixStarRoster = [
    entry("char_180_amgoat", 1, ["uniequip_002_amgoat", "uniequip_003_amgoat"], 3, 90),
    entry("char_311_mudrok", 0, ["uniequip_002_mudrok"], 3, 90),
    entry("char_4026_vulpis", 0, ["uniequip_002_vulpis", "uniequip_003_vulpis"], 3, 90),
    entry("char_420_flamtl", 0, ["uniequip_003_flamtl", "uniequip_002_flamtl"], 3, 90),
    entry("char_1019_siege2", 0, ["uniequip_002_siege2", "uniequip_003_siege2"], 3, 90),
    entry("char_4098_vvana", 0, ["uniequip_002_vvana", "uniequip_003_vvana"], 3, 90),
    entry("char_350_surtr", 0, ["uniequip_002_surtr", "uniequip_003_surtr"], 3, 90),
    entry("char_1045_svash2", 0, ["uniequip_002_svash2"], 3, 90),
    entry("char_263_skadi", 0, ["uniequip_002_skadi", "uniequip_003_skadi"], 3, 90),
    entry("char_1014_nearl2", 0, ["uniequip_002_nearl2", "uniequip_003_nearl2"], 3, 90),
    entry("char_264_f12yin", 0, ["uniequip_002_f12yin", "uniequip_003_f12yin"], 3, 90),
    entry("char_4037_demetr", 0, ["uniequip_002_demetr"], 3, 90),
    entry("char_427_vigil", 1, ["uniequip_002_vigil", "uniequip_003_vigil"], 3, 90),
    entry("char_4228_closur", 1, ["uniequip_002_closur"], 3, 90),
    entry("char_249_mlyss", 1, ["uniequip_002_mlyss", "uniequip_003_mlyss", "uniequip_004_mlyss"], 3, 90),
    entry("char_4082_qiubai", 0, ["uniequip_002_qiubai", "uniequip_003_qiubai"], 3, 90),
    entry("char_293_thorns", 0, ["uniequip_002_thorns", "uniequip_003_thorns"], 3, 90),
    entry("char_485_pallas", 0, ["uniequip_002_pallas", "uniequip_003_pallas"], 3, 90),
    entry("char_188_helage", 0, ["uniequip_002_helage", "uniequip_003_helage"], 3, 90),
    entry("char_4010_etlchi", 0, ["uniequip_002_etlchi", "uniequip_003_etlchi"], 3, 90),
    entry("char_4088_hodrer", 0, ["uniequip_002_hodrer", "uniequip_003_hodrer"], 3, 90),
    entry("char_4145_ulpia", 0, ["uniequip_002_ulpia", "uniequip_003_ulpia"], 3, 90),
    entry("char_4058_pepe", 0, ["uniequip_002_pepe", "uniequip_003_pepe"], 3, 90),
    entry("char_1051_headb2", 0, ["uniequip_002_headb2"], 3, 90),
    entry("char_4064_mlynar", 0, ["uniequip_002_mlynar"], 3, 90),
    entry("char_4231_clemnt", 0, [], 3, 90),
    entry("char_4247_oxi", 0, [], 3, 90),
    entry("char_4009_irene", 0, ["uniequip_002_irene", "uniequip_003_irene", "uniequip_004_irene"], 3, 90),
    entry("char_4116_blkkgt", 0, ["uniequip_002_blkkgt", "uniequip_003_blkkgt"], 3, 90),
    entry("char_1034_jesca2", 0, ["uniequip_002_jesca2", "uniequip_003_jesca2"], 3, 90),
    entry("char_4230_mcnist", 0, ["uniequip_002_mcnist"], 3, 90),
    entry("char_4065_judge", 0, ["uniequip_002_judge", "uniequip_003_judge"], 3, 90),
    entry("char_618_acrbot", 0, ["uniequip_002_acrbot"], 1, 90),
    entry("char_416_zumama", 0, ["uniequip_002_zumama", "uniequip_003_zumama", "uniequip_004_zumama"], 3, 90),
    entry("char_423_blemsh", 0, ["uniequip_002_blemsh", "uniequip_003_blemsh"], 3, 90),
    entry("char_2025_shu", 0, ["uniequip_002_shu", "uniequip_003_shu"], 3, 90),
    entry("char_202_demkni", 0, ["uniequip_002_demkni", "uniequip_003_demkni"], 3, 90),
    entry("char_2026_yu", 0, ["uniequip_002_yu"], 3, 90),
    entry("char_430_fartth", 1, ["uniequip_002_fartth", "uniequip_003_fartth"], 3, 90),
    entry("char_4193_lemuen", 1, ["uniequip_002_lemuen", "uniequip_003_lemuen"], 3, 90),
    entry("char_113_cqbw", 1, ["uniequip_002_cqbw", "uniequip_003_cqbw"], 3, 90),
    entry("char_391_rosmon", 1, ["uniequip_002_rosmon", "uniequip_003_rosmon"], 3, 90),
    entry("char_332_archet", 1, ["uniequip_002_archet", "uniequip_003_archet", "uniequip_004_archet"], 3, 90),
    entry("char_4055_bgsnow", 1, ["uniequip_002_bgsnow", "uniequip_003_bgsnow"], 3, 90),
    entry("char_4179_monstr", 1, ["uniequip_002_monstr"], 3, 90),
    entry("char_179_cgbird", 1, ["uniequip_002_cgbird", "uniequip_003_cgbird"], 3, 90),
    entry("char_1016_agoat2", 1, ["uniequip_002_agoat2", "uniequip_003_agoat2"], 3, 90),
    entry("char_171_bldsk", 1, ["uniequip_002_bldsk"], 2, 80),
    entry("char_4042_lumen", 1, ["uniequip_002_lumen", "uniequip_003_lumen"], 3, 90),
    entry("char_1037_amiya3", 1, ["uniequip_002_amiya3"], 2, 80),
    entry("char_002_amiya", 1, ["uniequip_002_amiya"], 3, 80),
    entry("char_4027_heyak", 1, ["uniequip_002_heyak", "uniequip_003_heyak", "uniequip_004_heyak"], 3, 90),
    entry("char_4133_logos", 1, ["uniequip_002_logos", "uniequip_003_logos"], 3, 90),
    entry("char_4046_ebnhlz", 1, ["uniequip_002_ebnhlz", "uniequip_003_ebnhlz", "uniequip_004_ebnhlz"], 3, 90),
    entry("char_4226_veen", 1, ["uniequip_002_veen"], 3, 90),
    entry("char_1040_blaze2", 1, ["uniequip_002_blaze2", "uniequip_003_blaze2"], 3, 90),
    entry("char_4146_nymph", 1, ["uniequip_002_nymph", "uniequip_003_nymph"], 3, 90),
    entry("char_4204_mantra", 1, ["uniequip_002_mantra"], 3, 90),
    entry("char_341_sntlla", 1, ["uniequip_002_sntlla"], 2, 80),
    entry("char_2015_dusk", 1, ["uniequip_002_dusk", "uniequip_003_dusk", "uniequip_004_dusk"], 3, 90),
    entry("char_472_pasngr", 1, ["uniequip_002_pasngr", "uniequip_003_pasngr", "uniequip_004_pasngr"], 3, 90),
    entry("char_1038_whitw2", 1, ["uniequip_002_whitw2"], 3, 90),
    entry("char_426_billro", 1, ["uniequip_002_billro", "uniequip_003_billro"], 3, 90),
    entry("char_1046_sbell2", 1, ["uniequip_002_sbell2"], 3, 90),
    entry("char_291_aglina", 1, ["uniequip_002_aglina", "uniequip_003_aglina", "uniequip_004_aglina"], 3, 90),
    entry("char_1047_halo2", 1, ["uniequip_002_halo2", "uniequip_003_halo2"], 3, 90),
    entry("char_358_lisa", 1, ["uniequip_002_lisa", "uniequip_003_lisa"], 3, 90),
    entry("char_1031_slent2", 1, ["uniequip_002_slent2", "uniequip_003_slent2"], 3, 90),
    entry("char_4202_haruka", 1, ["uniequip_002_haruka"], 3, 90),
    entry("char_4072_ironmn", 0, ["uniequip_002_ironmn", "uniequip_003_ironmn"], 3, 90),
    entry("char_206_gnosis", 1, ["uniequip_002_gnosis", "uniequip_003_gnosis", "uniequip_004_gnosis"], 3, 90),
    entry("char_1012_skadi2", 1, ["uniequip_002_skadi2", "uniequip_003_skadi2"], 3, 90),
    entry("char_4134_cetsyr", 1, ["uniequip_002_cetsyr"], 3, 90),
    entry("char_1042_phatm2", 1, ["uniequip_002_phatm2"], 3, 90),
    entry("char_4244_tocka", 1, [], 3, 90),
    entry("char_1039_thorn2", 1, ["uniequip_002_thorn2", "uniequip_003_thorn2"], 3, 90),
    entry("char_437_mizuki", 0, ["uniequip_002_mizuki", "uniequip_003_mizuki", "uniequip_004_mizuki"], 3, 90),
    entry("char_1023_ghost2", 0, ["uniequip_002_ghost2", "uniequip_003_ghost2", "uniequip_004_ghost2"], 3, 90),
    entry("char_474_glady", [0, 1], ["uniequip_002_glady", "uniequip_003_glady"], 3, 90),
    entry("char_322_lmlee", 0, ["uniequip_002_lmlee", "uniequip_003_lmlee"], 3, 90),
    entry("char_400_weedy", [0, 1], ["uniequip_002_weedy", "uniequip_003_weedy"], 3, 90),
];
const mel = entry("char_208_melan", 0, [], 1, 55);

const base = { elite: 2, trust: 100, skillLevel: 10 };
function configuration(entry, skillIndex = 0, module = null) {
    return {
        ...base, level: entry.level, potential: tables.characters[entry.id].potentialRanks.length + 1, skillIndex, module,
        ...(entry === mel ? { elite: 1, skillLevel: 7 } : {}),
    };
}

function resolve(entry, selection) {
    const operator = resolveOperator(entry.id, selection);
    const { unitDefinition } = operator.card;
    const skillId = tables.characters[entry.id].skills[selection.skillIndex].skillId;
    assert.equal(unitDefinition.id, entry.id);
    assert.equal(unitDefinition.skill.definition.id, skillId);
    return operator;
}

function battle(initialCards) {
    const tiles = Tiles.empty()
        .add(createTile({ terrain: normal.create({}), initial: {
            elevation: "LOWLAND", placement: "MELEE", passability: "ALL", walkCost: 1,
            allowsBlocking: true, siteCondition: null, collision: null,
        } }))
        .add(createTile({ terrain: normal.create({}), initial: {
            elevation: "HIGHLAND", placement: "RANGED", passability: "FLY_ONLY", walkCost: 1,
            allowsBlocking: false, siteCondition: null, collision: null,
        } }));
    return initialize({
        map: createMap(1, 2, tiles, [], []), moveMultiplier: 1, pushMultiplier: 0.5, rngState: 11,
        schedule: { waves: [], branches: {} }, lifePoints: { balance: 3, temporary: 0 },
        deployments: [{
            id: "player", costCeiling: 99,
            dp: { initial: 99, min: 0, max: 99, recoveryInterval: 30 }, slot: { limit: 9 },
            initialCards, initialEffects: [], initialUnits: [],
        }],
        initialEffects: [], initialUnits: [],
    });
}

const operators = [...roster, ...fiveStarRoster, ...sixStarRoster, mel];

test("each supported operator deploys its real card and binds each selected skill", () => {
    for (const entry of operators) {
        for (let skillIndex = 0; skillIndex < entry.skillCount; skillIndex++) {
            const selected = resolve(entry, configuration(entry, skillIndex));
            if (skillIndex !== 0) continue;
            const state = battle([selected]);
            const [hand] = cards.all(state, player(state));
            assert.deepEqual(cards.positions(state, hand.ref), entry.positions, entry.id);
            for (const tilePosition of entry.positions) {
                const deployed = cards.deploy(state, {
                    card: hand.ref, tilePosition, direction: "RIGHT", quote: null,
                });
                const [ref] = hand.ref.get(deployed).units;
                const unit = ref?.get(deployed);
                assert.equal(unit?.definition.id, entry.id);
                assert.equal(unit.skill.definition.id, selected.card.unitDefinition.skill.definition.id);
            }
        }
    }
});

test("each supported module stage constructs real operator and card definitions", () => {
    for (const entry of operators) {
        for (const id of entry.modules) {
            for (const level of [1, 2, 3]) {
                resolve(entry, configuration(entry, 0, { id, level }));
            }
        }
    }
});

test("operator content rejects real advanced modules outside its supported list", () => {
    for (const entry of operators) {
        const available = (tables.equipment.charEquip[entry.id] ?? [])
            .filter(id => tables.equipment.equipDict[id].type === "ADVANCED");
        for (const id of available.filter(id => !entry.modules.includes(id))) {
            assert.throws(() => resolveOperator(entry.id, configuration(entry, 0, { id, level: 1 })), /unsupported module/, id);
        }
    }
    const foreign = { id: "uniequip_002_mudrok", level: 1 };
    assert.throws(() => resolveOperator(mel.id, configuration(mel, 0, foreign)), /unsupported module/);
});
