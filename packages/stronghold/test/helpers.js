import { create as createCard } from "arkbattle/content/operators/common/card.js";
import { operatorPlacement } from "arkbattle/content/operators/common/unit.js";
import { normal as normalSite } from "arkbattle/content/terrain/condition.js";
import { normal as normalTerrain } from "arkbattle/content/terrain/definition.js";
import { initialCard } from "arkbattle/core/battle/index.js";
import { create as createMap } from "arkbattle/core/battlefield/map/map.js";
import { create as createTile } from "arkbattle/core/battlefield/map/tile.js";
import { Tiles } from "arkbattle/core/battlefield/map/tiles.js";
import { create as createBattlefield } from "arkbattle/core/battlefield/state.js";
import { Hooks } from "arkbattle/core/hook.js";
import { applyInput, startMatch } from "arkbattle-stronghold";
import { czernyLoadouts, shopLevels } from "arkbattle-stronghold/content";
import { shop } from "arkbattle-stronghold/core";

function resolveOperator(id) {
    const card = initialCard({
        definition: createCard({ cost: 0, redeployTime: 0 }),
        unitDefinition: {
            id,
            hooks: Hooks.empty(),
            occupancy: { slot: "OCCUPANT" },
            deployable: {
                placement: "MELEE",
                placementRestrictions: [
                    { id: "placement", group: null, value: operatorPlacement("MELEE") },
                ],
                retreatRestrictions: [],
                refund: null,
            },
        },
    });
    return { card, associatedCards: [], effects: [] };
}

export function tile(placement, elevation, siteCondition = normalSite) {
    return createTile({
        terrain: normalTerrain.create({}),
        initial: {
            placement,
            elevation,
            passability: "ALL",
            walkCost: 1,
            allowsBlocking: true,
            collision: null,
            siteCondition,
        },
    });
}

const low = tile("MELEE", "LOWLAND");
const map = createMap(
    10,
    10,
    Array.from({ length: 100 }).reduce((tiles) => tiles.add(low), Tiles.empty()),
    [],
    [],
);

export function configuration(overrides = {}) {
    return {
        elite: 2,
        level: 1,
        skillLevel: 4,
        potential: 1,
        trust: 0,
        skillIndex: 1,
        module: null,
        ...overrides,
    };
}

function form(id, overrides) {
    return {
        id,
        sellPrice: overrides.sellPrice ?? 1,
        equipmentSlots: overrides.equipmentSlots ?? 2,
        garrisons: overrides.garrisons ?? [],
        summons: overrides.summons ?? [],
    };
}

export function operator(id, overrides = {}) {
    const { tier = 1, covenants = [], golden = {} } = overrides;
    return {
        type: "OPERATOR",
        tier,
        covenants,
        forms: { NORMAL: form(id, overrides), GOLDEN: form(golden.id ?? `${id}-golden`, golden) },
    };
}

export function equipment(id, overrides = {}) {
    const { tier = 1, golden, ...properties } = overrides;
    const normal = { id, usage: "WEAR", ...properties };
    return {
        type: "EQUIPMENT",
        tier,
        normal,
        golden: golden ? { ...normal, ...golden } : null,
    };
}

export function normal(definition) {
    return { definition, form: definition.type === "OPERATOR" ? "NORMAL" : definition.normal };
}

export function golden(definition) {
    return { definition, form: definition.type === "OPERATOR" ? "GOLDEN" : definition.golden };
}

export function slot(definition, frozen = false) {
    return { product: normal(definition), frozen };
}

export function pool(definitions, capacity = 10) {
    return new Map(definitions.map((definition) => [definition, capacity]));
}

function defaultLoadouts(operatorPool, personalPool) {
    const loadouts = new Map();
    for (const definition of [...operatorPool.keys(), ...personalPool.keys()]) {
        loadouts.set(
            definition,
            czernyLoadouts.get(definition) ?? {
                operatorId: definition.forms.NORMAL.id,
                forms: { NORMAL: configuration(), GOLDEN: configuration({ level: 60 }) },
            },
        );
    }
    return loadouts;
}

function shopDefinition(overrides = {}) {
    return {
        levels: shopLevels,
        prices: new Map(),
        refreshPrice: 1,
        upgradeDiscount: 1,
        ...overrides,
    };
}

function covenant({ tiers, ...definition }) {
    return {
        area: "BOARD",
        milestones: [],
        rewardBasis: "TOTAL",
        rewardInterval: null,
        ...definition,
        tiers: tiers.map((tier) => ({ layers: 0, maxCount: null, ...tier })),
    };
}

function round(overrides) {
    return {
        stageId: "test",
        specialPreparation: null,
        boss: null,
        income: 0,
        enemies: new Map(),
        ...overrides,
    };
}

export function matchDefinition(overrides = {}) {
    const { rounds = [{}, {}, {}], shop, board, covenants = [], battle, ...rest } = overrides;
    return {
        resolveOperator,
        versions: { rules: "rules-test", battle: "battle-test" },
        modeId: "mode_multi_abyss",
        rounds: rounds.map(round),
        board: {
            battlefield: createBattlefield(map),
            nextUnitId: 0,
            inArea: () => true,
            benchSize: 10,
            backpackSize: 5,
            initialDeploymentLimit: 8,
            ...board,
        },
        covenants: covenants.map(covenant),
        battle: { assistStageId: "assist", ...battle },
        recipes: [],
        operatorPool: pool([]),
        equipmentPool: pool([]),
        promotionOptions: 3,
        shop: shopDefinition(shop),
        ...rest,
    };
}

export function makeMatch({
    players = 2,
    freeRefreshes = 0,
    definition = {},
    strategy = { id: "standard", initialCommand: null },
    personalPool = pool([]),
    loadouts,
    funds = 20,
} = {}) {
    const rules = matchDefinition({
        rounds: [{ income: funds }, {}, {}],
        ...definition,
    });
    const player = {
        personalPool,
        loadouts: loadouts ?? defaultLoadouts(rules.operatorPool, personalPool),
        lifePoints: 10,
        strategy,
    };
    let match = startMatch({
        matchId: "test",
        seed: 3,
        definition: rules,
        players: Array.from({ length: players }, () => player),
    });

    if (freeRefreshes) {
        for (const { ref } of match.players) {
            match = shop.grantFreeRefreshes(match, ref, freeRefreshes);
        }
    }
    return match;
}

export function buy(match, index, player = 0) {
    return applyInput(match, match.players[player].ref, {
        type: "PURCHASE",
        position: { row: "operators", index },
    });
}

export function victory({ phase: { plan } }) {
    return {
        matchId: plan.matchId,
        batchId: plan.id,
        versions: plan.versions,
        sharedObjectives: plan.sharedObjectives.map(({ id }) => ({ id, remainingLife: 0 })),
        battles: plan.battles.map(
            ({ id, participants, enemies, defenseLife, localObjectives }) => ({
                id,
                defenseLife,
                localObjectives: localObjectives.map((o) => ({ ...o, completed: true })),
                contributions: plan.sharedObjectives.map(({ id }) => ({ id, damage: 100 })),
                players: participants.map(({ player, covenants }) => ({
                    player,
                    perfect: true,
                    survived: true,
                    survivingOperators: 0,
                    continuation: null,
                    covenants:
                        plan.type === "ASSIST"
                            ? []
                            : covenants.map(({ id, permanent, temporary }) => ({
                                  id,
                                  permanent,
                                  temporary,
                              })),
                })),
                enemies: enemies.map(({ id }) => ({
                    id,
                    type: "DEFEATED",
                    defeatedBy: participants[0].player,
                })),
            }),
        ),
    };
}
