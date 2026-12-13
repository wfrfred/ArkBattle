import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { healFree, isUndead, undead } from "../../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    hasDeployable,
    type Deployable,
} from "../../../../../core/unit/capability/deployable/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { forceRetreat } from "../../../common/forced-retreat.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & Deployable & vitality.Vitality & actions.ActionCapability;

const id = "surtr/remnant";

export function moltenFire(fixed: number) {
    if (fixed === 0) {
        return Hooks.empty();
    }

    const penetration = offense.setPenetrationContribution("ARTS", "fixed", {
        id: "surtr/molten-fire",
        group: null,
        value: [modifier({ addition: fixed })],
    });

    return Hooks.empty().set(entered, {
        id: "surtr/molten-fire",
        priority: 0,
        invoke: (battle, self) => ({
            state: offense.hasOffense(self) ? update(battle, ref(self), penetration) : battle,
            value: undefined,
        }),
    });
}

function countdown(speed: number | null) {
    const timer: effects.Definition<object, Host> = {
        id,
        group: null,
        initialize: () => ({}),
        onEnd: (battle, self, reason) =>
            reason === "EXPIRED" ? forceRetreat(battle, self.ref.host) : battle,
    };
    if (speed === null) {
        return effects.composeEffect(timer, [undead, healFree]);
    }

    const bonus = actions.setSpeedContribution({
        id,
        group: null,
        value: [modifier({ addition: speed })],
    });

    return effects.composeEffect<object, Host, [typeof undead]>(
        {
            ...timer,
            onEnable: (battle, self) => update(battle, self.ref.host, bonus),
            onDisable: (battle, self) =>
                update(battle, self.ref.host, actions.removeSpeedContribution(id)),
        },
        [undead],
    );
}

export function remnant(parameters: Parameters["remnant"]) {
    if (parameters === null) {
        return Hooks.empty();
    }

    const window = countdown(parameters.speed);

    return Hooks.empty().set(vitality.lossCommitting, {
        id,
        priority: 2000,
        invoke(battle, { request, received }, pending) {
            const unit = request.target.get(battle);
            if (
                pending.hp > 0 ||
                unit?.lifecycle !== "ACTIVE" ||
                !hasDeployable(unit) ||
                !actions.hasAction(unit) ||
                isUndead(battle, request.target)
            ) {
                return { state: battle, value: pending };
            }

            const host = ref(unit);
            const maxDebt = vitality.resolveMaxMinusHp(unit.definition.vitality, unit.vitality);
            // 本次归零立即占用资格，等同一笔实损固定后才开始计时。
            battle = update(
                battle,
                host,
                compose(
                    removeHook(vitality.lossCommitting, id),
                    setHook(vitality.lossCommitted, {
                        id,
                        priority: 2000,
                        accepts: (_battle, context) =>
                            context.request === request && context.received === received,
                        invoke(battle) {
                            battle = update(battle, host, removeHook(vitality.lossCommitted, id));

                            return {
                                state: effects.install(battle, host, window, {
                                    source: host,
                                    scopes: [],
                                    expiration: {
                                        type: "DEADLINE",
                                        tick: battle.tick + parameters.ticks,
                                    },
                                    enabled: true,
                                    durable: true,
                                    resistable: false,
                                }).state,
                                value: undefined,
                            };
                        },
                    }),
                ),
            );

            return {
                state: battle,
                value: {
                    hp: 1,
                    minusHp:
                        maxDebt > 0
                            ? Math.min(pending.minusHp, Math.max(0, maxDebt - 1))
                            : pending.minusHp,
                },
            };
        },
    });
}
