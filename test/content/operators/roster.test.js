// Contract: [content](../../../docs/architecture/content.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { tables } from "../../helpers/tables.js";
import { initialize, initialCard } from "../../../dist/core/battle/index.js";
import * as cards from "../../../dist/core/battle/deployment/deck/card/index.js";
import { create as createMap } from "../../../dist/core/battlefield/map/map.js";
import { create as createTile } from "../../../dist/core/battlefield/map/tile.js";
import { Tiles } from "../../../dist/core/battlefield/map/tiles.js";
import { normal } from "../../../dist/content/terrain/definition.js";
import * as estelle from "../../../dist/content/operators/guard/centurion/estelle/parameters.js";
import * as estelleUnit from "../../../dist/content/operators/guard/centurion/estelle/unit.js";
import * as mousse from "../../../dist/content/operators/guard/arts-fighter/mousse/parameters.js";
import * as mousseUnit from "../../../dist/content/operators/guard/arts-fighter/mousse/unit.js";
import * as matterhorn from "../../../dist/content/operators/defender/protector/matterhorn/parameters.js";
import * as matterhornUnit from "../../../dist/content/operators/defender/protector/matterhorn/unit.js";
import * as indigo from "../../../dist/content/operators/caster/mystic-caster/indigo/parameters.js";
import * as indigoUnit from "../../../dist/content/operators/caster/mystic-caster/indigo/unit.js";
import * as click from "../../../dist/content/operators/caster/mech-accord-caster/click/parameters.js";
import * as clickUnit from "../../../dist/content/operators/caster/mech-accord-caster/click/unit.js";
import * as jackie from "../../../dist/content/operators/guard/fighter/jackie/parameters.js";
import * as jackieUnit from "../../../dist/content/operators/guard/fighter/jackie/unit.js";
import * as frostleaf from "../../../dist/content/operators/guard/lord/frostleaf/parameters.js";
import * as frostleafUnit from "../../../dist/content/operators/guard/lord/frostleaf/unit.js";
import * as chestnut from "../../../dist/content/operators/medic/wandering-medic/chestnut/parameters.js";
import * as chestnutUnit from "../../../dist/content/operators/medic/wandering-medic/chestnut/unit.js";
import * as earthspirit from "../../../dist/content/operators/supporter/decel-binder/earthspirit/parameters.js";
import * as earthspiritUnit from "../../../dist/content/operators/supporter/decel-binder/earthspirit/unit.js";
import * as bubble from "../../../dist/content/operators/defender/protector/bubble/parameters.js";
import * as bubbleUnit from "../../../dist/content/operators/defender/protector/bubble/unit.js";
import * as cuora from "../../../dist/content/operators/defender/protector/cuora/parameters.js";
import * as cuoraUnit from "../../../dist/content/operators/defender/protector/cuora/unit.js";
import * as gravel from "../../../dist/content/operators/specialist/executor/gravel/parameters.js";
import * as gravelUnit from "../../../dist/content/operators/specialist/executor/gravel/unit.js";
import * as cloudtrail from "../../../dist/content/operators/specialist/skyranger/cloudtrail/parameters.js";
import * as cloudtrailUnit from "../../../dist/content/operators/specialist/skyranger/cloudtrail/unit.js";
import * as podenco from "../../../dist/content/operators/supporter/decel-binder/podenco/parameters.js";
import * as podencoUnit from "../../../dist/content/operators/supporter/decel-binder/podenco/unit.js";
import * as utage from "../../../dist/content/operators/guard/soloblade/utage/parameters.js";
import * as utageUnit from "../../../dist/content/operators/guard/soloblade/utage/unit.js";
import * as ethan from "../../../dist/content/operators/specialist/ambusher/ethan/parameters.js";
import * as ethanUnit from "../../../dist/content/operators/specialist/ambusher/ethan/unit.js";
import * as roberta from "../../../dist/content/operators/supporter/artificer/roberta/parameters.js";
import * as robertaUnit from "../../../dist/content/operators/supporter/artificer/roberta/unit.js";
import * as specter from "../../../dist/content/operators/guard/centurion/specter/parameters.js";
import * as specterUnit from "../../../dist/content/operators/guard/centurion/specter/unit.js";
import * as wildMane from "../../../dist/content/operators/vanguard/charger/wild-mane/parameters.js";
import * as wildManeUnit from "../../../dist/content/operators/vanguard/charger/wild-mane/unit.js";
import * as greythroat from "../../../dist/content/operators/sniper/marksman/greythroat/parameters.js";
import * as greythroatUnit from "../../../dist/content/operators/sniper/marksman/greythroat/unit.js";
import * as varkis from "../../../dist/content/operators/guard/centurion/varkis/parameters.js";
import * as varkisUnit from "../../../dist/content/operators/guard/centurion/varkis/unit.js";
import * as quercus from "../../../dist/content/operators/supporter/abjurer/quercus/parameters.js";
import * as quercusUnit from "../../../dist/content/operators/supporter/abjurer/quercus/unit.js";
import * as bison from "../../../dist/content/operators/defender/protector/bison/parameters.js";
import * as bisonUnit from "../../../dist/content/operators/defender/protector/bison/unit.js";
import * as lappland from "../../../dist/content/operators/guard/lord/lappland/parameters.js";
import * as lapplandUnit from "../../../dist/content/operators/guard/lord/lappland/unit.js";
import * as leto from "../../../dist/content/operators/guard/lord/leto/parameters.js";
import * as letoUnit from "../../../dist/content/operators/guard/lord/leto/unit.js";
import * as meteorite from "../../../dist/content/operators/sniper/artilleryman/meteorite/parameters.js";
import * as meteoriteUnit from "../../../dist/content/operators/sniper/artilleryman/meteorite/unit.js";
import * as eyjafjalla from "../../../dist/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import * as eyjafjallaUnit from "../../../dist/content/operators/caster/core-caster/eyjafjalla/unit.js";
import * as mudrock from "../../../dist/content/operators/defender/juggernaut/mudrock/parameters.js";
import * as mudrockUnit from "../../../dist/content/operators/defender/juggernaut/mudrock/unit.js";
import * as caleido from "../../../dist/content/operators/defender/primal-protector/caleido/parameters.js";
import * as caleidoUnit from "../../../dist/content/operators/defender/primal-protector/caleido/unit.js";
import * as branch from "../../../dist/content/operators/defender/juggernaut/branch/parameters.js";
import * as branchUnit from "../../../dist/content/operators/defender/juggernaut/branch/unit.js";
import * as melantha from "../../../dist/content/operators/guard/dreadnought/melantha/parameters.js";
import * as melanthaUnit from "../../../dist/content/operators/guard/dreadnought/melantha/unit.js";

