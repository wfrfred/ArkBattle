import assert from "node:assert/strict";
import { readJson } from "arkbattle/data/load.js";
import { selectEnemyData } from "arkbattle/data/enemy-database.js";
import { buildContent } from "arkbattle/build/content.js";
import { prepareLevel } from "arkbattle/build/level.js";
import { enemyFactories } from "arkbattle/content/enemies/catalog.js";
import { createSpawnResolver } from "arkbattle/content/enemies/resolver.js";
import { enemyCatalog } from "./enemy-catalog.mjs";
import { shopCatalog } from "./shop-catalog.mjs";

const deploymentLimit = 8;
const mode = "mode_multi_abyss";
const notes = {
    m05: ["未模拟风机效果"],
    m10: ["未模拟炮击和符文效果"],
};
const skipped = new Set(["trap_1112_acblzd", "trap_013_blower", "trap_196_cnnon"]);

const fieldBounds = { left: 2, width: 9, height: 5, bottom: 2 };
const bossBounds = { left: 2, width: 17, height: 6, bottom: 1 };

function preparation({ mapData }, group, { left, bottom, width }) {
    const hand = [];
    const equipment = [];
    const entrances = [];
    const pen = [];
    for (const [index, row] of mapData.map.entries()) {
        const y = mapData.map.length - 1 - index - bottom;
        for (const [col, tile] of row.entries()) {
            const { tileKey: key, blackboard } = mapData.tiles[tile];
            const x = col - left;
            if (key === "tile_start" && x >= width) entrances.push([x, y]);
            if (
                key === "tile_floor" &&
                x >= width &&
                !blackboard?.some(({ key, value }) => key === "previewNotAlloed" && value)
            ) {
                pen.push([x, y]);
            }
            if (group === "sub_03" && col >= mapData.map[0].length / 2) continue;
            if (key === "tile_achand") hand.push([x, y]);
            if (key === "tile_acbag") equipment.push([x, y]);
        }
    }
    return { group, left, bottom, hand, equipment, entrances, pen };
}

function crop(id, raw, source, { left, width, height, bottom }) {
    const { mapData, predefines } = raw;
    const tiles = [];
    const end = mapData.map.length - bottom;
    const forbidden = mapData.tiles.find((tile) => tile.tileKey === "tile_forbidden");
    const map = mapData.map.slice(end - height, end).map((row) =>
        row.slice(left, left + width).map((index) => {
            const tile = mapData.tiles[index];
            // The reserve bench is outside the battle even when it shares the portal row.
            return tiles.push(tile.tileKey === "tile_acbag" ? forbidden : tile) - 1;
        }),
    );
    assert(map.length === height && map.every((row) => row.length === width), id);
    const tokenInsts = [];
    assert(
        predefines.characterInsts.every((x) => x.hidden),
        `${id}: unexpected visible operator`,
    );
    for (const instance of predefines.tokenInsts) {
        const { col, row } = instance.position;
        const key = instance.inst.characterKey;
        if (
            col < left ||
            col >= left + width ||
            row < bottom ||
            row >= bottom + height ||
            instance.hidden ||
            skipped.has(key)
        )
            continue;
        tokenInsts.push({ ...instance, position: { col: col - left, row: row - bottom } });
    }
    return prepareLevel(
        {
            mapData: { ...mapData, map, tiles },
            predefines: { ...predefines, characterInsts: [], tokenInsts },
            options: {
                initialCost: 36,
                maxCost: 99,
                costIncreaseTime: 1,
                characterLimit: deploymentLimit,
                maxLifePoint: 3,
                moveMultiplier: 0.5,
                steeringEnabled: true,
                functionDisableMask: "NONE",
            },
        },
        { tables: source, tileDeploymentPrefabs: [] },
    );
}

async function prepareMap({ stageId, weight }, read, source, levels) {
    const id = stageId.slice(-3);
    const name = `level_${stageId}`;
    const prefix = `activities/act3autochess/${name}/${name}`;
    const single = await read(prefix + "_sub_01");
    const dual = await read(prefix + "_sub_03");
    const bossMapId = id + "_boss";
    const field = crop(id, single, source, fieldBounds);
    const bossField = crop(bossMapId, dual, source, bossBounds);
    levels.set(id, field);
    levels.set(bossMapId, bossField);
    return {
        id,
        bossMapId,
        stageId,
        preparation: preparation(single, "sub_01", fieldBounds),
        bossPreparation: preparation(dual, "sub_03", bossBounds),
        label: `战场 #${id.slice(1)}`,
        weight,
        notes: notes[id] ?? [],
    };
}

