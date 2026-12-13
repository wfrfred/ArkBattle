import { pick } from "../../../../../core/battle/rng.js";
import { createRequest, deal } from "../../../../../core/battle/resource/hp/damage/index.js";
import { allows } from "../../../../../core/restriction.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { createPrepared, roundHit } from "../../../../common/actions/attack.js";
import { hasMelee, melee } from "../../../../common/targeting.js";
import type { SilverAsh } from "./unit.js";

export function createNormal() {
    const attack = createPrepared<{ inSession: boolean }, object, SilverAsh>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: { inSession: false } }),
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
                    timing: {
                        type: "SCALED",
                        beginTicks: self.state.inSession ? 0 : 4,
                        durationTicks: 36,
                        minScale: 0,
                        maxScale: 1,
                        triggers: [{ type: "RELEASE", offsetTicks: roll.value }],
                    },
                },
            };
        },
        onStart: (battle, _host, _self, action) =>
            actions.setState(battle, action, { inSession: true }),
        onEnd: (battle, _host, _self, action, end) =>
            end.type === "CANCELLED"
                ? actions.setState(battle, action, { inSession: false })
                : battle,
        output(battle, host, self) {
            const target = self.state.round.targets[0];
            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            return deal(
                battle,
                createRequest({
                    source: host,
                    target,
                    attackHit: roundHit(self.state.round),
                    applyWay: "MELEE",
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: resolveAttack(battle, host.get(battle)!) },
                    },
                }),
            ).state;
        },
    });

    const select: NonNullable<actions.CapabilityDefinition<SilverAsh>["select"]> = (
        battle,
        self,
    ) => {
        const current = self.action.actions.get(attack)!;
        if (
            self.skill.activation === null &&
            hasMelee(battle, self, resolveRange(self)) &&
            allows(battle, { self, definition: attack }, self.action.restrictions)
        ) {
            return { state: battle, value: [attack.id] };
        }
        if (current.execution === null && current.state.inSession) {
            battle = actions.setState(battle, actions.ref(current), { inSession: false });
        }

        return { state: battle, value: [] };
    };

    return { attack, select };
}
