import type { State as BattleState } from "../../../../../core/battle/index.js";
import { blockedUnits } from "../../../../../core/battle/blocking/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { castTargets, createNormal, prepareStrike, timing, type Trait } from "../attack.js";
import type { Parameters } from "./parameters.js";
import type { Pepe } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

type Host = Unit & offense.Offense;

function growth(skill: Skill): effects.StackDefinition<object, Host> {
    const id = "pepe/s3-growth";

    function apply(battle: BattleState, self: effects.StackEffect<object, Host>) {
        return update(
            battle,
            self.ref.host,
            offense.setAttackContribution({
                id: `@effect/${self.id}/attack`,
                group: null,
                value: [modifier({ multiplier: skill.step * self.stackCount })],
            }),
        );
    }

    return {
        id,
        group: {
            id,
            type: "STACK",
            merge: (current) => current + 1,
            maxCount: skill.limit,
            maxEffectiveCount: null,
            refreshAtMax: false,
            expirationPolicy: "END",
        },
        initialize: () => ({}),
        onEnable: apply,
        onStackChange: apply,
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };
}

export function createS3(skill: Skill, trait: Trait) {
    const { id, sp } = skill;
    const opening = startup.create("pepe/s3-startup", 10);
    const expansion = growth(skill);
    const attack = createNormal<Pepe>(
        timing(35, 66),
        (battle, host, self) => {
            const primary = self.state.round.targets[0];
            const source = host.get(battle)!;
            const activation = ref(source.skill.activation!);
            const stacks =
                effects
                    .forHost(battle, host)
                    .filter(effects.hasStack)
                    .find(
                        (effect) =>
                            effect.lifecycle === "ACTIVE" && effect.definition === expansion,
                    )?.stackCount ?? 0;
            const targets = castTargets(
                battle,
                source,
                primary,
                primary.get(battle)!.position,
                trait.radius + skill.extension * stacks,
            );

            const blocked = blockedUnits(battle, host).filter(targeting.damage(source)(battle));

            for (const target of blocked) {
                targets.add(ref(target));
            }

            const execution = ref(self);
            const strike = prepareStrike(host, self, { primary, targets, trait, scale: 1 });

            for (const target of targets) {
                if (
                    execution.get(battle)?.lifecycle !== "ACTIVE" ||
                    host.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const main = target === primary;
                if ((main || strike.attackHit === "HIT") && canReceiveHp(battle, target)) {
                    battle = effects.install(battle, target, stun, {
                        source: host,
                        scopes: [],
                        expiration: effects.duration(main ? skill.mainStunTicks : skill.stunTicks),
                        enabled: true,
                        resistable: true,
                        durable: false,
                    }).state;
                }

                const request = strike.request(battle, target);
                if (request !== null) {
                    battle = damage.deal(battle, request).state;
                }
            }

            if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return effects.install(battle, host, expansion, {
                stackCount: 1,
                source: host,
                scopes: [activation],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
        "pepe/s3-attack",
    );
    const definition: skills.Definition<object, object, Pepe> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                battle = update(
                    battle,
                    host,
                    compose(
                        offense.setAttackContribution({
                            id,
                            group: null,
                            value: [modifier({ multiplier: skill.attack })],
                        }),
                        actions.setIntervalContribution({
                            id,
                            group: null,
                            value: [modifier({ addition: skill.intervalTicks })],
                        }),
                    ),
                );

                return resetAttack(battle, host, attack);
            },
            onEnd(battle, host) {
                battle = update(
                    battle,
                    host,
                    compose(
                        offense.removeAttackContribution(id),
                        actions.removeIntervalContribution(id),
                    ),
                );

                return resetAttack(battle, host, "normal-attack");
            },
        },
    };

    return { attack, opening, skill: definition };
}
