import type { State as BattleState } from "../../../../core/battle/index.js";
import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { ref, removing, type Departure } from "../../../../core/unit/index.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { actionAttributes } from "../../../common/capabilities.js";
import type { HitCountDefinition } from "../../../common/effects/hit-count.js";
import { isFalling } from "../../../terrain/controller.js";
import { createBlockerAttack, type MeleeTiming } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import {
    assertPrefab,
    readActionAttributes,
    readBaseParameters,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { origin, scatter, summon, type Lookup } from "../../common/summon.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createCompanion, readCompanion } from "./companion.js";

export type Waregeist = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<Waregeist>;

export function readWaregeist(
    data: EnemyData,
    lookup: Lookup,
    childId: string,
    life: HitCountDefinition,
) {
    assertPrefab(data.fields, data.id);
    const board = readTalentBlackboard(data);
    const key = board.find((entry) => entry.key === "DeadSpawn.enemy_key")?.valueStr;
    if (key !== childId) {
        throw new TypeError(`expected waregeist companion ${childId}, got ${String(key)}`);
    }

    const count = value(board, "DeadSpawn.cnt");
    assertPositiveSafeInteger(count, "waregeist companion count");
    const child = lookup(key);
    const definition = createCompanion(readCompanion(child, key), life);

    return {
        id: data.id,
        ...readBaseParameters(data),
        ...readActionAttributes(data.attributes),
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
        count,
        companion: summon(child, definition, "WAVE"),
    };
}

type Parameters = ReturnType<typeof readWaregeist>;

export function releaseCompanions(
    battle: BattleState,
    departure: Departure,
    companion: Parameters["companion"],
    count: number,
): BattleState {
    if (departure.reason !== "DEATH" || isFalling(battle, ref(departure.unit))) {
        return battle;
    }

    return scatter(battle, origin(departure.unit), companion, count, 0.5, secondsToTicks(0.7));
}

export function deathSpawn({ companion, count }: Parameters) {
    return Hooks.empty().set(removing, {
        id: "waregeist/death-spawn",
        priority: 0,
        invoke: (battle, departure) => ({
            state: releaseCompanions(battle, departure, companion, count),
            value: undefined,
        }),
    });
}

export function body(
    parameters: Parameters,
    hooks: Hooks,
): Omit<Waregeist["definition"], "action"> {
    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(hooks),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
    };
}

export function meleeWaregeist(
    parameters: Parameters,
    timing: MeleeTiming,
): Waregeist["definition"] {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", timing);

    return {
        ...body(parameters, deathSpawn(parameters)),
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack],
        },
    };
}