import * as bluePoison from "../../../dist/content/operators/sniper/marksman/blue-poison/parameters.js";
import * as bluePoisonUnit from "../../../dist/content/operators/sniper/marksman/blue-poison/unit.js";

import * as istina from "../../../dist/content/operators/supporter/decel-binder/istina/parameters.js";
import * as istinaUnit from "../../../dist/content/operators/supporter/decel-binder/istina/unit.js";

import * as astesia from "../../../dist/content/operators/guard/arts-fighter/astesia/parameters.js";
import * as astesiaUnit from "../../../dist/content/operators/guard/arts-fighter/astesia/unit.js";

import * as sideroca from "../../../dist/content/operators/guard/arts-fighter/sideroca/parameters.js";
import * as siderocaUnit from "../../../dist/content/operators/guard/arts-fighter/sideroca/unit.js";

import * as harold from "../../../dist/content/operators/medic/wandering-medic/harold/parameters.js";
import * as haroldUnit from "../../../dist/content/operators/medic/wandering-medic/harold/unit.js";

import * as andreana from "../../../dist/content/operators/sniper/deadeye/andreana/parameters.js";
import * as andreanaUnit from "../../../dist/content/operators/sniper/deadeye/andreana/unit.js";

import * as aosta from "../../../dist/content/operators/sniper/spreadshooter/aosta/parameters.js";
import * as aostaUnit from "../../../dist/content/operators/sniper/spreadshooter/aosta/unit.js";
import * as roseSalt from "../../../dist/content/operators/medic/multi-target-medic/rose-salt/parameters.js";
import * as roseSaltUnit from "../../../dist/content/operators/medic/multi-target-medic/rose-salt/unit.js";
import * as ripresa from "../../../dist/content/operators/caster/splash-caster/ripresa/parameters.js";
import * as ripresaUnit from "../../../dist/content/operators/caster/splash-caster/ripresa/unit.js";
import * as astgenne from "../../../dist/content/operators/caster/chain-caster/astgenne/parameters.js";
import * as astgenneUnit from "../../../dist/content/operators/caster/chain-caster/astgenne/unit.js";
import * as papyrus from "../../../dist/content/operators/medic/chain-medic/papyrus/parameters.js";
import * as papyrusUnit from "../../../dist/content/operators/medic/chain-medic/papyrus/unit.js";
import * as diamante from "../../../dist/content/operators/caster/primal-caster/diamante/parameters.js";
import * as diamanteUnit from "../../../dist/content/operators/caster/primal-caster/diamante/unit.js";
import * as missChristine from "../../../dist/content/operators/caster/primal-caster/miss-christine/parameters.js";
import * as missChristineUnit from "../../../dist/content/operators/caster/primal-caster/miss-christine/unit.js";
import * as jieyun from "../../../dist/content/operators/sniper/artilleryman/jieyun/parameters.js";
import * as jieyunUnit from "../../../dist/content/operators/sniper/artilleryman/jieyun/unit.js";
import * as greyyTheLightningbearer from "../../../dist/content/operators/sniper/flinger/greyy-the-lightningbearer/parameters.js";
import * as greyyTheLightningbearerUnit from "../../../dist/content/operators/sniper/flinger/greyy-the-lightningbearer/unit.js";
import * as tinMan from "../../../dist/content/operators/specialist/alchemist/tin-man/parameters.js";
import * as tinManUnit from "../../../dist/content/operators/specialist/alchemist/tin-man/unit.js";
import * as snowHunter from "../../../dist/content/operators/sniper/hunter/snow-hunter/parameters.js";
import * as snowHunterUnit from "../../../dist/content/operators/sniper/hunter/snow-hunter/unit.js";
import * as mitm from "../../../dist/content/operators/vanguard/tactician/mitm/parameters.js";
import * as mitmUnit from "../../../dist/content/operators/vanguard/tactician/mitm/unit.js";
import * as kichisei from "../../../dist/content/operators/sniper/spreadshooter/kichisei/parameters.js";
import * as kichiseiUnit from "../../../dist/content/operators/sniper/spreadshooter/kichisei/unit.js";
import * as fangTheFireSharpened from "../../../dist/content/operators/vanguard/charger/fang-the-fire-sharpened/parameters.js";
import * as fangTheFireSharpenedUnit from "../../../dist/content/operators/vanguard/charger/fang-the-fire-sharpened/unit.js";
import * as kjera from "../../../dist/content/operators/caster/mech-accord-caster/kjera/parameters.js";
import * as kjeraUnit from "../../../dist/content/operators/caster/mech-accord-caster/kjera/unit.js";
import * as minimalist from "../../../dist/content/operators/caster/mech-accord-caster/minimalist/parameters.js";
import * as minimalistUnit from "../../../dist/content/operators/caster/mech-accord-caster/minimalist/unit.js";
import * as swire from "../../../dist/content/operators/guard/instructor/swire/parameters.js";
import * as swireUnit from "../../../dist/content/operators/guard/instructor/swire/unit.js";
import * as olga from "../../../dist/content/operators/guard/instructor/olga/parameters.js";
import * as olgaUnit from "../../../dist/content/operators/guard/instructor/olga/unit.js";
import * as poncirus from "../../../dist/content/operators/vanguard/pioneer/poncirus/parameters.js";
import * as poncirusUnit from "../../../dist/content/operators/vanguard/pioneer/poncirus/unit.js";
import * as vulpisfoglia from "../../../dist/content/operators/vanguard/pioneer/vulpisfoglia/parameters.js";
import * as vulpisfogliaUnit from "../../../dist/content/operators/vanguard/pioneer/vulpisfoglia/unit.js";
import * as flametail from "../../../dist/content/operators/vanguard/pioneer/flametail/parameters.js";
import * as flametailUnit from "../../../dist/content/operators/vanguard/pioneer/flametail/unit.js";

