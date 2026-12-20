import { install } from "../../../../core/effect/index.js";
import { selfBind } from "../../../../core/effects/abnormal/index.js";
import { unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import { shiftable, type Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref } from "../../../../core/unit/index.js";
import { value } from "../../../../data/blackboard.js";
import type { EnemyData } from "../../../../data/enemy-database.js";
import { periodicMaxHpLoss } from "../../../common/effects/hp-loss.js";
import { innateImmunities, faceRouteOnEntry } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import {
    assertPrefab,
    readBaseParameters,
    readEnemyId,
    readMassLevel,
    readTalentBlackboard,
    readWalkingSpeed,
} from "../../common/parameters.js";
import { baseUnit, type Enemy } from "../../common/unit.js";

type BloodAmber = Enemy & Shiftable & Route & Presence;

export function bloodAmber(data: EnemyData): BloodAmber["definition"] {
    const id = readEnemyId(data.id, ["enemy_1367_dseed"]);
    assertPrefab(data.fields, id);
    const parameters = readBaseParameters(data);
    const ratio = value(readTalentBlackboard(data), "Passive.hp_ratio");
    const loss = {
        id: "blood-amber/loss",
        group: null,
        ...periodicMaxHpLoss(ratio, TICKS_PER_SECOND),
    };

    return {
        ...baseUnit({ ...parameters, id }),
        hooks: innateImmunities(parameters.immunities)
            .merge(faceRouteOnEntry)
            .set(entered, {
                id: "blood-amber/passive",
                priority: 0,
                invoke(battle, self) {
                    if (shiftable.hasShiftable(self) && hasVitality(self)) {
                        const host = ref(self);

                        const passive = {
                            source: host,
                            scopes: [],
                            expiration: { type: "INFINITE" },
                            enabled: true,
                            durable: true,
                            resistable: false,
                        } as const;
                        battle = install(battle, host, selfBind, passive).state;
                        battle = install(battle, host, unbalanceImmunity, passive).state;
                        battle = install(battle, host, loss, passive).state;
                    }

                    return { state: battle, value: undefined };
                },
            }),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(readWalkingSpeed(data)),
        shiftable: standardShiftable(readMassLevel(data.attributes)),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
    };
}
