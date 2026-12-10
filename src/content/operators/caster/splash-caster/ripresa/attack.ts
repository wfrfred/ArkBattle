import { ref } from "../../../../../core/unit/capability/action/index.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import {
    roundHit,
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { directSplashTargets, selectPrimary, NORMAL_SPLASH_RADIUS } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Ripresa } from "./unit.js";
import { createSplashDamage } from "./talent.js";

export interface Round {
    readonly origin: WorldPosition;
}

const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 87,
    triggers: [{ type: "RELEASE", offsetTicks: 15 }],
    minScale: 0.1,
    maxScale: 1,
};

export function directAttack(
    talent: Parameters["talent"],
    timing: ScaledAttackTiming,
    radius: number,
    scale: number,
): PreparedAttackDefinition<object, Round, Ripresa> {
    const splashDamage = createSplashDamage(talent);

    return {
        id: "normal-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        initialize: (battle) => ({ state: battle, value: {} }),
        onStart: faceTarget,
        prepare(battle, host) {
            const self = host.get(battle)!;
            const targets = selectPrimary(battle, self);
            const origin = targets[0]?.get(battle)?.position;

            return {
                state: battle,
                value:
                    origin === undefined
                        ? null
                        : { hitType: "ARTS", targets, timing, data: { origin } },
            };
        },
        output(battle, host, self) {
            const {
                targets: [main],
                data: { origin },
            } = self.state.round;
            const targets = directSplashTargets(battle, host.get(battle)!, main, origin, radius);

            for (const target of targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = splashDamage(
                    battle,
                    host,
                    target,
                    "MELEE",
                    scale,
                    targets.length,
                    roundHit(self.state.round),
                );
            }

            return battle;
        },
    };
}

export function normalDefinition(parameters: Parameters) {
    return directAttack(parameters.talent, normalTiming, NORMAL_SPLASH_RADIUS, 1);
}

export function createNormal(parameters: Parameters) {
    return createPrepared(normalDefinition(parameters));
}
