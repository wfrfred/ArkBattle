import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { isDue } from "../../../../core/common/timer.js";
import { install, removeMatching } from "../../../../core/effect/index.js";
import { isSilenced, palsying, selfBind } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { hpRatio, living, resolveMaxHp } from "../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";
import { origin, spawn } from "../../common/summon.js";
import type { Division } from "./parameters.js";

export function split({ child, radius, threshold }: Division) {
    const cast: actions.Definition<{ spent: boolean }, { remaining: number }> = {
        id: "split",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: 0 },
        initialize: (state) => ({ state, value: { spent: false } }),
        prepare: (state) => ({ state, value: { remaining: 55 } }),
        onStart(battle, host, self) {
            battle = reportAction(battle, self);
            battle = actions.cancelForUnit(
                battle,
                host,
                "SPLIT",
                (_, ctx) => ctx.definition.normalAttack,
            );

            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return install(battle, host, selfBind, {
                source: host,
                scopes: [ref(self)],
                enabled: true,
                durable: false,
                resistable: false,
                expiration: { type: "INFINITE" },
            }).state;
        },
        onTick(battle, host, self) {
            if (battle.tick === self.startedAtTick) {
                return battle;
            }

            const remaining = self.state.remaining - actions.resolveTimeRate(host.get(battle)!);

            return isDue(remaining)
                ? actions.finish(battle, ref(self))
                : actions.setExecutionState(battle, ref(self), { remaining });
        },
        onEnd(battle, host, _self, _action, end) {
            const parent = host.get(battle);
            if (end.type !== "FINISHED" || !parent || !living(parent)) {
                return battle;
            }

            const result = spawn(battle, origin(parent), child, radius);
            battle = result.state;
            const offspring = result.value?.get(battle);
            const source = host.get(battle);
            if (!offspring || !living(offspring) || !source || !living(source)) {
                return battle;
            }

            const power =
                resolveMaxHp(offspring.definition.vitality, offspring.vitality) *
                (1 - hpRatio(source));

            return damage.deal(
                battle,
                damage.createRequest({
                    source: null,
                    target: ref(offspring),
                    applyWay: "NONE",
                    attackHit: null,
                    parameters: { type: "TRUE", attack: { power } },
                }),
            ).state;
        },
    };
    const hooks = Hooks.empty().set(damage.targetApplied, {
        id: "nucleus-collector/split",
        priority: 0,
        invoke(battle, { request }) {
            const owner = request.target.get(battle);
            if (
                owner &&
                living(owner) &&
                actions.hasAction(owner) &&
                hpRatio(owner) < threshold &&
                !isSilenced(battle, request.target)
            ) {
                const action = owner.action.actions.get(cast)!;
                if (!action.state.spent) {
                    battle = actions.setState(battle, ref(action), { spent: true });
                    battle = removeMatching(
                        battle,
                        request.target,
                        (e) => e.definition.id === palsying.id,
                        "SPLIT",
                    );
                    battle = actions.start(battle, ref(action)).state;
                }
            }

            return { state: battle, value: undefined };
        },
    });

    return { cast, hooks };
}
