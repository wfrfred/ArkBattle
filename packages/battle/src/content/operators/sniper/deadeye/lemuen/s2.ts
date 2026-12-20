import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { chance } from "../../../../../core/battle/rng.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { resolveSpareAmmoProbability } from "../../../../../core/effects/skill.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    canReceiveHp,
    resolveDefense,
} from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import * as attack from "../../../../common/actions/attack.js";
import * as session from "../../../../common/actions/session.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { candidates, compare } from "../targeting.js";
import {
    available,
    first,
    fugitives,
    launcher,
    slot,
    volley,
    waitForShots,
    type Flight,
    type Normal,
    type Target,
} from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Lemuen } from "./unit.js";

interface Aim {
    readonly activation: skills.ActivationRef;
    readonly spared: boolean;
    readonly power: number;
}

interface Round {
    readonly aim: Aim | null;
    readonly flight: Flight | null;
}

const aimed = tracking.standard<
    Lemuen,
    Target,
    { readonly power: number; readonly attackHit: damage.AttackHit }
>(
    { id: "projectile_chr_lemuen_s2", speedPerSecond: 12, lifetimeTicks: secondsToTicks(5) },
    (battle, self, reason) => {
        const { source, target, snapshot } = self.state;
        if ((reason !== "ARRIVED" && reason !== "EXPIRED") || !canReceiveHp(battle, target)) {
            return battle;
        }

        battle = projectileEvent.impact(battle, self, target);
        const request = damage.createRequest({
            source: source.get(battle)?.lifecycle === "ACTIVE" ? source : null,
            killer: source,
            target,
            applyWay: "RANGED",
            attackHit: snapshot.attackHit,
            parameters: { type: "PHYSICAL", attack: { power: snapshot.power } },
        });
        const formula = damage.formula(battle, request, request.source, {
            exclude: [[damage.sourceFormula, null]],
        });

        return damage.apply(damage.output(formula), { exclude: [], forbidden: new Set(["MISS"]) })
            .state;
    },
);

const beginTicks = 10;

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