// The actual coverage list belongs to this test, not to production Content.
import * as pramanix from "../../../dist/content/operators/supporter/hexer/pramanix/parameters.js";
import * as pramanixUnit from "../../../dist/content/operators/supporter/hexer/pramanix/unit.js";

import * as czerny from "../../../dist/content/operators/defender/arts-protector/czerny/parameters.js";
import * as czernyUnit from "../../../dist/content/operators/defender/arts-protector/czerny/unit.js";

import * as highmore from "../../../dist/content/operators/guard/reaper/highmore/parameters.js";
import * as highmoreUnit from "../../../dist/content/operators/guard/reaper/highmore/unit.js";

import * as ukusik from "../../../dist/content/operators/medic/chain-medic/ukusik/parameters.js";
import * as ukusikUnit from "../../../dist/content/operators/medic/chain-medic/ukusik/unit.js";

import * as aurora from "../../../dist/content/operators/defender/duelist/aurora/parameters.js";
import * as auroraUnit from "../../../dist/content/operators/defender/duelist/aurora/unit.js";

import * as underflow from "../../../dist/content/operators/defender/sentry-protector/underflow/parameters.js";
import * as underflowUnit from "../../../dist/content/operators/defender/sentry-protector/underflow/unit.js";

import * as homebound from "../../../dist/content/operators/specialist/alchemist/homebound/parameters.js";
import * as homeboundUnit from "../../../dist/content/operators/specialist/alchemist/homebound/unit.js";

