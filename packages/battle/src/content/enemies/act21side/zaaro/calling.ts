import type { State as BattleState } from "../../../../core/battle/index.js";
import { inCategories } from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { filterTag } from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import { hatred } from "../../../common/targeting.js";
import type { Parameters } from "./parameters.js";

type Controller = Unit & skills.SkillCapability;

function controller(battle: BattleState, host: Ref<Unit>) {
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE") {
        return undefined;
    }

    const candidates = all(battle)
        .filter(filterTag("vgctrl"))
        .filter(inCategories(["DEVICE"]))
        .filter(skills.hasSkill)
        .filter(skills.hasSp)
        .filter(allowsRestrictions(battle, source))
        .filter((unit) => unit.lifecycle === "ACTIVE" && isPresent(unit));

    return topK(candidates, 1, hatred(battle))[0];
}

function interrupted(battle: BattleState, host: Ref<Unit>) {
    return effects
        .forHost(battle, host)
        .some(
            (effect) => effect.lifecycle === "ACTIVE" && effect.definition.id === "vgctrl_s[aura]",
        );
}

export const passiveId = "zaaro/vg-up";

export function passive(battle: BattleState, host: Ref<Unit>, sp: number) {
    if (effects.forHost(battle, host).some((effect) => effect.definition.id === passiveId)) {
        return battle;
    }

    const target = controller(battle, host);
    if (target === undefined) {
        return battle;
    }

    const recipient = ref(target);
    const start = battle.tick;

    return effects.install(
        battle,
        host,
        {
            id: passiveId,
            group: null,
            initialize: () => ({}),
            onTick(state) {
                const elapsed = state.tick - start;

                return elapsed > 0 && elapsed % TICKS_PER_SECOND === 0
                    ? skills.modify(state, recipient, sp, false).state
                    : state;
            },
        },
        {
            source: host,
            scopes: [recipient],
            expiration: { type: "INFINITE" },
            enabled: true,
            durable: false,
            resistable: false,
        },
    ).state;
}

export function canCall(battle: BattleState, host: Ref<Unit>) {
    return !interrupted(battle, host);
}

export function wildCalling({ cooldownTicks, durationTicks, sp }: Parameters["calling"]) {
    const interval = TICKS_PER_SECOND / 2;
    const check = (offsetTicks: number) => ({ type: "CHECK" as const, offsetTicks });
    const rest = Array.from({ length: Math.floor(durationTicks / interval) - 1 }, (_, i) =>
        check((i + 2) * interval),
    );

    return create<object, { target: Ref<Controller> | null }, object, "CHECK">({
        id: "WildCalling",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        scalePeriod: null,
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const target = controller(battle, host);

            return {
                state: battle,
                value: interrupted(battle, host)
                    ? null
                    : {
                          timing: {
                              type: "FIXED",
                              durationTicks,
                              triggers: [check(interval), ...rest],
                          },
                          round: { target: target ? ref(target) : null },
                      },
            };
        },
        onStart: reportStart,
        onTrigger(battle, host, self, _action, _trigger, index) {
            if (interrupted(battle, host)) {
                return actions.cancel(battle, ref(self), "VG_AURA");
            }

            const { target } = self.state.round;

            return index % 2 === 1 && target !== null
                ? skills.modify(battle, target, sp, false).state
                : battle;
        },
        onEnd: (battle, _host, _self, action) => actions.resetCooldown(battle, action),
    });
}
