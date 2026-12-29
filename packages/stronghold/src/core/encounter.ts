import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import type { BountyDefinition, Encounter, EncounterEnemy } from "./phase.js";
import type { PlayerIndex } from "./player.js";

export function validateEnemy(enemy: string, bounty: BountyDefinition | null): void {
    if (!enemy) {
        throw new RangeError("an encounter requires enemy identities");
    }
    if (bounty === null) {
        return;
    }
    if (!bounty.id || !["DEFEAT", "PERFECT"].includes(bounty.condition)) {
        throw new RangeError("invalid bounty");
    }

    assertNonnegativeSafeInteger(bounty.reward, "bounty reward");
}

export function createEncounter(enemies: Encounter["enemies"], seats: number): Encounter {
    const claimed = new Map<PlayerIndex, Set<string>>();

    for (const [player, entries] of enemies) {
        if (!Number.isSafeInteger(player) || player < 0 || player >= seats) {
            throw new RangeError("unknown encounter seat");
        }
        for (const { enemy, bounty } of entries) {
            validateEnemy(enemy, bounty);

            if (bounty === null) {
                continue;
            }

            if (
                !Number.isSafeInteger(bounty.player) ||
                bounty.player < 0 ||
                bounty.player >= seats
            ) {
                throw new RangeError("unknown bounty owner");
            }

            const ids = claimed.get(bounty.player) ?? new Set<string>();
            if (ids.has(bounty.id)) {
                throw new RangeError("duplicate bounty for one player");
            }

            claimed.set(bounty.player, ids.add(bounty.id));
        }
    }

    return { enemies, selections: [] };
}

export function bountyIds(encounter: Encounter, player: PlayerIndex): Set<string> {
    const ids = new Set<string>();

    for (const entries of encounter.enemies.values()) {
        for (const { bounty } of entries) {
            if (bounty?.player === player) {
                ids.add(bounty.id);
            }
        }
    }

    return ids;
}

export function addEnemies(
    encounter: Encounter,
    player: PlayerIndex,
    entries: readonly EncounterEnemy[],
): Encounter {
    const own = encounter.enemies.get(player) ?? [];
    const enemies = new Map(encounter.enemies).set(player, [...own, ...entries]);

    return { ...encounter, enemies };
}
