import { createMatchState, purchase, quotePurchase, startMatch } from "arkbattle-stronghold/core";

const placement = { position: "ALL", slot: "OCCUPANT", deploymentCost: 1 };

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

export function operator(id, overrides = {}) {
    return {
        id,
        normalId: id,
        tier: 1,
        isGolden: false,
        operatorId: id,
        sellPrice: 1,
        equipmentSlots: 2,
        covenants: [],
        promotion: null,
        ...overrides,
        placement: { ...placement, ...overrides.placement },
        garrisons: (overrides.garrisons ?? []).map((item) => garrison(item.id, item)),
        summons: (overrides.summons ?? []).map((item) => ({
            range: null,
            ...item,
            placement: { ...placement, ...item.placement },
        })),
    };
}

export function equipment(id, overrides = {}) {
    return { id, tier: 1, usage: "WEAR", upgrade: null, ...overrides };
}

export function offer(definition, price = 0) {
    const type = "operatorId" in definition ? "OPERATOR" : "EQUIPMENT";
    return { product: { type, definition }, price, frozen: false };
}

export function pool(definitions, capacity = 10) {
    return {
        entries: new Map(
            definitions.map((definition) => [definition.id, { definition, capacity }]),
        ),
    };
}

function defaultLoadouts(operatorPool, personalPool) {
    const loadouts = new Map();
    for (const source of [operatorPool, personalPool]) {
        for (const { definition } of source.entries.values()) {
            loadouts.set(definition.id, configuration());
            if (definition.promotion) {
                loadouts.set(definition.promotion.target.id, configuration());
            }
        }
    }
    return loadouts;
}

export function shopDefinition(overrides = {}) {
    return {
        levels: [{ operatorSlots: 0, equipmentSlots: 0, upgradePrice: null }],
        operatorPrices: new Map(),
        equipmentPrices: new Map(),
        refreshPrice: 1,
        upgradeDiscount: 1,
        stockOnUpgrade: false,
        retainFrozenOnRefresh: false,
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
        benchSize: 10,
        equipmentSlots: 5,
        initialDeploymentLimit: 8,
        board: {
            rows: 10,
            columns: 10,
            tile: () => ({
                placement: "MELEE",
                elevation: "LOWLAND",
                passability: "ALL",
                siteCondition: null,
            }),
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

function input(
    {
        matchId = "test",
        seed = 3,
        players = 2,
        shop = {},
        definition = {},
        strategy = { id: "standard", initialCommand: null },
        personalPool = pool([]),
        loadouts,
        funds = 20,
        rounds = 3,
    },
    income,
) {
    const { level = 1, operators = [], equipment = [] } = shop;
    const rules = matchDefinition({
        rounds: Array.from({ length: rounds }, () => ({ income })),
        operatorPool: pool(
            operators
                .filter(Boolean)
                .map(({ product }) => product.definition)
                .filter((unit) => !unit.isGolden && !personalPool.entries.has(unit.id)),
        ),
        equipmentPool: pool(equipment.filter(Boolean).map(({ product }) => product.definition)),
        ...definition,
        shop: {
            levels: [
                {
                    operatorSlots: operators.length,
                    equipmentSlots: equipment.length,
                    upgradePrice: null,
                },
            ],
            ...definition.shop,
        },
    });
    const player = {
        personalPool,
        loadouts: loadouts ?? defaultLoadouts(rules.operatorPool, personalPool),
        lifePoints: 10,
        funds,
        strategy,
        shop: {
            level,
            upgradePrice: rules.shop.levels[level - 1]?.upgradePrice ?? null,
            freeRefreshes: 0,
            specialRefreshes: 0,
            operators,
            equipment,
            ...shop,
        },
    };
    return {
        matchId,
        seed,
        definition: rules,
        initialPlayers: Array.from({ length: players }, () => player),
    };
}

export function makeMatch(options = {}) {
    return createMatchState(input(options, 0));
}

export function opening(options = {}) {
    const { initialPlayers, ...setup } = input(options, options.funds ?? 20);
    return startMatch({
        ...setup,
        players: initialPlayers.map(({ personalPool, loadouts, lifePoints, strategy }) => ({
            personalPool,
            loadouts,
            lifePoints,
            strategy,
        })),
    });
}

export function buy(match, offerId, player = 0) {
    const quote = quotePurchase(match, player, offerId);
    return quote ? purchase(match, player, quote) : match;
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
