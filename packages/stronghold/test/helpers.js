import { createMatchState, purchase, quotePurchase } from "arkbattle-stronghold/core";

export function operator(id, overrides = {}) {
    return {
        id,
        normalId: id,
        tier: 1,
        isGolden: false,
        operatorId: id,
        configuration: {
            elite: 2,
            level: 1,
            skillLevel: 4,
            potential: 1,
            trust: 0,
            skillIndex: 1,
            module: null,
        },
        sellPrice: 1,
        equipmentSlots: 2,
        covenants: [],
        promotion: null,
        ...overrides,
    };
}

export function offer(definition, price = 0) {
    const type = "operatorId" in definition ? "OPERATOR" : "EQUIPMENT";
    return { product: { type, definition }, price, frozen: false };
}

export function makeMatch({
    players = 2,
    slots = [],
    definition = {},
    strategy = { id: "standard", command: null },
    roster = slots.flatMap((entry) =>
        entry?.product.type === "OPERATOR" ? [entry.product.definition] : [],
    ),
    funds = 20,
    rounds = 3,
} = {}) {
    const player = {
        roster: new Map(roster.map((chess) => [chess.id, chess])),
        lifePoints: 10,
        funds,
        strategy,
        shop: {
            level: 1,
            upgradePrice: 5,
            refreshPrice: 1,
            freeRefreshes: 0,
            specialRefreshes: 0,
            slots,
        },
    };
    return createMatchState({
        definition: {
            matchId: "test",
            versions: { rules: "rules-test", battle: "battle-test" },
            modeId: "mode_multi_abyss",
            stageId: "test",
            rounds: Array.from({ length: rounds }, () => ({
                specialPreparation: false,
                bossId: null,
            })),
            enemyTypes: [],
            covenants: new Set(),
            benchSize: 10,
            equipmentSlots: 5,
            initialDeploymentLimit: 8,
            ...definition,
        },
        players: Array.from({ length: players }, () => player),
        encounter: { enemies: new Map() },
        selection: null,
        seed: 3,
    });
}

export function buy(match, slot, player = 0) {
    const quote = quotePurchase(match, player, slot);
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
                end: "VICTORY",
                defenseLife,
                localObjectives: localObjectives.map((o) => ({ ...o, completed: true })),
                contributions: plan.sharedObjectives.map(({ id }) => ({ id, damage: 100 })),
                players: participants.map(({ player, covenants }) => ({
                    player,
                    perfect: true,
                    survived: true,
                    covenants:
                        plan.type === "ASSIST"
                            ? []
                            : covenants.map(({ id, permanent, temporary }) => ({
                                  id,
                                  permanent,
                                  temporary,
                              })),
                })),
                enemies: enemies.map(({ id, player }) => ({
                    id,
                    player,
                    defeatedBy: participants[0].player,
                    lifeLoss: 0,
                })),
            }),
        ),
    };
}
