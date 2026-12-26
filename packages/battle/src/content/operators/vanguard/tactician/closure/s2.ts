import { dp, type Deployment } from "../../../../../core/battle/deployment/index.js";
import type { Card } from "../../../../../core/battle/deployment/deck/card/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import {
    belongsTo,
    deploymentOf,
    hasProfession,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    hasDeployable,
    type Deployable,
} from "../../../../../core/unit/capability/deployable/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, optional, ref, update, type Unit } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { trackingOutput } from "../attack.js";
import { reinforcements } from "../owner.js";
import { isRallyPoint } from "../rally-point.js";
import { mainTiming, skillTargets } from "./attack.js";
import { periodicIncome } from "./income.js";
import type { Skill } from "./parameters.js";
import { coverage, markFor, type OnMark } from "./summons/unit.js";
import type { Closure } from "./unit.js";

type S2 = Extract<Skill, { type: "S2" }>;

interface State {
    readonly moving: ReadonlySet<Ref<Card>>;
    readonly refunds: readonly { readonly target: Ref<Unit & Deployable>; readonly tick: number }[];
}

const expansion = "closure/model-expansion";

function defense(skill: S2): OnMark {
    const bonus: effects.Definition<object, Unit & vitality.Vitality> = {
        id: expansion,
        group: { type: "DEFAULT", id: expansion, priority: skill.defense },
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/defense`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.setContribution("defense", {
                        id,
                        group: null,
                        value: [modifier({ multiplier: skill.defense })],
                    }),
                    optional(
                        blocker.hasBlocker,
                        blocker.setCapacityContribution({
                            id,
                            group: null,
                            value: [{ type: "ADD", value: skill.block }],
                        }),
                    ),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/defense`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("defense", id),
                    optional(blocker.hasBlocker, blocker.removeCapacityContribution(id)),
                ),
            );
        },
    };

    return (battle, target, mark) => {
        const source = mark.get(battle)?.source?.get(battle);
        if (
            source === undefined ||
            !skills.hasSkill(source) ||
            source.skill.activation?.lifecycle !== "ACTIVE"
        ) {
            return battle;
        }

        return effects.install(battle, target, bonus, {
            source: ref(source),
            scopes: [mark, ref(source.skill.activation)],
            expiration: { type: "INFINITE" },
            enabled: true,
            durable: false,
            resistable: false,
        }).state;
    };
}

function observeDeployments(
    battle: BattleState,
    deployment: Ref<Deployment>,
    active: Ref<skills.Activation<State>>,
) {
    const id = `closure/refund/${active.host.id}`;
    battle = observers.setHook(battle, observers.removed, {
        id,
        priority: 0,
        invoke(battle, { unit, reason }) {
            const current = active.get(battle);
            if (
                current?.lifecycle === "ACTIVE" &&
                (reason === "REDEPLOY_SELF" || reason === "REDEPLOY_EXTERNAL") &&
                belongsTo(unit, deployment) &&
                hasDeployable(unit) &&
                unit.deployable.card !== null
            ) {
                battle = skills.setActivationState(battle, active, {
                    ...current.state,
                    moving: new Set(current.state.moving).add(unit.deployable.card),
                });
            }

            return { state: battle, value: undefined };
        },
    });

    return observers.setHook(battle, observers.entered, {
        id,
        priority: 0,
        invoke(battle, unit) {
            const current = active.get(battle);
            if (
                current?.lifecycle !== "ACTIVE" ||
                !belongsTo(unit, deployment) ||
                !hasDeployable(unit) ||
                unit.deployable.card === null ||
                !hasProfession(unit) ||
                unit.definition.profession.base === "TOKEN" ||
                unit.definition.profession.base === "TRAP"
            ) {
                return { state: battle, value: undefined };
            }

            const { card } = unit.deployable;
            if (current.state.moving.has(card)) {
                const moving = new Set(current.state.moving);
                moving.delete(card);
                battle = skills.setActivationState(battle, active, { ...current.state, moving });
            } else if (
                reinforcements(battle, active.host)
                    .filter(isRallyPoint)
                    .some((center) => coverage(center)(unit))
            ) {
                const refunds = [
                    ...current.state.refunds,
                    { target: ref(unit), tick: battle.tick + 1 },
                ];
                battle = skills.setActivationState(battle, active, { ...current.state, refunds });
            }

            return { state: battle, value: undefined };
        },
    });
}

function income(battle: BattleState, active: skills.Activation<State>, skill: S2) {
    battle = periodicIncome(battle, active, skill.intervalTicks, skill.periodicDp);

    const deployment = deploymentOf(active.ref.host.get(battle)!);
    if (!deployment || active.state.refunds.length === 0) {
        return battle;
    }

    for (const { target, tick } of active.state.refunds) {
        const unit = target.get(battle);
        if (
            tick === battle.tick &&
            unit?.lifecycle === "ACTIVE" &&
            effects
                .forHost(battle, target)
                .some(
                    (effect) =>
                        effect.definition.id === expansion &&
                        effect.source === active.ref.host &&
                        effect.lifecycle === "ACTIVE",
                )
        ) {
            battle = dp.modify(battle, deployment, Math.ceil(unit.deployable.cost * skill.refund));
        }
    }

    if (active.lifecycle === "ENDING") {
        return battle;
    }

    const refunds = active.state.refunds.filter(({ tick }) => tick > battle.tick);

    return skills.setActivationState(battle, ref(active), { ...active.state, refunds });
}

export function createS2(skill: S2, normal: string) {
    const opening = startup.create("closure/s2-opening", 10);
    const attack = create<Closure>({
        id: "closure/s2-attack",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "PHYSICAL",
        period: { type: "ATTACK_SPEED" },
        timing: mainTiming,
        select: (battle, host) => ({
            state: battle,
            value: skillTargets(battle, host.get(battle)!, skill.targets, []),
        }),
        onStart: faceTarget,
        output: trackingOutput({ id: "projectile_chr_closur_s2", speedPerSecond: 10 }),
    });
    const onMark = defense(skill);
    const bonus = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const definition: skills.Definition<object, State, Closure> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: { moving: new Set(), refunds: [] },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                const deployment = deploymentOf(host.get(battle)!);
                if (deployment) {
                    battle = dp.modify(battle, deployment, skill.dp);
                    battle = observeDeployments(battle, deployment, ref(active));
                }

                battle = resetAttack(update(battle, host, bonus), host, attack);

                for (const target of all(battle).filter(vitality.living)) {
                    if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                        break;
                    }

                    const mark = markFor(battle, host, target);
                    if (mark !== undefined) {
                        battle = onMark(battle, ref(target), ref(mark));
                    }
                }

                return battle;
            },
            onTick: (battle, _host, active) => income(battle, active, skill),
            onEnd(battle, host, active, _skill, end) {
                const id = `closure/refund/${host.id}`;
                battle = observers.removeHook(battle, observers.entered, id);
                battle = observers.removeHook(battle, observers.removed, id);

                if (end.type === "FINISHED") {
                    battle = income(battle, active, skill);
                }

                return resetAttack(
                    update(battle, host, offense.removeAttackContribution(skill.id)),
                    host,
                    normal,
                );
            },
        },
    };

    return { opening, attack, onMark, skill: definition };
}
