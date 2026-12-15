import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, update, type Unit } from "../../../../../core/unit/index.js";
import { resetAttack, type SingleScaledAttackTiming } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { applyTremble } from "../../../../common/effects/tremble.js";
import { createNormal, createShot } from "../attack.js";
import { grantBarrier } from "./barrier.js";
import type { Parameters } from "./parameters.js";
import { currentToken, type Source } from "./summons/unit.js";
import type { Mechanist } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Receiver = Ref<Unit & Vitality>;

function createShield(skill: Skill) {
    function shield(
        battle: BattleState,
        source: Ref<Source>,
        host: Receiver,
        activation: skills.ActivationRef,
    ): BattleState {
        return grantBarrier(
            battle,
            host,
            source,
            skill.shield,
            () => source,
            (current, controller) => {
                const recipient = controller.host;
                const owner = source.get(current);
                if (
                    owner?.lifecycle !== "ACTIVE" ||
                    activation.get(current)?.lifecycle !== "ACTIVE"
                ) {
                    return current;
                }

                const center = recipient.get(current)!.position;
                const enemies = all(current)
                    .filter(targeting.damage(owner)(current))
                    .filter(targeting.inCategories(["DEFAULT"]))
                    .filter(targeting.inLayers(["GROUND", "AIR"]))
                    .filter(
                        (target) =>
                            Vec2.distanceSquared(center, target.position) <= skill.radius ** 2,
                    )
                    .map(ref);

                for (const target of enemies) {
                    const unit = source.get(current);
                    if (
                        unit?.lifecycle !== "ACTIVE" ||
                        controller.get(current)?.lifecycle !== "ACTIVE"
                    ) {
                        break;
                    }
                    if (!canReceiveHp(current, target)) {
                        continue;
                    }

                    current = damage.deal(
                        current,
                        damage.createRequest({
                            source,
                            target,
                            applyWay: "NONE",
                            attackHit: null,
                            parameters: {
                                type: "ARTS",
                                attack: {
                                    power: offense.resolveAttack(current, unit),
                                    multiplier: skill.scale,
                                },
                            },
                        }),
                    ).state;

                    if (canReceiveHp(current, target)) {
                        current = applyTremble(current, source, target, skill.trembleTicks);
                    }
                }

                const active = activation.get(current);
                if (
                    active?.lifecycle !== "ACTIVE" ||
                    active.duration.type !== "AMMO" ||
                    active.duration.remaining <= 0 ||
                    controller.get(current)?.lifecycle !== "ACTIVE"
                ) {
                    return current;
                }

                // 反伤保护止于群体反击，扣弹通知可同步引起新的伤害。
                current = effects.setState(current, controller, { phase: "SPENT" });
                const consumed = skills.consume(current, activation);
                current = consumed.state;

                if (
                    consumed.value.type === "APPLIED" &&
                    controller.get(current)?.lifecycle === "ACTIVE" &&
                    activation.get(current)?.lifecycle === "ACTIVE"
                ) {
                    current = shield(current, source, recipient, activation);
                }

                return skills.check(current, activation);
            },
        );
    }
    return (battle: BattleState, source: Ref<Source>, host: Receiver) => {
        const active = source.get(battle)?.skill.activation;
        if (active?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const activation = ref(active);
        battle = effects.removeMatching(
            battle,
            host,
            (effect) => effect.definition.id === "mechanist/s2-shield" && effect.source === source,
            "REPLACED",
        );

        return activation.get(battle)?.lifecycle === "ACTIVE"
            ? shield(battle, source, host, activation)
            : battle;
    };
}

export function createS2(
    skill: Skill,
    normal: { readonly id: string },
    timing: SingleScaledAttackTiming,
) {
    const opening = startup.create("mechanist/s2-startup", 8);
    const attack = {
        ...createNormal(
            createShot({
                id: "projectile_chr_mcnist_s2",
                speedPerSecond: 20,
                lifetimeTicks: secondsToTicks(10),
            }),
            timing,
        ),
        id: "mechanist/s2-attack",
    };
    const grant = createShield(skill);
    const definition: skills.Definition<object, object, Mechanist> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "AMMO", amount: skill.ammo } }),
            operations: { STOP: (battle, _host, self) => skills.finish(battle, ref(self)) },
            onStart(battle, host, self) {
                battle = update(
                    battle,
                    host,
                    offense.setAttackContribution({
                        id: skill.id,
                        group: null,
                        value: [modifier({ multiplier: skill.attack })],
                    }),
                );
                battle = resetAttack(battle, host, attack);
                const token = currentToken(battle, host);
                if (token && ref(self).get(battle)?.lifecycle === "ACTIVE") {
                    battle = grant(battle, host, ref(token));
                }

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? grant(battle, host, host)
                    : battle;
            },
            onEnd: (battle, host) =>
                resetAttack(
                    update(battle, host, offense.removeAttackContribution(skill.id)),
                    host,
                    normal,
                ),
        },
    };

    return { attack, opening, skill: definition, onManual: grant };
}