import * as taraxacum from "../../../dist/content/operators/medic/watchman/taraxacum/parameters.js";
import * as taraxacumUnit from "../../../dist/content/operators/medic/watchman/taraxacum/unit.js";

import * as catherine from "../../../dist/content/operators/supporter/artificer/catherine/parameters.js";
import * as catherineUnit from "../../../dist/content/operators/supporter/artificer/catherine/unit.js";

import * as brigid from "../../../dist/content/operators/sniper/loopshooter/brigid/parameters.js";
import * as brigidUnit from "../../../dist/content/operators/sniper/loopshooter/brigid/unit.js";

import * as kazemaru from "../../../dist/content/operators/specialist/dollkeeper/kazemaru/parameters.js";
import * as kazemaruUnit from "../../../dist/content/operators/specialist/dollkeeper/kazemaru/unit.js";

function entry(parameters, unit, column, modules, skillCount = 2, level = 70) {
    return { id: parameters.operatorId, resolve: parameters.resolve, unit, column, modules, skillCount, level };
}
const roster = [
    entry(estelle, estelleUnit, 0, ["uniequip_002_estell"]),
    entry(mousse, mousseUnit, 0, ["uniequip_002_frncat"]),
    entry(matterhorn, matterhornUnit, 0, ["uniequip_002_yak"]),
    entry(indigo, indigoUnit, 1, ["uniequip_002_indigo"]),
    entry(click, clickUnit, 1, ["uniequip_002_cammou"]),
    entry(jackie, jackieUnit, 0, ["uniequip_002_jaksel"]),
    entry(frostleaf, frostleafUnit, 0, ["uniequip_002_frostl"]),
    entry(chestnut, chestnutUnit, 1, ["uniequip_002_chnut"]),
    entry(earthspirit, earthspiritUnit, 1, ["uniequip_002_skgoat"]),
    entry(bubble, bubbleUnit, 0, ["uniequip_002_bubble"]),
    entry(cuora, cuoraUnit, 0, ["uniequip_002_snakek"]),
    entry(gravel, gravelUnit, 0, ["uniequip_002_gravel"]),
    entry(cloudtrail, cloudtrailUnit, 0, []),
    entry(podenco, podencoUnit, 1, ["uniequip_002_podego"]),
    entry(utage, utageUnit, 0, ["uniequip_002_utage"]),
    entry(ethan, ethanUnit, 0, ["uniequip_002_ethan"]),
    entry(roberta, robertaUnit, 0, ["uniequip_002_robrta"]),
    entry(aurora, auroraUnit, 0, ["uniequip_002_aurora"]),
    entry(underflow, underflowUnit, 0, ["uniequip_002_udflow"]),
    entry(homebound, homeboundUnit, 1, ["uniequip_002_hbound"]),
    entry(taraxacum, taraxacumUnit, 1, []),
];
const fiveStarRoster = [
    entry(specter, specterUnit, 0, ["uniequip_002_ghost"]),
    entry(wildMane, wildManeUnit, 0, ["uniequip_002_wildmn"]),
    entry(greythroat, greythroatUnit, 1, ["uniequip_002_swllow"]),
    entry(varkis, varkisUnit, 0, ["uniequip_002_varkis"]),
    entry(quercus, quercusUnit, 1, ["uniequip_002_quercu"]),
    entry(bison, bisonUnit, 0, ["uniequip_002_bison"]),
    entry(leto, letoUnit, 0, ["uniequip_002_leto"]),
    entry(lappland, lapplandUnit, 0, ["uniequip_002_whitew"]),
    entry(meteorite, meteoriteUnit, 1, ["uniequip_002_meteo"]),
    entry(branch, branchUnit, 0, ["uniequip_002_branch"]),
    entry(caleido, caleidoUnit, 0, ["uniequip_002_caledo"]),
    entry(bluePoison, bluePoisonUnit, 1, ["uniequip_002_bluep"]),
    entry(istina, istinaUnit, 1, ["uniequip_002_glassb"]),
    entry(astesia, astesiaUnit, 0, ["uniequip_002_astesi"]),
    entry(sideroca, siderocaUnit, 0, ["uniequip_002_sidero"]),
    entry(harold, haroldUnit, 1, ["uniequip_002_harold"]),
    entry(andreana, andreanaUnit, 1, ["uniequip_002_cuttle"]),
    entry(aosta, aostaUnit, 1, ["uniequip_002_aosta"]),
    entry(roseSalt, roseSaltUnit, 1, ["uniequip_002_rosesa"]),
    entry(ripresa, ripresaUnit, 1, ["uniequip_002_liesel"]),
    entry(astgenne, astgenneUnit, 1, ["uniequip_002_halo"]),
    entry(papyrus, papyrusUnit, 1, ["uniequip_002_papyrs"]),
    entry(diamante, diamanteUnit, 1, ["uniequip_002_kaitou"]),
    entry(missChristine, missChristineUnit, 1, ["uniequip_002_christ"]),
    entry(jieyun, jieyunUnit, 1, ["uniequip_002_bdhkgt"]),
    entry(greyyTheLightningbearer, greyyTheLightningbearerUnit, 1, ["uniequip_002_greyy2"]),
    entry(tinMan, tinManUnit, 1, ["uniequip_002_tinman"]),
    entry(snowHunter, snowHunterUnit, 1, ["uniequip_002_snhunt"]),
    entry(mitm, mitmUnit, 1, ["uniequip_002_mitm"]),
    entry(kichisei, kichiseiUnit, 1, ["uniequip_002_kichi"]),
    entry(fangTheFireSharpened, fangTheFireSharpenedUnit, 0, ["uniequip_002_fang2"]),
    entry(kjera, kjeraUnit, 1, ["uniequip_002_kjera"]),
    entry(minimalist, minimalistUnit, 1, ["uniequip_002_malist"]),
    entry(swire, swireUnit, 0, ["uniequip_002_swire"]),
    entry(olga, olgaUnit, 0, ["uniequip_002_alga"]),
    entry(poncirus, poncirusUnit, 0, ["uniequip_002_buildr"]),
    entry(pramanix, pramanixUnit, 1, ["uniequip_002_slbell"]),
    entry(czerny, czernyUnit, 0, ["uniequip_002_pianst"]),
    entry(highmore, highmoreUnit, 0, ["uniequip_002_highmo"]),
    entry(ukusik, ukusikUnit, 1, ["uniequip_002_turdus"]),
    entry(catherine, catherineUnit, 0, ["uniequip_002_cathy"]),
    entry(brigid, brigidUnit, 1, ["uniequip_002_brigid"]),
    entry(kazemaru, kazemaruUnit, 0, ["uniequip_002_kazema"]),
].map(entry => ({ ...entry, level: 80 }));
const eyja = entry(eyjafjalla, eyjafjallaUnit, 1, ["uniequip_002_amgoat", "uniequip_003_amgoat"], 3, 90);
const mud = entry(mudrock, mudrockUnit, 0, ["uniequip_002_mudrok"], 3, 90);
const vulpis = entry(vulpisfoglia, vulpisfogliaUnit, 0, ["uniequip_002_vulpis", "uniequip_003_vulpis"], 3, 90);
const flame = entry(flametail, flametailUnit, 0, ["uniequip_003_flamtl", "uniequip_002_flamtl"], 3, 90);
const mel = entry(melantha, melanthaUnit, 0, [], 1, 55);

