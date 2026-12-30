import { normal as normalSite } from "arkbattle/content/terrain/condition.js";
import { normal as normalTerrain } from "arkbattle/content/terrain/definition.js";
import { create as createMap } from "arkbattle/core/battlefield/map/map.js";
import { create as createTile } from "arkbattle/core/battlefield/map/tile.js";
import { Tiles } from "arkbattle/core/battlefield/map/tiles.js";
import { create as createBattlefield } from "arkbattle/core/battlefield/state.js";
import { applyInput, startMatch } from "arkbattle-stronghold";
import { shop } from "arkbattle-stronghold/core";

const placement = {
    position: "ALL",
    slot: "OCCUPANT",
    deploymentCost: 1,
    allowsSiteCondition: (condition) => condition === normalSite,
};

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

export function garrison(id, overrides = {}) {
    return { id, location: "BOARD", ...overrides };
}

export function effect(id, overrides = {}) {
    return { id, battle: null, ...overrides };
}

export function chessEffect(id, overrides = {}) {
    return {
        ...effect(id),
        inheritOnPromotion: false,
        garrison: null,
        covenant: null,
        ...overrides,
    };
}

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
        placement: { ...placement, ...overrides.placement },
        garrisons: (overrides.garrisons ?? []).map((item) => garrison(item.id, item)),
        summons: (overrides.summons ?? []).map((item) => ({
            range: null,
            ...item,
            placement: { ...placement, ...item.placement },
        })),
    };
}

export function operator(id, overrides = {}) {
    const { tier = 1, operatorId = id, covenants = [], golden } = overrides;
    return {
        type: "OPERATOR",
        operatorId,
        tier,
        covenants,
        normal: form(id, overrides),
        golden: golden
            ? { ...form(golden.id, golden), requiredCopies: golden.requiredCopies }
            : null,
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
    return { definition, form: definition.normal };
}

export function golden(definition) {
    return { definition, form: definition.golden };
}

export function slot(definition, frozen = false) {
    return { product: normal(definition), frozen };
}

export function notify(id, invoke, accepts) {
    return {
        id,
        priority: 0,
        accepts,
        invoke: (match, context) => ({ state: invoke(match, context), value: undefined }),
    };
}

export function pool(definitions, capacity = 10) {
    return new Map(definitions.map((definition) => [definition, capacity]));
}

function defaultLoadouts(operatorPool, personalPool) {
    const loadouts = new Map();
    for (const source of [operatorPool, personalPool]) {
        for (const { normal, golden } of source.keys()) {
            loadouts.set(normal, configuration());
            if (golden) {
                loadouts.set(golden, configuration());
            }
        }
    }
    return loadouts;
}

export function shopDefinition(overrides = {}) {
    return {
        levels: [{ operatorSlots: 0, equipmentSlots: 0, upgradePrice: null }],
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
    matchId = "test",
    seed = 3,
    players = 2,
    shop: { level = 1, operators = [], equipment = [], freeRefreshes = 0 } = {},
    definition = {},
    strategy = { id: "standard", initialCommand: null },
    personalPool = pool([]),
    loadouts,
    funds = 20,
    rounds = 3,
} = {}) {
    const schedule = definition.rounds ?? Array.from({ length: rounds }, () => ({}));
    const rules = matchDefinition({
        operatorPool: pool(
            operators
                .filter(Boolean)
                .map(({ product }) => product.definition)
                .filter((unit) => !personalPool.has(unit)),
        ),
        equipmentPool: pool(equipment.filter(Boolean).map(({ product }) => product.definition)),
        ...definition,
        rounds: schedule.map((round, index) => (index === 0 ? { income: funds, ...round } : round)),
        shop: {
            levels: [
                {
                    operatorSlots: operators.length,
                    equipmentSlots: equipment.length,
                    upgradePrice: null,
                },
            ],
            prices: new Map(
                [...operators, ...equipment]
                    .filter(Boolean)
                    .map(({ product }) => [product.definition, 0]),
            ),
            ...definition.shop,
        },
    });
    const player = {
        personalPool,
        loadouts: loadouts ?? defaultLoadouts(rules.operatorPool, personalPool),
        lifePoints: 10,
        strategy,
    };
    let match = startMatch({
        matchId,
        seed,
        definition: rules,
        players: Array.from({ length: players }, () => player),
    });

    for (const { ref } of match.players) {
        for (let i = 1; i < level; i++) {
            match = shop.upgrade(match, ref);
        }
        for (const [index, slot] of operators.entries()) {
            match = shop.setSlot(match, ref, { row: "operators", index }, slot);
        }
        for (const [index, slot] of equipment.entries()) {
            match = shop.setSlot(match, ref, { row: "equipment", index }, slot);
        }
        match = shop.grantFreeRefreshes(match, ref, freeRefreshes);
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
