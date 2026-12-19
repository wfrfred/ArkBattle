import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as attack from "../../../../common/actions/attack.js";
import * as session from "../../../../common/actions/session.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { candidates, compare, eligible } from "../targeting.js";
import { wanted } from "./talent.js";
import type { Lemuen } from "./unit.js";

export type Target = Unit & Vitality;

export function fugitives(battle: BattleState, self: Lemuen) {
    return eligible(battle, self).filter((target) => wanted(battle, ref(self), target));
}

export function available(battle: BattleState, self: Lemuen) {
    return candidates(battle, self)
        .concat(() => fugitives(battle, self))
        .distinct(ref);
}

export const first: attack.SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 8,
    durationTicks: 81,
    triggers: [{ type: "RELEASE", offsetTicks: 5 }],
    minScale: 0,
    maxScale: null,
};

export const slot = {
    normalAttack: true,
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
} as const;

interface Shot {
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

function checkRecovery(amount: number): effects.Definition<object, Target> {
    return {
        id: "lemuen/recovery-check",
        group: null,
        initialize: () => ({}),
        onTick(battle, self) {
            const source = self.source?.get(battle);
            battle = effects.remove(battle, ref(self));

            return source !== undefined &&
                skills.hasSkill(source) &&
                canReceiveHp(battle, self.ref.host)
                ? skills.modify(battle, ref(source), amount, false).state
                : battle;
        },
    };
}

export function launcher(id: string, multiplier: number, recovery: number | null) {
    const check = recovery === null ? null : checkRecovery(recovery);

    return tracking.standard<Lemuen, Target, Shot>(
        { id, speedPerSecond: 12, lifetimeTicks: secondsToTicks(5) },
        (battle, self, reason) => {
            const { source, target, snapshot } = self.state;
            if ((reason !== "ARRIVED" && reason !== "EXPIRED") || !canReceiveHp(battle, target)) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, target);

            if (check) {
                battle = effects.install(battle, target, check, {
                    source,
                    scopes: [],
                    expiration: effects.duration(secondsToTicks(0.1)),
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            const unit = source.get(battle);
            const live = unit?.lifecycle === "ACTIVE";

            return damage.deal(
                battle,
                damage.createRequest({
                    source: live ? source : null,
                    killer: source,
                    target,
                    applyWay: "RANGED",
                    attackHit: snapshot.attackHit,
                    parameters: {
                        type: "PHYSICAL",
                        attack: {
                            power: live ? resolveAttack(battle, unit) : snapshot.power,
                            multiplier,
                        },
                    },
                }),
            ).state;
        },
    );
}

export interface Flight {
    readonly shots: readonly Ref<projectiles.Projectile>[];
    readonly ready: number;
}

export function volley(
    battle: BattleState,
    host: Ref<Lemuen>,
    round: attack.AttackRound<object>,
    launch: ReturnType<typeof launcher>,
) {
    const snapshot = {
        power: resolveAttack(battle, host.get(battle)!),
        attackHit: attack.roundHit(round),
    };
    const shots: Ref<projectiles.Projectile>[] = [];

    for (const target of round.targets) {
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        const fired = launch(battle, host, target, snapshot);
        battle = fired.state;

        if (fired.value !== null) {
            shots.push(fired.value);
        }
    }

    return { state: battle, value: { shots, ready: battle.tick + secondsToTicks(0.45) } };
}

// 发射后按最短后段和本轮在途弹结束，动画预算只决定发射前的缩放。
export function waitForShots<P extends object, E extends { readonly flight: Flight | null }>(
    program: attack.Attack<P, E, Lemuen>,
): attack.Attack<P, E, Lemuen> {
    return {
        ...program,
        onTick(battle, host, self, action) {
            const { flight } = self.state.round.data;
            if (!flight) {
                return program.onTick(battle, host, self, action);
            }

            return battle.tick >= flight.ready &&
                flight.shots.every((shot) => shot.get(battle) === undefined)
                ? actions.finish(battle, ref(self))
                : battle;
        },
    };
}

export function createNormal(recovery: number | null) {
    const launch = launcher("projectile_chr_lemuen", 1, recovery);
    const normal = waitForShots(
        attack.createPrepared<session.State, { readonly flight: Flight | null }, Lemuen>({
            ...slot,
            id: "normal-attack",
            initialize: session.initialize,
            prepare(battle, host, self) {
                return {
                    state: battle,
                    value: {
                        timing: session.timing(self.state, first),
                        hitType: "PHYSICAL",
                        targets: topK(available(battle, host.get(battle)!), 1, compare(battle)).map(
                            ref,
                        ),
                        data: { flight: null },
                    },
                };
            },
            onStart: session.faceTargetOnStart,
            output(battle, host, self) {
                const { round } = self.state;
                const fired = volley(battle, host, round, launch);

                return actions.setExecutionState(fired.state, ref(self), {
                    ...self.state,
                    round: { ...round, data: { flight: fired.value } },
                });
            },
            canFinish: () => false,
            onEnd(battle, host, self, action, end) {
                if (end.type === "CANCELLED") {
                    for (const shot of self.state.round.data.flight?.shots ?? []) {
                        if (shot.get(battle)?.lifecycle === "ACTIVE") {
                            battle = projectiles.remove(battle, shot, "EXPLICIT");
                        }
                    }
                }

                return session.onEnd(battle, host, self, action, end);
            },
        }),
    );

    return normal;
}

export type Normal = ReturnType<typeof createNormal>;