const base = { elite: 2, level: 70, potential: 6, trust: 100, skillLevel: 10 };
function configuration(entry, skillIndex = 0, module = null) {
    return {
        ...base, level: entry.level, skillIndex, module,
        ...(entry === mel ? { elite: 1, skillLevel: 7 } : {}),
    };
}

function card(entry, selection) {
    const parameters = entry.resolve(selection, tables);
    const definition = entry.unit.createCard(parameters);
    const unitDefinition = entry.unit.create(parameters);
    const skillId = tables.characters[entry.id].skills[selection.skillIndex].skillId;
    assert.equal(unitDefinition.id, entry.id);
    assert.equal(unitDefinition.skill.definition.id, skillId);
    return { parameters, definition, unitDefinition };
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
        deployment: { costCeiling: 99, dp: { initial: 99, min: 0, max: 99, recoveryInterval: 30 }, slot: { limit: 9 } },
        initialCards, initialEffects: [], initialUnits: [],
    });
}

const activationExceptions = {
    char_4016_kazema: ["CONTENT", "MANUAL"],
    char_4177_brigid: ["CONTENT", "MANUAL"],
    char_4162_cathy: ["PASSIVE", "MANUAL"],
    char_4066_highmo: ["CONTENT", "MANUAL"],
    char_488_buildr: ["AUTO", "MANUAL"],
    char_4026_vulpis: ["CONTENT", "MANUAL", "MANUAL"],
    char_420_flamtl: ["AUTO", "MANUAL", "MANUAL"],
    char_4245_alga: ["CONTENT", "MANUAL"],
    char_4054_malist: ["MANUAL", "CONTENT"],
    char_1036_fang2: ["CONTENT", "PASSIVE"],
    char_4151_tinman: ["CONTENT", "MANUAL"],
    char_4211_snhunt: ["CONTENT", "MANUAL"],
    char_4139_papyrs: ["CONTENT", "MANUAL"],
    char_135_halo: ["CONTENT", "MANUAL"],
    char_4031_liesel: ["CONTENT", "MANUAL"],
    char_4163_rosesa: ["CONTENT", "MANUAL"],
    char_129_bluep: ["CONTENT", "MANUAL"],
    char_180_amgoat: ["MANUAL", "CONTENT", "MANUAL"],
    char_311_mudrok: ["MANUAL", "AUTO", "MANUAL"],
    char_185_frncat: [null, "MANUAL"],
    char_347_jaksel: ["CONTENT", "MANUAL"],
    char_193_frostl: ["CONTENT", "MANUAL"],
    char_140_whitew: ["AUTO", "AUTO"],
    char_237_gravel: ["PASSIVE", "PASSIVE"],
    char_4165_ctrail: ["PASSIVE", "MANUAL"],
    char_337_utage: ["MANUAL", "PASSIVE"],
    char_355_ethan: [null, "MANUAL"],
    char_496_wildmn: ["PASSIVE", "MANUAL"],
    char_367_swllow: ["CONTENT", "MANUAL"],
    char_4166_varkis: ["CONTENT", "MANUAL"],
    char_4169_caledo: ["CONTENT", "MANUAL"],
    char_219_meteo: ["CONTENT", "MANUAL"],
};

