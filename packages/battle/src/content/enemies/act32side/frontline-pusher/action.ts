import { create as modifier } from "../../../../core/common/modifier.js";
import { isSilenced } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import { hasAction, setState } from "../../../../core/unit/capability/action/index.js";
import { blockable } from "../../../../core/unit/capability/blocking/index.js";
import {
    removeAttackContribution,
    setAttackContribution,
} from "../../../../core/unit/capability/offense/index.js";
import { ref, update } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, type Attack } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

const id = "frontline-pusher/power-hit";

type Strike = Attack<{ readonly charged: boolean }, { readonly enhanced: boolean }, Host>;

export function powerHit(attack: Strike) {
    return Hooks.empty().set(blockable.released, {
        id,
        priority: 0,
        invoke(battle, { host }) {
            const unit = host.get(battle);
            if (unit?.blockable.relation === null && hasAction(unit)) {
                const current = unit.action.actions.get(attack);
                if (current !== undefined && !current.state.charged) {
                    battle = setState(battle, ref(current), { charged: true });
                }
            }

            return { state: battle, value: undefined };
        },
    });
}

export function createAttack({ attackBonus }: Parameters): Strike {
    return createPrepared<{ readonly charged: boolean }, { readonly enhanced: boolean }, Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: { charged: true } }),
        prepare(battle, host, self) {
            const enhanced = self.state.charged && !isSilenced(battle, host);

            return {
                state: battle,
                value: {
                    targets: selectBlocker(battle, host.get(battle)!),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: enhanced ? 83 : 44,
                        minScale: 0.1,
                        maxScale: 1,
                        triggers: [{ type: "RELEASE", offsetTicks: enhanced ? 57 : 19 }],
                    },
                    hitType: "PHYSICAL",
                    data: { enhanced },
                },
            };
        },
        onStart(battle, host, self) {
            battle = faceTarget(battle, host, self);

            return self.state.round.data.enhanced
                ? update(
                      battle,
                      host,
                      setAttackContribution({
                          id,
                          group: null,
                          value: [modifier({ multiplier: attackBonus })],
                      }),
                  )
                : battle;
        },
        onRelease: (battle, _host, self, action) =>
            self.state.round.data.enhanced ? setState(battle, action, { charged: false }) : battle,
        output: meleeOutput("PHYSICAL"),
        onEnd: (battle, host, self) =>
            self.state.round.data.enhanced
                ? update(battle, host, removeAttackContribution(id))
                : battle,
    });
}
