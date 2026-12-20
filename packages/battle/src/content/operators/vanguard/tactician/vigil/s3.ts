import type { State as BattleState } from "../../../../../core/battle/index.js";
import { dp } from "../../../../../core/battle/deployment/index.js";
import type { AttackHit, ApplyWay } from "../../../../../core/battle/resource/damage.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    hasOffense,
    resolveAttack,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { activeOwner, type Owner } from "../../../common/summon-owner.js";
import { attackTargets, physicalImpact, shotSnapshot } from "../attack.js";
import type { Skill } from "./parameters.js";
import type { WolfAttack } from "./summons/attack.js";
import { blockedByPack } from "./talent.js";
import type { Vigil } from "./unit.js";

interface Income {
    readonly next: number;
}

function extraDamage(
    battle: BattleState,
    source: Ref<Unit>,
    target: Ref<Unit & Vitality>,
    attackHit: AttackHit,
    owner: Unit & Offense,
    applyWay: ApplyWay,
    multiplier: number,
) {
    return damage.deal(
        battle,
        damage.createRequest({
            source,
            target,
            attackHit,
            applyWay,
            parameters: {
                type: "ARTS",
                attack: { power: resolveAttack(battle, owner), multiplier },
            },
        }),
    ).state;
}

export function createS3(skill: Extract<Skill, { type: "S3" }>) {
    const opening = startup.create("vigil/s3-opening", 1);
    const launches = [
        "projectile_chr_vigil_s3_1",
        "projectile_chr_vigil_s3_2",
        "projectile_chr_vigil_s3_3",
    ].map((id) =>
        singleTarget.create<Vigil, ReturnType<typeof shotSnapshot>>(
            { id, speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
            (battle, host, target, shot) => {
                const owner = host.get(battle);
                if (owner?.lifecycle === "ACTIVE" && blockedByPack(battle, host, target)) {
                    battle = extraDamage(
                        battle,
                        host,
                        target,
                        shot.attackHit,
                        owner,
                        "RANGED",
                        skill.artsScale,
                    );

                    if (!canReceiveHp(battle, target)) {
                        return battle;
                    }
                }

                return physicalImpact(battle, host, target, shot);
            },
        ),
    );
    const next = { A: "B", B: "C", C: "A" } as const;
    const volley = createPrepared<{ readonly ability: keyof typeof next }, object, Vigil>({
        id: "vigil/s3-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "RANGED",
        initialize: (state) => ({ state, value: { ability: "A" } }),
        prepare: (battle, host, self) => ({
            state: battle,
            value: {
                variant: self.state.ability,
                hitType: "PHYSICAL",
                targets: attackTargets(battle, host.get(battle)!),
                timing: {
                    type: "SCALED",
                    beginTicks: 0,
                    durationTicks: 30,
                    minScale: 0,
                    maxScale: null,
                    triggers: [{ type: "RELEASE", offsetTicks: 1 }],
                },
                data: {},
            },
        }),
        onStart(battle, host, self, action) {
            const ability = next[action.get(battle)!.state.ability];

            return faceTarget(actions.setState(battle, action, { ability }), host, self);
        },
        output(battle, host, self) {
            const { round } = self.state;
            const shot = shotSnapshot(battle, host.get(battle)!, round);
            const execution = ref(self);

            for (const launch of launches) {
                if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = launch(battle, host, round.targets[0], shot);
            }

            return battle;
        },
    });

    function wolfAttack(owner: Owner): WolfAttack {
        const resolveOwner = activeOwner(owner);

        return {
            beforeHit(battle, host, execution, target, attackHit, count) {
                const vigil = resolveOwner(battle)?.get(battle);
                if (
                    !vigil ||
                    !skills.hasSkill(vigil) ||
                    vigil.skill.activation?.lifecycle !== "ACTIVE" ||
                    !hasOffense(vigil) ||
                    !blockedByPack(battle, host, target)
                ) {
                    return battle;
                }

                const ownerRef = ref(vigil);

                for (let i = 0; i < count; i++) {
                    const current = ownerRef.get(battle);
                    if (
                        current?.lifecycle !== "ACTIVE" ||
                        host.get(battle)?.lifecycle !== "ACTIVE" ||
                        execution.get(battle)?.lifecycle !== "ACTIVE" ||
                        !canReceiveHp(battle, target)
                    ) {
                        break;
                    }

                    battle = extraDamage(
                        battle,
                        host,
                        target,
                        attackHit,
                        current,
                        "MELEE",
                        skill.wolfArtsScale,
                    );
                }

                return battle;
            },
        };
    }

    function income(battle: BattleState, active: skills.Activation<Income>) {
        const { next } = active.state;
        if (Math.round(next) > battle.tick) {
            return battle;
        }

        battle = skills.setActivationState(battle, ref(active), {
            next: next + skill.intervalTicks,
        });

        return dp.modify(battle, skill.dp);
    }

    const definition: skills.Definition<object, Income, Vigil> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: (battle) => ({
                state: { next: battle.tick + skill.intervalTicks },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                const action = host.get(battle)!.action.actions.get(volley)!;

                return resetAttack(
                    actions.setState(battle, ref(action), { ability: "A" }),
                    host,
                    volley,
                );
            },
            onTick: (battle, _host, active) => income(battle, active),
            onEnd(battle, host, active, _skill, end) {
                if (end.type === "FINISHED") {
                    battle = income(battle, active);
                }

                return resetAttack(battle, host, "normal-attack");
            },
        },
    };

    return { opening, volley, definition, wolfAttack };
}