const recoveryExceptions = {
    char_4016_kazema: ["ACTION", "TIME"],
    char_4177_brigid: ["ACTION", "ACTION"],
    char_4162_cathy: [null, "TIME"],
    char_4066_highmo: ["ACTION", "TIME"],
    char_4245_alga: ["ACTION", "TIME"],
    char_308_swire: ["TIME", "ACTION"],
    char_1036_fang2: ["TIME", null],
    char_4151_tinman: ["ACTION", "TIME"],
    char_4211_snhunt: ["ACTION", "TIME"],
    char_4078_bdhkgt: ["TIME", "ACTION"],
    char_129_bluep: ["ACTION", "TIME"],
    char_185_frncat: ["ACTION", "TIME"],
    char_140_whitew: ["ACTION", "ACTION"],
    char_347_jaksel: ["ACTION", "TIME"],
    char_4166_varkis: ["ACTION", "TIME"],
    char_4169_caledo: ["HIT", "TIME"],
    char_367_swllow: ["TIME", "ACTION"],
    char_219_meteo: ["ACTION", "TIME"],
    char_311_mudrok: ["TIME", "HIT", "TIME"],
    char_4207_branch: ["HIT", "TIME"],
    char_127_estell: ["TIME", "HIT"],
    char_237_gravel: [null, null],
    char_4165_ctrail: [null, "TIME"],
    char_337_utage: ["TIME", null],
    char_355_ethan: [null, "TIME"],
    char_496_wildmn: [null, "TIME"],
};

