import { chance } from "../../../../../core/battle/rng.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { resolveSpareAmmoProbability } from "../../../../../core/effects/skill.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { update } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import { timing } from "../attack.js";
import { resetPair, type Charge } from "../charge.js";
import { createNormal, type Combat } from "./attack.js";
import { bounce } from "./bounce.js";
import type { Parameters } from "./parameters.js";
import type { Viy } from "./unit.js";

interface Inventory extends Charge {
    readonly requested: number;
    readonly amount: number;
    readonly spared: boolean;
}

export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    combat: Combat,
    startup: string,
) {
    const empty: Inventory = { energy: 0, requested: 0, amount: 0, spared: false };
    const charge = combat.charge<Inventory>(timing(90, 22), {
        initial: empty,
        onStart(battle, host, _self, action) {
            if (host.get(battle)!.skill.activation === null) {
                return battle;
            }

            const probability = resolveSpareAmmoProbability(battle, host);
            const roll =
                probability === 0 || probability === 1
                    ? { state: battle, value: probability === 1 }
                    : chance(battle, probability);

            return actions.setState(roll.state, action, {
                ...action.get(roll.state)!.state,
                spared: roll.value,
            });
        },
        gain(unit, { energy, requested, amount, spared }) {
            const ammo = unit.skill.activation?.duration;
            const count =
                ammo?.type === "AMMO" ? Math.max(0, Math.min(1, ammo.remaining - amount)) : 0;

            return {
                energy: energy + 1,
                requested: requested + count,
                amount: amount + (spared ? 0 : count),
                spared: false,
            };
        },
    });
    const launch = bounce(skill, combat);
    const attack = createPrepared<object, { activation: skills.ActivationRef }, Viy>({
        id: "viy/s3",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const unit = host.get(battle)!;

            return {
                state: battle,
                value: {
                    timing: timing(90, 14),
                    targets: combat.select(battle, unit),
                    data: { activation: ref(unit.skill.activation!) },
                    hitType: "ARTS",
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const {
                targets: [target],
                data: { activation },
            } = self.state.round;
            if (!canReceiveHp(battle, target) || activation.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const stored = host.get(battle)!.action.actions.get(charge)!;
            const { energy, requested, amount } = stored.state;
            battle = launch(battle, host, target, energy, roundHit(self.state.round));
            battle = actions.setState(battle, ref(stored), empty);
            battle = combat.refresh(battle, host, 0);

            // Consumption may end the activation synchronously. The complete projectile is already independent.
            return skills.check(
                skills.consume(battle, activation, { requested, amount }).state,
                activation,
            );
        },
    });
    const speed = actions.setSpeedContribution({
        id: skill.id,
        group: null,
        value: [modifier({ addition: skill.speed })],
    });
    const definition: skills.Definition<object, object, Viy> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "AMMO", amount: skill.ammo } }),
            operations: { STOP: (battle, _host, self) => skills.finish(battle, ref(self)) },
            onStart(battle, host, self) {
                const stored = host.get(battle)!.action.actions.get(charge)!;
                const { energy } = stored.state;
                const count = Math.min(
                    energy,
                    self.duration.type === "AMMO" ? self.duration.remaining : 0,
                );
                battle = actions.setState(battle, ref(stored), {
                    energy,
                    requested: count,
                    amount: count,
                    spared: false,
                });

                return resetPair(update(battle, host, speed), host);
            },
            onEnd(battle, host) {
                const stored = host.get(battle)!.action.actions.get(charge)!;
                battle = actions.setState(battle, ref(stored), {
                    ...empty,
                    energy: stored.state.energy,
                });

                return resetPair(
                    update(battle, host, actions.removeSpeedContribution(skill.id)),
                    host,
                );
            },
        },
    };

    return { charge, attack, definition, normal: createNormal(combat, charge) };
}
