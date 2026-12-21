import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import { isDue } from "../../../../core/common/timer.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { isSilenced, palsying } from "../../../../core/effects/abnormal/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { untargetableRestriction } from "../../../../core/effects/visibility.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { fromVector, turn } from "../../../../core/unit/capability/facing/index.js";
import {
    setAttackContribution,
    removeAttackContribution,
} from "../../../../core/unit/capability/offense/index.js";
import {
    setMaxHpContribution,
    removeMaxHpContribution,
    living,
} from "../../../../core/unit/capability/vitality/index.js";
import { all, compose, ref, remove, update, type Unit } from "../../../../core/unit/index.js";
import { reportAction } from "../../../common/actions/event.js";
import { hatred } from "../../../common/targeting.js";
import { shellPassive } from "../../mechanics/seaborn-shell.js";
import type { Parameters } from "./parameters.js";
import type { CurrentEnvoy } from "./unit.js";

function findShell(battle: BattleState, self: CurrentEnvoy, radius: number) {
    const candidates = all(battle)
        .filter(
            targeting.damage(
                self,
                (restriction) => restriction === untargetableRestriction,
            )(battle),
        )
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius }]))
        .filter((target) => hasEffectiveEffect(battle, ref(target), shellPassive));

    return topK(candidates, 1, hatred(battle))[0];
}

const enhancedId = "current-envoy/enhanced";

export function isEnhanced(battle: BattleState, self: Unit) {
    return hasEffectiveEffect(battle, ref(self), { id: enhancedId });
}

function enhanced({
    maxHpBonus,
    attackBonus,
}: Parameters): effects.Definition<object, CurrentEnvoy> {
    return {
        id: enhancedId,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/enhanced`;

            return update(
                battle,
                self.ref.host,
                compose(
                    setMaxHpContribution({
                        id,
                        group: null,
                        value: [modifier({ multiplier: maxHpBonus })],
                    }),
                    setAttackContribution({
                        id,
                        group: null,
                        value: [modifier({ multiplier: attackBonus })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/enhanced`;

            return update(
                battle,
                self.ref.host,
                compose(removeMaxHpContribution(id), removeAttackContribution(id)),
            );
        },
    };
}

interface Lock {
    readonly remaining: number;
    readonly target: Ref<Unit>;
}

export function execution(parameters: Parameters, attack: string) {
    const mode = enhanced(parameters);
    const cast: actions.Definition<{ spent: boolean }, Lock, CurrentEnvoy> = {
        id: "execute-shell",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: parameters.cooldownTicks },
        initialize: (state) => ({ state, value: { spent: false } }),
        prepare(state, host) {
            const target = findShell(state, host.get(state)!, parameters.radius);

            return { state, value: target ? { target: ref(target), remaining: 78 } : null };
        },
        onStart(battle, host, self, action) {
            battle = reportAction(battle, self);
            battle = actions.setState(battle, action, { spent: true });
            battle = actions.cancelForUnit(
                battle,
                host,
                "EXECUTE_SHELL",
                (_, ctx) => ctx.definition.normalAttack,
            );
            const owner = host.get(battle);
            const target = self.state.target.get(battle);
            if (!owner || !target) {
                return battle;
            }

            const direction = fromVector(Vec2.sub(target.position, owner.position));

            return direction === null ? battle : turn(battle, host, direction);
        },
        onTick(battle, host, self) {
            if (battle.tick === self.startedAtTick) {
                return battle;
            }

            const remaining = self.state.remaining - actions.resolveTimeRate(host.get(battle)!);

            return isDue(remaining)
                ? actions.finish(battle, ref(self))
                : actions.setExecutionState(battle, ref(self), { ...self.state, remaining });
        },
        onEnd(battle, host, self, _action, end) {
            const { target } = self.state;
            const shell = target.get(battle);
            if (
                end.type !== "FINISHED" ||
                !shell ||
                !living(shell) ||
                !hasEffectiveEffect(battle, target, shellPassive)
            ) {
                return battle;
            }

            battle = remove(battle, target, { reason: "DEATH", killer: host });

            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return effects.install(battle, host, mode, {
                source: host,
                scopes: [],
                enabled: true,
                durable: true,
                resistable: false,
                expiration: { type: "INFINITE" },
            }).state;
        },
    };

    const select: actions.CapabilityDefinition<CurrentEnvoy>["select"] = (battle, self) => {
        const host = ref(self);
        const action = self.action.actions.get(cast)!;
        if (!action.state.spent && !isSilenced(battle, host)) {
            if (
                hasEffectiveEffect(battle, host, palsying) &&
                findShell(battle, self, parameters.radius)
            ) {
                battle = effects.removeMatching(
                    battle,
                    host,
                    (e) => e.definition.id === palsying.id,
                    "EXECUTE_SHELL",
                );
            }

            battle = actions.start(battle, ref(action)).state;
        }

        return { state: battle, value: actions.hasExecution(battle, host, null) ? [] : [attack] };
    };

    return { cast, select };
}
