import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as ammo from "../../../../common/actions/ammo.js";
import { faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { compare } from "../targeting.js";
import { available, first, launcher, slot, volley, type Normal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Lemuen } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>, normal: Normal) {
    const opening = startup.create("lemuen/s1-opening", 6);
    const launch = launcher("projectile_chr_lemuen_s1", skill.scale, null);
    const inFlight: effects.Definition<object, actions.Execution> = {
        id: "lemuen/s1-flight",
        group: null,
        initialize: () => ({}),
    };
    const program = ammo.create<Lemuen>({
        ...slot,
        id: "lemuen/s1-attack",
        ammoPerAction: 1,
        spareable: true,
        consumeAt: "RELEASE",
        checkAt: "ACTION_END",
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    timing: { ...first, beginTicks: 0, minScale: 0.1 },
                    hitType: "PHYSICAL",
                    targets: topK(available(battle, host.get(battle)!), 2, compare(battle)).map(
                        ref,
                    ),
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const fired = volley(battle, host, self.state.round, launch);
            battle = fired.state;

            for (const shot of fired.value.shots) {
                battle = effects.install(battle, ref(self), inFlight, {
                    source: host,
                    scopes: [shot],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            }

            return battle;
        },
        canFinish: () => false,
    });
    const action: typeof program = {
        ...program,
        onTick(battle, host, self, action) {
            const { clock } = self.state;
            if (!clock.nextTrigger) {
                return program.onTick(battle, host, self, action);
            }

            const pending = effects
                .forHost(battle, ref(self))
                .some((effect) => effect.definition === inFlight);
            if (pending) {
                return battle;
            }

            const budget = self.state.round.data.activation?.get(battle)?.duration;
            const exhausted = budget?.type === "AMMO" && budget.remaining === 0;

            return exhausted ||
                battle.tick >= clock.timing.schedule![0].atTick + secondsToTicks(0.45)
                ? actions.finish(battle, ref(self))
                : battle;
        },
    };
    const definition: skills.Definition<object, object, Lemuen> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: opening.id,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "AMMO", amount: skill.amount } }),
            operations: { STOP: (battle, _host, active) => skills.finish(battle, ref(active)) },
            onStart: (battle, host) => resetAttack(battle, host, action),
            onEnd: (battle, host) => resetAttack(battle, host, normal),
        },
    };

    return {
        definition,
        actions: [action, opening],
        select: (battle: BattleState, self: Lemuen) => ({
            state: battle,
            value: self.skill.activation ? [action.id] : null,
        }),
    };
}
