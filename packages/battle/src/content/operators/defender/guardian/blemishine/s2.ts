import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, update, type Unit } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import * as timed from "../../../../common/actions/timed.js";
import { contactAura } from "../../../../common/aura.js";
import { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { putToSleep } from "./talent.js";
import type { Blemishine } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Recipient = Unit & vitality.Vitality;

const openingTicks = 30;

function recoveryAura(skill: Skill) {
    function refresh(battle: BattleState, self: effects.Effect<PeriodicTimer, Recipient>) {
        const source = self.source?.get(battle);
        if (source?.lifecycle !== "ACTIVE" || !offense.hasOffense(source)) {
            return battle;
        }

        const addition = offense.resolveAttack(battle, source) * skill.recovery;

        return update(
            battle,
            self.ref.host,
            vitality.setContribution("recoverySpeed", {
                id: `@effect/${self.id}/recovery`,
                group: null,
                value: [modifier({ addition })],
            }),
        );
    }

    const recovery: effects.Definition<PeriodicTimer, Recipient> = {
        id: "blemishine/recovery",
        group: null,
        initialize: () => periodic(secondsToTicks(1)),
        onEnable: refresh,
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);

            return triggered ? refresh(battle, self) : battle;
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoverySpeed", `@effect/${self.id}/recovery`),
            ),
    };

    return contactAura(
        "blemishine/recovery-aura",
        recovery,
        (battle, source: Blemishine) =>
            all(battle)
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(skill.range, source.occupancy.direction),
                    ),
                ),
        (battle, source, target): target is Recipient =>
            vitality.living(target) &&
            side("ALLY")(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            allowsRestrictions(battle, source)(target),
    );
}

export function createS2(skill: Skill, normal: string) {
    const { id, cost, sp } = skill;
    const attack = createNormal(true);
    const aura = recoveryAura(skill);
    const opening = timed.create<object, skills.ActivationRef, Blemishine, "SLEEP">({
        id: "blemishine/radiance",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        scalePeriod: null,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)!.skill.activation;

            return {
                state: battle,
                value:
                    active?.lifecycle === "ACTIVE"
                        ? {
                              round: ref(active),
                              timing: {
                                  type: "FIXED",
                                  durationTicks: openingTicks,
                                  triggers: [{ type: "SLEEP", offsetTicks: 15 }],
                              },
                          }
                        : null,
            };
        },
        onTrigger: (battle, host) => putToSleep(battle, host, skill.durationTicks, "S2"),
        onEnd(battle, host, self, _action, end) {
            const activation = self.state.round;
            if (activation.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }
            if (end.type === "CANCELLED") {
                return skills.cancel(battle, activation, end.reason);
            }

            battle = update(
                battle,
                host,
                offense.setAttackContribution({
                    id,
                    group: null,
                    value: [modifier({ multiplier: skill.attack })],
                }),
            );

            if (activation.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return effects.install(battle, host, aura, {
                source: host,
                scopes: [activation],
                enabled: true,
                expiration: { type: "INFINITE" },
                resistable: false,
                durable: false,
            }).state;
        },
    });
    const definition: skills.Definition<object, object, Blemishine> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: openingTicks + skill.durationTicks },
            }),
            onStart: (battle, host, self) =>
                paidCast.start(
                    resetAttack(battle, host, attack),
                    host,
                    ref(self),
                    opening,
                    "CAST_FAILED",
                ),
            onEnd(battle, host, self) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    opening,
                    (state) => state.round,
                    "CAST_ENDED",
                );
                battle = update(battle, host, offense.removeAttackContribution(id));

                return resetAttack(battle, host, normal);
            },
        },
    };

    return { attack, opening, skill: definition };
}