const operators = [...roster, ...fiveStarRoster, eyja, mud, vulpis, flame, mel];

test("each supported operator deploys its real card and binds each selected skill", () => {
    for (const entry of operators) {
        for (let skillIndex = 0; skillIndex < entry.skillCount; skillIndex++) {
            const selection = configuration(entry, skillIndex);
            const { parameters, definition, unitDefinition } = card(entry, selection);
            assert.equal(unitDefinition.deployable.placement, tables.characters[entry.id].position, entry.id);
            const skill = unitDefinition.skill.definition;
            const trigger = activationExceptions[entry.id] === undefined
                ? "MANUAL" : activationExceptions[entry.id][skillIndex];
            const recovery = recoveryExceptions[entry.id] === undefined
                ? "TIME" : recoveryExceptions[entry.id][skillIndex];
            assert.equal(skill.activation?.trigger ?? null, trigger, skill.id);
            assert.equal(skill.sp?.recovery.type ?? null, recovery, skill.id);
            if (skill.activation !== null) {
                const cost = tables.skills[skill.id].levels[selection.skillLevel - 1].spData.spCost;
                assert.equal(skill.activation.cost, cost, skill.id);
                assert.equal(skill.activation.requirement, cost, skill.id);
            } else if (recovery !== null) {
                // Mousse pays for her replacement attack without an activation.
                assert.equal(parameters.skill.cost, tables.skills[skill.id].levels[selection.skillLevel - 1].spData.spCost);
            }

            if (skillIndex !== 0) continue;
            const state = battle([initialCard({ definition, unitDefinition })]);
            const [hand] = cards.all(state);
            assert.equal(hand.unitDefinition.id, entry.id);
            assert.deepEqual(cards.positions(state, hand.ref), [[entry.column, 0]], entry.id);
            const deployed = cards.deploy(state, {
                card: hand.ref, tilePosition: [entry.column, 0], direction: "RIGHT",
                quote: null, restrictions: [],
            });
            const unit = deployed.value?.get(deployed.state);
            assert.equal(unit?.definition.id, entry.id);
            assert.equal(unit.skill.definition.id, skill.id);
        }
    }
});

test("each supported module stage constructs real operator and card definitions", () => {
    for (const entry of operators) {
        for (const id of entry.modules) {
            for (const level of [1, 2, 3]) {
                card(entry, configuration(entry, 0, { id, level }));
            }
        }
    }
});

test("operator content rejects real advanced modules outside its supported list", () => {
    for (const entry of operators) {
        const available = (tables.equipment.charEquip[entry.id] ?? [])
            .filter(id => tables.equipment.equipDict[id].type === "ADVANCED");
        for (const id of entry.modules) assert.ok(available.includes(id), id);
        for (const id of available.filter(id => !entry.modules.includes(id))) {
            assert.throws(() => entry.resolve(configuration(entry, 0, { id, level: 1 }), tables), /unsupported module/, id);
        }
    }
    // These two operators have no advanced module of their own.
    for (const entry of [mel, roster.find(entry => entry.id === cloudtrail.operatorId)]) {
        const id = "uniequip_002_mudrok";
        assert.throws(() => entry.resolve(configuration(entry, 0, { id, level: 1 }), tables), /unsupported module/, entry.id);
    }
});
