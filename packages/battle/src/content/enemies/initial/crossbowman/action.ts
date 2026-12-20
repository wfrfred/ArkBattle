import {
    create as createAttack,
    faceTarget,
    roundHit,
    type Attack as BaseAttack,
} from "../../../common/actions/attack.js";
import * as units from "../../../../core/unit/index.js";
import { perSecondToPerTick } from "../../../../core/tick.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { isAlive } from "../../../../core/unit/capability/vitality/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import { selectRangedTarget } from "../../common/targeting.js";
import { arrowApplyWay, createArrow } from "./projectile.js";

export type Host = Sided & Offense;

export type Attack = BaseAttack<object, object, Host>;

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

            return {
                state: battle,
                value:
                    self === undefined
                        ? []
                        : selectRangedTarget(battle, self, rangeRadius, ["GROUND"]),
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

            return projectileEvent.launch(initialized.state, initialized.value, host);
        },
    });
}