function template(raw, id, round, slots, attr) {
    const { routes, waves } = raw;
    const wave = waves[0];
    const fragment = wave.fragments[0];
    assert(
        waves.length === 1 &&
            wave.fragments.length === 1 &&
            wave.preDelay === 0 &&
            fragment.preDelay === 0,
        `${id}: unexpected wave structure`,
    );
    const actions = fragment.actions.map((action, index) => {
        const { key: enemyId, routeIndex, count, interval, preDelay: time } = action;
        const context = `${id} action ${index} (${enemyId})`;
        assert(
            action.actionType === "SPAWN" &&
                action.randomType === "ALWAYS" &&
                Number.isSafeInteger(count) &&
                count > 0 &&
                Number.isFinite(time) &&
                time >= 0 &&
                Number.isFinite(interval) &&
                interval >= 0,
            `${context}: invalid spawn`,
        );
        const slot = slots.get(enemyId) ?? null;
        assert(slot || enemyId === "enemy_1007_slime", `${context}: unknown fixed enemy`);
        assert(typeof attr[enemyId]?.isFlyEnemy === "boolean", `${context}: missing movement type`);
        assert.equal(
            routes[routeIndex]?.motionMode,
            attr[enemyId].isFlyEnemy ? "FLY" : "WALK",
            context,
        );
        return { enemyId, slot, routeIndex, count, interval, time };
    });
    return { id, round, routes, actions };
}

function parameters(database, ids, attr, c) {
    const power = {},
        factors = {};
    const coefficients = {
        atk: c.enemyAtkFactor,
        maxHp: c.enemyMaxHpFactor,
        def: c.enemyDefFactor,
        magicResistance: c.enemyMagicResistanceFactor,
    };
    assert.deepEqual(
        [c.minReplacedEnemyCount, c.maxReplacedEnemyCount],
        [1, 5],
        "replacement bounds",
    );
    const F = Math.fround;
    for (const id of ids) {
        assert.equal(attr[id]?.level, 0, `${id}: expected preset level 0`);
        const { attributes } = selectEnemyData(database.get(id), 0);
        let value = 0;
        for (const [key, scale] of Object.entries(coefficients)) {
            value = F(value + F((attributes[key] ?? 0) * scale));
        }
        assert(Number.isFinite(value) && value > 0, `${id}: invalid power`);
        power[id] = attr[id].attrPower ?? value;
        const b = attr[id].enemyBattleEffectivenessFactor;
        factors[id] = Number.isFinite(b) && b > 0 ? b : 1;
    }
    return { power, factors };
}

const machineBranches = ["acfnca", "left_acfncb", "right_acfncb"];
const encounters = new Map([
    ["enemy_2124_dyjsfg", { note: "矩兽受阻时会立即发动范围攻击。" }],
    ["enemy_1521_dslily", { note: "首领会在中央区域召唤子代。", branches: ["dslily_dstnta"] }],
    [
        "enemy_9013_acstmk",
        {
            note: "击落刺胄之弹可阻止落点范围内的晕眩。",
            branches: ["boss_summon_enemy"],
            summons: ["enemy_9016_acstmr"],
        },
    ],
    [
        "enemy_9013_acstmk_2",
        {
            note: "剑与锤会飞向攻击力最低的干员，可在飞行途中击落。",
            branches: [
                "boss_summon_enemy",
                "left_hand_blink",
                "right_hand_blink",
                "left_hand_origin",
                "right_hand_origin",
            ],
            summons: ["enemy_9016_acstmr"],
        },
    ],
    ["enemy_9017_achunt", { note: "铳连续攻击同一目标时攻速逐步提升。" }],
    ["enemy_9017_achunt_2", { note: "三种碎铳之簧分别携带法术盾、元素盾和频次盾。" }],
    [
        "enemy_9021_acduml",
        { note: "首领生命降至一半以下后会加快召唤余音。", branches: ["summon_enemy"] },
    ],
    ["enemy_9021_acduml_2", { note: "管与弦会召唤不同形态的余音。", branches: ["summon_enemy"] }],
    [
        "enemy_9029_acfnc",
        { note: "首领半血后召唤冲击之械，削弱来自两翼的伤害。", branches: machineBranches },
    ],
    [
        "enemy_9029_acfnc_2",
        { note: "攻击落地的冲击之械，将其推回首领身边可解除连线。", branches: machineBranches },
    ],
    [
        "enemy_9032_aclionk",
        {
            note: "首领投放的装备可由干员拾取。",
            summons: [
                "enemy_10028_vtswd",
                "enemy_10029_vtshld",
                "enemy_10030_vtwand",
                "trap_185_vtlntw",
            ],
        },
    ],
    ["enemy_9033_acdeer", { note: "首领按列攻击，半血后攻击列数增加。" }],
    [
        "enemy_9035_acspider",
        { note: "击破淤困之茧可以解救被缚干员。", summons: ["enemy_9036_acweb"] },
    ],
    [
        "enemy_9035_acspider_2",
        {
            note: "击破淤困之茧可以解救被缚干员，酸雨会覆盖一侧战场并降低攻速。",
            summons: ["enemy_9036_acweb"],
        },
    ],
    ["enemy_9037_aceel", { note: "阻挡会破坏护盾并强化首领的下一击。" }],
    ["enemy_9037_aceel_2", { note: "强化的鳍会连锁攻击，聚集站位容易遭受落雷。" }],
]);

