import { create as modifier } from "../../../../core/common/modifier.js";
import { install, removeMatching } from "../../../../core/effect/index.js";
import { disarm, palsying } from "../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import {
    setSpeedContribution,
    type Locomotion,
} from "../../../../core/unit/capability/locomotion/index.js";
import {
    setAttackContribution,
    type Offense,
} from "../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { compose, ref, update } from "../../../../core/unit/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import type { Parameters } from "./parameters.js";

type Host = skills.SkillCapability & Locomotion & Offense;

export function enhance(parameters: Parameters) {
    const { cost, intervalTicks, initial, capacity, increment, maxStacks } = parameters;
    const id = "sanctuary-swordsman/forever-enhance";
    const cast = create<{ stacks: number }, object, Host, "ENHANCE">({
        id,
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: 0 },
        scalePeriod: null,
        initialize: (state) => ({ state, value: { stacks: 0 } }),
        prepare(battle, host, self) {
            if (self.state.stacks >= maxStacks) {
                return { state: battle, value: null };
            }

            const paid = skills.pay(battle, host, cost);

            return {
                state: paid.state,
                value:
                    paid.value.type === "APPLIED"
                        ? {
                              timing: {
                                  type: "FIXED",
                                  durationTicks: 30,
                                  triggers: [{ type: "ENHANCE", offsetTicks: 10 }],
                              },
                              round: {},
                          }
                        : null,
            };
        },
        onStart(battle, host, self) {
            battle = reportStart(battle, host, self);
            battle = actions.cancelForUnit(
                battle,
                host,
                "ENHANCE",
                (_state, context) => context.definition.normalAttack,
            );

            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return install(battle, host, disarm, {
                source: host,
                scopes: [ref(self)],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: false,
                resistable: false,
            }).state;
        },
        onTrigger(battle, host, _self, action) {
            const stacks = action.get(battle)!.state.stacks + 1;
            battle = actions.setState(battle, action, { stacks });

            return update(
                battle,
                host,
                compose(
                    setAttackContribution({
                        id,
                        group: null,
                        value: [
                            modifier({
                                multiplier: parameters.attackBase + stacks * parameters.attackBonus,
                            }),
                        ],
                    }),
                    setSpeedContribution({
                        id,
                        group: null,
                        value: [
                            modifier({
                                finalScaler: parameters.speedBase + stacks * parameters.speedBonus,
                            }),
                        ],
                    }),
                ),
            );
        },
    });

    const skill: skills.Definition<{ nextCheck: number }, object, actions.ActionCapability> = {
        id: "ForeverEnhance",
        activation: null,
        sp: {
            initial,
            capacity,
            recovery: { type: "TIME" },
            recoverySpeed: { default: increment, min: 0, max: null },
            recoveryMultiplier: { default: 1, min: 0, max: null },
        },
        initialize: (battle) => ({
            state: battle,
            value: { nextCheck: battle.tick + intervalTicks },
        }),
        onTick(battle, host, self) {
            if (battle.tick < self.state.nextCheck) {
                return battle;
            }

            battle = skills.setState(battle, ref(self), { nextCheck: battle.tick + intervalTicks });
            const action = host.get(battle)!.action.actions.get(cast)!;
            if (
                action.state.stacks >= maxStacks ||
                self.sp!.value < cost ||
                action.execution !== null
            ) {
                return battle;
            }

            battle = removeMatching(
                battle,
                host,
                (e) => e.definition.id === palsying.id,
                "ENHANCE",
            );
            const started = actions.start(battle, ref(action));

            return started.value === null
                ? started.state
                : actions.advance(started.state, started.value);
        },
    };

    return { cast, skill };
}