function createAttack(skill: Skill) {
    const ordinary = launcher("projectile_chr_lemuen", 1, null);
    const program = attack.createPrepared<session.State, Round, Lemuen>({
        ...slot,
        id: "lemuen/s2-attack",
        initialize: session.initialize,
        prepare(battle, host, self) {
            const unit = host.get(battle)!;
            const active = unit.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            const [target] = topK(fugitives(battle, unit), 1, compare(battle));
            if (!target) {
                return {
                    state: battle,
                    value: {
                        variant: "NORMAL",
                        timing: session.timing(self.state, { ...first, maxScale: 1 }),
                        targets: topK(candidates(battle, unit), 1, compare(battle)).map(ref),
                        hitType: "PHYSICAL",
                        data: { aim: null, flight: null },
                    },
                };
            }

            return {
                state: battle,
                value: {
                    variant: "AIM",
                    timing: {
                        type: "FIXED",
                        durationTicks: beginTicks,
                        triggers: [{ type: "RELEASE", offsetTicks: beginTicks }],
                    },
                    targets: [ref(target)],
                    hitType: "PHYSICAL",
                    data: {
                        aim: { activation: ref(active), spared: false, power: 0 },
                        flight: null,
                    },
                },
            };
        },
        onStart(battle, host, self, action) {
            if (!self.state.round.data.aim) {
                return session.faceTargetOnStart(battle, host, self, action);
            }

            return attack.faceTarget(session.reset(battle, action), host, self);
        },
        output(battle, host, self) {
            const { round } = self.state;
            const { aim } = round.data;
            const target = round.targets[0];
            let flight: Flight;
            if (aim === null) {
                const result = volley(battle, host, round, ordinary);
                battle = result.state;
                flight = result.value;
            } else {
                const result = aimed(battle, host, target, {
                    power: aim.power,
                    attackHit: attack.roundHit(round),
                });
                battle = result.state;
                flight = { shots: result.value ? [result.value] : [], ready: battle.tick + 36 };
            }

            return actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: { ...round, data: { aim, flight } },
            });
        },
        afterOutput(battle, _host, self) {
            const { aim } = self.state.round.data;
            if (!aim) {
                return battle;
            }

            const result = skills.consume(battle, aim.activation, {
                requested: 1,
                amount: aim.spared ? 0 : 1,
            });

            return skills.check(result.state, aim.activation);
        },
        canFinish: () => false,
        onEnd: session.onEnd,
    });
    const action: typeof program = {
        ...program,
        onStart(battle, host, self, action) {
            battle = program.onStart!(battle, host, self, action);
            const current = ref(self).get(battle);
            if (current?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const { round } = current.state;
            const { aim } = round.data;
            if (!aim) {
                return battle;
            }

            const probability = resolveSpareAmmoProbability(battle, host);
            if (probability === 0) {
                return battle;
            }

            const sampled =
                probability === 1 ? { state: battle, value: true } : chance(battle, probability);

            return actions.setExecutionState(sampled.state, ref(self), {
                ...current.state,
                round: {
                    ...round,
                    data: { ...round.data, aim: { ...aim, spared: sampled.value } },
                },
            });
        },
        onTick(battle, host, self, action) {
            const { round } = self.state;
            const target = round.targets[0].get(battle);
            const { aim } = round.data;
            if (!target || !isPresent(target) || !canReceiveHp(battle, round.targets[0])) {
                return actions.cancel(battle, ref(self), "TARGET_LOST");
            }

            if (!aim) {
                return program.onTick(battle, host, self, action);
            }

            const elapsed = battle.tick - self.startedAtTick - beginTicks;
            if (elapsed < 0) {
                return program.onTick(battle, host, self, action);
            }

            const scale = Math.min(
                skill.maximum,
                skill.initial + Math.floor(elapsed / skill.interval) * skill.increment,
            );
            const power = offense.resolveAttack(battle, host.get(battle)!) * scale;
            if (
                elapsed < skill.aimTicks &&
                power - resolveDefense(battle, target) < target.vitality.health.hp
            ) {
                return battle;
            }

            battle = actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: {
                    ...round,
                    data: { ...round.data, aim: { ...aim, power } },
                },
            });
            battle = actions.resetCooldown(battle, action);

            return program.onTick(battle, host, ref(self).get(battle)!, action);
        },
    };

    return waitForShots(action);
}

export function createS2(skill: Skill, normal: Normal) {
    const action = createAttack(skill);
    const id = skill.id;
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
    );
    const end = compose(offense.removeAttackContribution(id), actions.removeSpeedContribution(id));
    const definition: skills.Definition<object, object, Lemuen> = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "AMMO", amount: skill.amount } }),
            operations: { STOP: (battle, _host, active) => skills.finish(battle, ref(active)) },
            onStart(battle, host, self) {
                battle = update(battle, host, start);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? attack.resetAttack(battle, host, action)
                    : battle;
            },
            onEnd(battle, host, self) {
                battle = update(battle, host, end);
                const unit = host.get(battle);
                if (unit?.lifecycle !== "ACTIVE") {
                    return battle;
                }
                if (self.duration.type === "AMMO" && self.duration.remaining === 0) {
                    return actions.clearCooldown(battle, ref(unit.action.actions.get(normal)!));
                }

                return attack.resetAttack(battle, host, normal);
            },
        },
    };

    function select(battle: BattleState, self: Lemuen) {
        const active = self.skill.activation?.lifecycle === "ACTIVE";
        const selected = session.select(
            battle,
            self,
            action,
            active && available(battle, self).some(() => true),
        );
        if (active || self.action.actions.get(action)!.execution) {
            return selected;
        }

        return { state: selected.state, value: null };
    }

    return { definition, actions: [action], select };
}
