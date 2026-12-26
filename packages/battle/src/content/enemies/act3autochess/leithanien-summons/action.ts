import type { Range } from "../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import type { Blocker } from "../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Offense } from "../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { ref, update } from "../../../../core/unit/index.js";
import {
    create as createAttack,
    createPrepared,
    faceTarget,
} from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { melee } from "../../../common/targeting.js";
import { trackingOutput } from "../../common/projectile.js";
import type { Parameters } from "./parameters.js";

type Host = Sided & Blocker & Offense;

const projectile = {
    id: "projectile_enemy_acltm",
    speedPerSecond: 10,
    lifetimeTicks: secondsToTicks(5),
};

export function createNormal(range: Range, applyWay: Parameters["applyWay"]) {
    const ranged = applyWay === "RANGED";

    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay,
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: ranged ? 35 : 30,
            triggers: [{ type: "RELEASE", offsetTicks: ranged ? 19 : 17 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: (battle, host) => ({
            state: battle,
            value: melee(battle, host.get(battle)!, range, 1),
        }),
        onStart: faceTarget,
        output: ranged ? trackingOutput(projectile, "ARTS") : meleeOutput("ARTS"),
    });
}

export function createDoubleShot(range: Range, { id, sp }: NonNullable<Parameters["skill"]>) {
    const shot = createPrepared<object, object, Host & skills.SkillCapability>({
        id,
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const self = host.get(battle)!;
            const cost = skills.resolveSpCost(battle, self);
            if (!skills.hasSp(self) || self.skill.sp.value < cost) {
                return { state: battle, value: null };
            }

            const targets = melee(battle, self, range, 1);
            if (targets.length === 0) {
                return { state: battle, value: null };
            }

            const paid = skills.pay(battle, host, cost);
            if (paid.value.type !== "APPLIED") {
                return { state: paid.state, value: null };
            }

            return {
                state: paid.state,
                value: {
                    targets,
                    data: {},
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: 35,
                        triggers: [
                            { type: "RELEASE", offsetTicks: 16 },
                            { type: "RELEASE", offsetTicks: 23 },
                        ],
                    },
                },
            };
        },
        onStart: faceTarget,
        output: trackingOutput({ ...projectile, id: "projectile_enemy_acltm_sk" }, "ARTS"),
        onEnd(battle, host) {
            const normal = host.get(battle)?.action.actions.get("normal-attack");

            return normal ? actions.resetCooldown(battle, ref(normal)) : battle;
        },
    });
    const skill: skills.Definition = {
        id,
        sp,
        activation: null,
        initialize: (battle) => ({ state: battle, value: {} }),
        onEnter: (battle, host) =>
            update(
                battle,
                host,
                skills.setRestriction("recoveryRestrictions", {
                    id: "leithanien-summons/normal-recovery",
                    group: null,
                    value: {
                        allows: (battle, { self, source }) =>
                            source !== "ACTION" ||
                            !actions.hasAction(self) ||
                            !actions.hasExecution(battle, ref(self), id),
                    },
                }),
            ),
    };

    return { shot, skill };
}
