import assert from "node:assert/strict";
import { readJson } from "arkbattle/data/load.js";
import { selectEnemyData } from "arkbattle/data/enemy-database.js";
import { buildContent } from "arkbattle/build/content.js";
import { prepareLevel } from "arkbattle/build/level.js";
import { enemyCatalog } from "./enemy-catalog.mjs";

const deploymentLimit = 8;
const mode = "mode_multi_abyss";
const notes = {
    m05: ["未模拟风机效果"],
    m10: ["未模拟炮击和符文效果"],
};
const skipped = new Set(["trap_1112_acblzd", "trap_013_blower", "trap_196_cnnon"]);

function crop({ stageId, weight }, raw, source, levels) {
    const id = stageId.slice(-3);
    const { mapData, predefines } = raw;
    assert.equal(mapData.map.length, 7, id);
    const tiles = [];
    const map = mapData.map.slice(0, 5).map((row) => {
        assert.equal(row.length, 20, id);
        return row.slice(2, 11).map((index) => tiles.push(mapData.tiles[index]) - 1);
    });
    const tokenInsts = [];
    assert(
        predefines.characterInsts.every((x) => x.hidden),
        `${id}: unexpected visible operator`,
    );
    for (const instance of predefines.tokenInsts) {
        const { col, row } = instance.position;
        const key = instance.inst.characterKey;
        if (col < 2 || col > 10 || row < 2 || row > 6 || instance.hidden || skipped.has(key))
            continue;
        tokenInsts.push({ ...instance, position: { col: col - 2, row: row - 2 } });
    }
    const level = prepareLevel(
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
    levels.set(id, level);
    return {
        id,
        stageId,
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
    const sublevels = await Promise.all(
        stages.map(({ stageId }) => {
            const name = `level_${stageId}`;
            return read(`activities/act3autochess/${name}/${name}_sub_01`);
        }),
    );
    const maps = stages.map((stage, i) => crop(stage, sublevels[i], source, levels));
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
        templates,
        groups,
        enemies: enemyCatalog(database, build.enemyLevels, attr, required),
        ...parameters(database, new Set([...required, ...slots.keys()]), attr, c),
    };
    return { data, build };
}
