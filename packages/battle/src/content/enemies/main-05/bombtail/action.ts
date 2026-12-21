import { create as modifier } from "../../../../core/common/modifier.js";
import { setState, type ActionCapability } from "../../../../core/unit/capability/action/index.js";
import {
    setSpeedContribution,
    type Locomotion,
} from "../../../../core/unit/capability/locomotion/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { update } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import type { Host } from "../../common/attack.js";
import { selectRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { launch } from "./projectile.js";

const bombId = "boomb";

export function isEmpty(self: ActionCapability) {
    const bomb = self.action.actions.get(bombId)!;

    return bomb.execution === null && "spent" in bomb.state && bomb.state.spent === true;
}

export function createBomb({ speedScale, rangeRadius, cooldownTicks }: Parameters) {
    const boost = setSpeedContribution({
        id: "bombtail/empty",
        group: null,
        value: [modifier({ finalScaler: speedScale })],
    });

    return createPrepared<{ readonly spent: boolean }, object, Host & Locomotion>({
        id: bombId,
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (state) => ({ state, value: { spent: false } }),
        prepare(battle, host, action) {
            if (action.state.spent) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets: selectRangedTarget(battle, host.get(battle)!, rangeRadius, [
                        "GROUND",
                        "AIR",
                    ]),
                    data: {},
                    hitType: "PHYSICAL",
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 30,
                        triggers: [{ type: "RELEASE", offsetTicks: 8 }],
                        minScale: 0.1,
                        maxScale: 1,
                    },
                },
            };
        },
        onStart(battle, host, self, action) {
            // EnemySkill counts a successful cast even if its windup is interrupted.
            battle = setState(battle, action, { spent: true });

            return faceTarget(battle, host, self);
        },
        output(battle, host, self) {
            const source = host.get(battle)!;
            const { round } = self.state;

            return launch(
                battle,
                source,
                round.targets[0],
                resolveAttack(battle, source),
                roundHit(round),
            );
        },
        onEnd(battle, host) {
            return host.get(battle)?.lifecycle === "ACTIVE" ? update(battle, host, boost) : battle;
        },
    });
}
