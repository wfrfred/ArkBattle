import {
    applyDamage,
    calculateDamage,
    createRequest,
} from "../../../core/battle/resource/hp/damage/index.js";
import { selectBlocker } from "../targeting.js";
import * as targeting from "../../../core/battle/targeting/index.js";
import { hatred } from "../../common/targeting.js";
import {
    create as createAttack,
    faceTarget,
    roundHit,
    type Attack as BaseAttack,
} from "../../common/actions/attack.js";
import * as units from "../../../core/unit/index.js";
import { perSecondToPerTick } from "../../../core/tick.js";
import * as projectiles from "../../../core/projectile/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";

import { canReceiveHp, isAlive } from "../../../core/unit/capability/vitality/index.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import { topK } from "../../../core/common/collection/order.js";
import { arrowApplyWay, createArrow } from "./projectile.js";

export type Host = Sided & Blockable & Offense;

export type Attack = BaseAttack<object, object, Host>;

export function createMelee(): Attack {
    return createAttack<Host>({
        id: "melee",
        normalAttack: true,
        hitType: "PHYSICAL",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 30,
            triggers: [{ type: "RELEASE", offsetTicks: 15 }],
            minScale: 0.1,
            maxScale: 1,
        },
        applyWay: "MELEE",
        select: selectBlocker,
        output: (battle, host, self) => {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const source = host.get(battle)!;
            const request = createRequest({
                source: host,
                target,
                applyWay: "MELEE",
                attackHit: roundHit(self.state.round),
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
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: arrowApplyWay,
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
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

            const candidates = units
                .all(battle)
                .filter(targeting.damage(self)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: rangeRadius },
                    ]),
                );

            return {
                state: battle,
                value: topK(candidates, 1, hatred(battle)).map(units.ref),
            };
        },
        output: (state, host, self) => {
            const source = host.get(state);
            const targetRef = self.state.round.targets[0];
            const target = targetRef.get(state);
            if (source === undefined || target?.lifecycle !== "ACTIVE" || !isAlive(target)) {
                return state;
            }

            const initialized = projectiles.initialize(state, {
                definition: projectile,
                side: source.side.value,
                position: source.position,
                state: {
                    source: units.ref(source),
                    target: targetRef,
                    destination: target.position,
                    cachedAtk: resolveAttack(state, source),
                    attackHit: roundHit(self.state.round),
                    speedPerTick: perSecondToPerTick(10),
                    elapsedTicks: 0,
                },
            });

            return projectiles.add(initialized.state, initialized.value);
        },
    });
}
