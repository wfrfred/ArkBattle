import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../core/battle/resource/hp/damage/index.js";
import { ENEMY_COMBAT } from "../combat.js";
import { ATTACK_BEHAVIOR } from "../../../core/effects/abnormal/index.js";
import { selectBlocker } from "../targeting.js";
import { hatred, rangeDamageCandidates } from "../../common/targeting.js";
import {
    create as createAttack,
    faceTarget,
    type Attack as BaseAttack,
} from "../../common/actions/attack.js";
import * as units from "../../../core/unit/index.js";
import { perSecondToPerTick } from "../../../core/tick.js";
import * as projectiles from "../../../core/projectile/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";

import { hasVitality, isAlive, living } from "../../../core/unit/capability/vitality/index.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import type { Classification } from "../../../core/unit/capability/classification/index.js";
import { topK } from "../../../core/common/collection/order.js";
import { arrowApplyWay, createArrow } from "./projectile.js";

export type Host = Classification & Blockable & Offense;

export type Attack = BaseAttack<object, object, Host>;

export function createMelee(): Attack {
    return createAttack<Host>({
        id: "melee",
        tags: [ATTACK_BEHAVIOR, ENEMY_COMBAT],
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: 1,
        },
        applyWay: "MELEE",
        select: selectBlocker,
        output: (battle, host, self) => {
            const receiver = self.state.targets[0].get(battle);
            if (receiver === undefined || !living(receiver)) {
                return battle;
            }

            const source = host.get(battle)!;
            const request = createRequest({
                source: host,
                target: units.ref(receiver),
                applyWay: "MELEE",
                parameters: { type: "PHYSICAL", attack: { power: resolveAttack(battle, source) } },
            });

            return applyDamage(request, calculateDamage(battle, request, null), null).state;
        },
    });
}

export function createRanged(rangeRadius: number): Attack {
    const projectile = createArrow();

    return createAttack<Host>({
        id: "ranged",
        tags: [ATTACK_BEHAVIOR],
        applyWay: arrowApplyWay,
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "ATTACK_SPEED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 16 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select(battle, source) {
            const self = source.get(battle);
            if (self === undefined) {
                return { state: battle, value: [] };
            }

            const candidates = rangeDamageCandidates(battle, self, {
                origin: self.position,
                range: [{ type: "CIRCLE", offset: [0, 0], radius: rangeRadius }],
                layers: ["GROUND"],
                categories: ["DEFAULT"],
            });

            return {
                state: battle,
                value: topK(candidates, 1, hatred(battle)).map(units.ref),
            };
        },
        output: (state, host, self) => {
            const source = host.get(state);
            const target = self.state.targets[0].get(state);
            if (
                source === undefined ||
                target?.lifecycle !== "ACTIVE" ||
                !hasVitality(target) ||
                !isAlive(target)
            ) {
                return state;
            }

            const initialized = projectiles.initialize(state, {
                definition: projectile,
                side: source.definition.classification.side,
                position: source.position,
                state: {
                    source: units.ref(source),
                    target: units.ref(target),
                    destination: target.position,
                    cachedAtk: resolveAttack(state, source),
                    speedPerTick: perSecondToPerTick(10),
                    elapsedTicks: 0,
                    hitAttempted: false,
                    launchedAtTick: state.tick,
                },
            });

            return projectiles.add(initialized.state, initialized.value);
        },
    });
}
