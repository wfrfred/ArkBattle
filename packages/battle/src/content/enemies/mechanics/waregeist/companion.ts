import { assertPositiveSafeInteger } from "../../../../core/common/assert.js";
import { install } from "../../../../core/effect/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref } from "../../../../core/unit/index.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import type { HitCountDefinition } from "../../../common/effects/hit-count.js";
import { faceRouteOnEntry, innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { baseUnit, type Enemy } from "../../common/unit.js";

export type Companion = Enemy & Shiftable & Route & Presence;

export function readCompanion(data: EnemyData, expected: string) {
    const id = readEnemyId(data.id, [expected]);
    assertPrefab(data.fields, id);
    const base = readBaseParameters(data);
    assertPositiveSafeInteger(base.maxHp, "waregeist hit count");

    return {
        id,
        ...base,
        moveSpeedPerSecond: readWalkingSpeed(data),
        massLevel: readMassLevel(data.attributes),
    };
}

export function createCompanion(
    parameters: ReturnType<typeof readCompanion>,
    life: HitCountDefinition,
): Companion["definition"] {
    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(faceRouteOnEntry)
            .set(entered, {
                id: life.id,
                priority: 0,
                invoke(battle, self) {
                    if (hasVitality(self)) {
                        const host = ref(self);
                        battle = install(battle, host, life, {
                            source: host,
                            scopes: [],
                            expiration: { type: "INFINITE" },
                            enabled: true,
                            resistable: false,
                            durable: true,
                        }).state;
                    }

                    return { state: battle, value: undefined };
                },
            }),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
    };
}
