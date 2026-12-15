import { pick } from "../../../../../core/battle/rng.js";
import type * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { createPrepared } from "../../../../common/actions/attack.js";
import { meleeOutput } from "../../../../common/actions/melee.js";
import * as session from "../../../../common/actions/session.js";
import { melee } from "../../../../common/targeting.js";
import { hasMeleeTarget } from "../../../common/attack.js";
import type { SilverAsh } from "./unit.js";

export function createNormal() {
    const attack = createPrepared<session.State, object, SilverAsh>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: session.initialize,
        prepare(battle, host, self) {
            const source = host.get(battle)!;
            const targets = melee(battle, source, resolveRange(source), 1);
            if (!targets.length) {
                return { state: battle, value: null };
            }

            const roll = pick(battle, [15, 17, 16]);

            return {
                state: roll.state,
                value: {
                    targets,
                    data: {},
                    hitType: "PHYSICAL",
                    timing: session.timing(self.state, {
                        type: "SCALED",
                        beginTicks: 4,
                        durationTicks: 36,
                        minScale: 0,
                        maxScale: 1,
                        triggers: [{ type: "RELEASE", offsetTicks: roll.value }],
                    }),
                },
            };
        },
        onStart: session.onStart,
        onEnd: session.onEnd,
        output: meleeOutput("PHYSICAL"),
    });

    const select: NonNullable<actions.CapabilityDefinition<SilverAsh>["select"]> = (battle, self) =>
        session.select(
            battle,
            self,
            attack,
            self.skill.activation === null && hasMeleeTarget(battle, self),
        );

    return { attack, select };
}
