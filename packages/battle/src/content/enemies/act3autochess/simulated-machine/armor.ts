import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import * as effects from "../../../../core/effect/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { pay } from "../../../../core/unit/capability/skill/index.js";
import { hpRatio } from "../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import { armorUnits, deployArmor, hasArmor, launchArmor } from "../impact-machine/armor.js";
import { endSkill } from "./action.js";
import type { Enhanced, Parameters } from "./parameters.js";
import type { SimulatedMachine } from "./unit.js";

function column(unit: Unit) {
    return World.toTile(unit.position)[0];
}

export function protection(reduction: number) {
    return receivingEffect(
        "simulated-machine/armor-damage-scale",
        null,
        () => ({}),
        0,
        (battle, self, { request }, pending) => {
            const source = request.source?.get(battle);
            if (!source || pending.type !== "NORMAL") {
                return { state: battle, value: pending };
            }

            const host = self.ref.host;
            const boss = column(host.get(battle)!);
            const attacker = column(source);
            const covered = armorUnits(battle, host).some((armor) => {
                const origin = column(armor);

                return (boss - origin) * (attacker - origin) < 0;
            });

            return {
                state: battle,
                value: covered ? { ...pending, amount: pending.amount * (1 - reduction) } : pending,
            };
        },
    );
}

function checkHealth(threshold: number): effects.Definition<PeriodicTimer, SimulatedMachine> {
    function check(battle: BattleState, host: Ref<SimulatedMachine>) {
        const owner = host.get(battle)!;
        if (hpRatio(owner) > threshold || actions.hasExecution(battle, host, null)) {
            return battle;
        }

        return actions.start(battle, ref(owner.action.actions.get("SkSummonArmor")!)).state;
    }

    return {
        id: "simulated-machine/armor-threshold",
        group: null,
        initialize: () => periodic(secondsToTicks(0.5)),
        onInstall: (battle, self) => check(battle, self.ref.host),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);

            return triggered ? check(battle, self.ref.host) : battle;
        },
    };
}

export function armor({ threshold, enhanced }: Parameters) {
    const check = threshold === null ? null : checkHealth(threshold);
    const summon = create<object, object, SimulatedMachine, "DEPLOY">({
        id: "SkSummonArmor",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        scalePeriod: (_battle, owner) => actions.resolveAttackPeriod(owner),
        prepare(battle, host) {
            if (enhanced) {
                const paid = pay(battle, host, enhanced.cost);
                if (paid.value.type !== "APPLIED") {
                    return { state: paid.state, value: null };
                }

                battle = paid.state;
            }

            return {
                state: battle,
                value: {
                    round: {},
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 75,
                        minScale: 0.1,
                        maxScale: 1,
                        // A_Skill_2 has no OnAttack event. Use its animation deadline.
                        triggers: [{ type: "DEPLOY", offsetTicks: 75 }],
                    },
                },
            };
        },
        onStart: reportStart,
        onTrigger(battle, host) {
            if (check) {
                const passive = effects
                    .forHost(battle, host)
                    .find((item) => item.definition === check);
                if (passive) {
                    battle = effects.remove(battle, ref(passive), "CONSUMED");
                }
            }

            battle = deployArmor(battle, host);
            const owner = host.get(battle);

            return enhanced && owner?.lifecycle === "ACTIVE"
                ? actions.resetCooldown(battle, ref(owner.action.actions.get("LaunchArmor")!))
                : battle;
        },
        ...(enhanced ? { onEnd: endSkill } : {}),
    });

    return { check, summon, launch: enhanced && launch(enhanced) };
}

function launch({ cooldownTicks }: Enhanced) {
    return create<object, object, SimulatedMachine, "LAUNCH">({
        id: "LaunchArmor",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        scalePeriod: (_battle, owner) => actions.resolveAttackPeriod(owner),
        prepare: (state, host) => ({
            state,
            value: hasArmor(state, host)
                ? {
                      round: {},
                      timing: {
                          type: "SCALED",
                          beginTicks: 0,
                          durationTicks: 100,
                          minScale: 0.1,
                          maxScale: null,
                          triggers: [{ type: "LAUNCH", offsetTicks: 25 }],
                      },
                  }
                : null,
        }),
        onStart: reportStart,
        onTrigger: (battle, host) => launchArmor(battle, host),
        onEnd: endSkill,
    });
}