export function enemySummons(database, enemyLevels) {
    const summons = {};
    for (const [id, levels] of enemyLevels) {
        const children = new Set(encounters.get(id)?.summons);
        // Track nested lookups per parent, since variants share a build module.
        const resolve = createSpawnResolver(
            {
                get(key) {
                    if (key !== id) children.add(key);
                    return database.get(key);
                },
            },
            enemyFactories.get(id),
        );
        for (const level of levels) resolve({ id, level, overwrittenData: null });
        if (children.size) summons[id] = [...children];
    }
    return summons;
}

function prepareBoss(raw, { id, round, enemyId, maxHp, label }, encounter, database) {
    assert(Number.isSafeInteger(maxHp) && maxHp > 0);
    const boss = raw.enemyDbRefs.find((ref) => ref.id === enemyId);
    boss.overwrittenData ??= {};
    boss.overwrittenData.attributes ??= {};
    boss.overwrittenData.attributes.maxHp = { m_defined: true, m_value: maxHp };
    const [wave] = raw.waves;
    const [fragment] = wave.fragments;
    assert(raw.waves.length === 1 && wave.fragments.length === 1);
    assert(wave.preDelay === 0 && fragment.preDelay === 0);
    function spawn(action, id, routeOffset) {
        // The boss template's local pack supplies companions together, outside wave selection.
        if (action.randomSpawnGroupKey === "local") {
            action.randomSpawnGroupKey = null;
            action.randomSpawnGroupPackKey = null;
        }
        assert(action.actionType === "SPAWN" && !action.randomSpawnGroupKey);
        const { key, routeIndex, count, interval, preDelay } = action;
        const { level, overwrittenData } = raw.enemyDbRefs.find((ref) => ref.id === key);
        const { fields } = selectEnemyData(database.get(key), level, overwrittenData);
        const route = (routeOffset === 0 ? raw.routes : raw.extraRoutes)[routeIndex];
        route.motionMode = fields.motion ?? route.motionMode;
        if (key === "enemy_9014_acstma" || key === "enemy_9015_acstmb") {
            // Docked hands only acquire a destination when launched.
            route.endPosition = null;
        }
        return {
            id,
            enemyId: key,
            level,
            count,
            interval,
            time: preDelay,
            routeIndex: routeOffset + routeIndex,
        };
    }
    const rows = fragment.actions.map((action, index) => spawn(action, index, 0));
    const branches = [...(encounter.branches ?? [])];
    const pair = raw.branches.boss_battle_multi_player;
    if (pair) {
        branches.push("boss_battle_multi_player");
        const [phase] = pair.phases;
        const [action] = phase.actions;
        assert(
            pair.phases.length === 1 &&
                phase.preDelay === 0 &&
                phase.actions.length === 1 &&
                action.key === enemyId,
        );
        rows.push(spawn(action, rows.length, raw.routes.length));
    }
    const branchEnemies = branches.flatMap((name) =>
        raw.branches[name].phases.flatMap((phase) =>
            phase.actions
                .filter((action) => action.actionType === "SPAWN")
                .map((action) => action.key),
        ),
    );
    const devices = raw.predefines.tokenInsts.filter((item) => item.hidden);
    return {
        id,
        label,
        round,
        enemyId,
        maxHp,
        rows,
        branches,
        branchEnemyIds: [...new Set(branchEnemies)],
        devices: devices.map((item) => item.inst.characterKey),
        notes: [encounter.note + "小怪经传送口换边。"],
    };
}

export async function prepareSandbox(excel, source, database) {
    const activity = await readJson(new URL("activity_table.json", excel));
    const season = activity.activity?.AUTOCHESS?.act3autochess?.V3_1_1;
    assert(season?.battleDataDict?.[mode], `missing act3autochess V3_1_1 ${mode}`);
    const { randomEnemyAttributeDict: attr, constData: c } = activity.autoChessData;
    const levels = new Map();
    const read = (path) => readJson(new URL(`../levels/${path.toLowerCase()}.json`, excel));
    const stages = Object.values(season.stageDatasDict).filter((stage) =>
        stage.mode.includes(mode),
    );
    const maps = [];
    for (const stage of stages) {
        maps.push(await prepareMap(stage, read, source, levels));
    }
    const slots = new Map();
    for (const type of ["Normal", "Elite", "Special"]) {
        for (const suffix of ["", "Fly"]) {
            const id = c[`templateEnemy${type}${suffix}`];
            assert.equal(attr[id]?.isFlyEnemy, suffix === "Fly", id);
            slots.set(id, type.toLowerCase());
        }
    }
    assert.equal(slots.size, 6, "distinct template slots");
    const rounds = season.battleDataDict[mode];
    const bosses = [];
    for (const round of [14, 15]) {
        for (const { bossId: id, levelId } of rounds[round]) {
            const { enemyId } = activity.autoChessData.bossInfoDict[id];
            const encounter = encounters.get(enemyId);
            if (!encounter) continue;
            const raw = await read(levelId);
            const maxHp = season.bossInfoDict[id].bloodDataDict[mode];
            const label = selectEnemyData(database.get(enemyId), 0).fields.name;
            bosses.push(
                prepareBoss(raw, { id, round, enemyId, maxHp, label }, encounter, database),
            );
            levels.set(id, prepareLevel(raw, { tables: source, tileDeploymentPrefabs: [] }));
        }
    }
    const raw = await Promise.all(
        Array.from({ length: 13 }, (_, index) => {
            const entries = rounds[index + 1];
            assert(entries?.length === 1 && !entries[0].bossId, `unexpected round ${index + 1}`);
            return read(entries[0].levelId);
        }),
    );
    const templates = raw.map((level, i) => {
        const id = rounds[i + 1][0].levelId.split("_").at(-1);
        return template(level, id, i + 1, slots, attr);
    });
    const required = new Set(
        templates.flatMap((t) => t.actions.filter((a) => !a.slot).map((a) => a.enemyId)),
    );
    const groups = Object.values(season.specialEnemyInfoDict)
        .filter((x) => x.randomWeight > 0)
        .map((x) => {
            const {
                specialEnemyKey: id,
                randomWeight: weight,
                isInFirstHalf: firstHalf,
                attachedNormalEnemyKeys: normal,
                attachedEliteEnemyKeys: elite,
            } = x;
            const fly = attr[id]?.isFlyEnemy;
            assert(
                typeof fly === "boolean" &&
                    typeof firstHalf === "boolean" &&
                    normal.length &&
                    elite.length,
                id,
            );
            for (const key of [id, ...normal, ...elite]) {
                assert.equal(attr[key]?.isFlyEnemy, fly, `${id}: incompatible member ${key}`);
                required.add(key);
            }
            assert(database.has(id), `${id}: missing group enemy record`);
            const label = selectEnemyData(database.get(id), 0).fields.name + "队";
            return { id, label, weight, firstHalf, normal, elite, fly };
        });
    assert.equal(new Set(groups.map((x) => x.id)).size, groups.length, "duplicate enemy group");
    const build = await buildContent({ tables: source, database, levels });
    const data = {
        deploymentLimit,
        contentVersion: build.version,
        version: "act3autochess/V3_1_1/mode_multi_abyss",
        maps,
        bosses,
        summons: enemySummons(database, build.enemyLevels),
        templates,
        groups,
        ...enemyCatalog(database, build.enemyLevels, attr, required),
        ...parameters(database, new Set([...required, ...slots.keys()]), attr, c),
    };
    return { data, build, shop: shopCatalog(season, mode, build.operatorModules) };
}
