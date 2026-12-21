import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { resolveType } from "../../../../core/unit/capability/layer/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { hpRatio, living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, tick, type Unit } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import * as projectileEvent from "../../../common/projectiles/event.js";
import { hatred, retainPrimary } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { createCharge } from "./projectile.js";

type Target = Ref<Unit & Vitality>;

interface Mode {
    readonly triple: boolean;
    readonly pausedAt: number;
    readonly inactive: actions.Action["cooldown"];
}

interface Cast {
    readonly marks: readonly Target[];
    readonly charges: readonly Ref<projectiles.Projectile>[];
}

function tripleTargets(battle: BattleState, source: Unit & Host, radius: number, input: Target) {
    const candidates = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]));
    const ordered = [...topK(candidates, 128, hatred(battle))];
    let front = 0;

    for (const [index, candidate] of ordered.entries()) {
        if (resolveType(candidate) === "AIR") {
            ordered[index] = ordered[front]!;
            ordered[front++] = candidate;
        }
    }

    return retainPrimary(battle, ordered.slice(0, 3).map(ref), input);
}

const c4Id = "C4";

export function isTriple(self: actions.ActionCapability) {
    return (self.action.actions.get(c4Id)!.state as Mode).triple;
}

export function createC4({ rangeRadius, c4 }: Parameters) {
    const select = selectBlockerOrRangedTarget(rangeRadius, ["GROUND"]);
    const charge = createCharge(c4.attackScale);
    const delay = secondsToTicks(0.6);
    const skill = createPrepared<Mode, Cast, Host>({
        id: c4Id,
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: c4.cooldownTicks },
        initialize: (battle) => ({
            state: battle,
            value: {
                triple: false,
                pausedAt: battle.tick,
                inactive: { periodTicks: c4.cooldownTicks, readyAtTick: battle.tick },
            },
        }),
        prepare(battle, host, self) {
            const selected = select(battle, host);
            battle = selected.state;
            const input = selected.value[0];
            if (input === undefined) {
                return { state: battle, value: null };
            }

            const marks = self.state.triple
                ? tripleTargets(battle, host.get(battle)!, c4.radius, input)
                : [input];

            return {
                state: battle,
                value: {
                    targets: [input],
                    variant: self.state.triple ? "TRIPLE_MARK" : "SINGLE_MARK",
                    hitType: "PHYSICAL",
                    timing: {
                        type: "FIXED",
                        durationTicks: delay,
                        triggers: [{ type: "RELEASE", offsetTicks: delay }],
                    },
                    data: { marks, charges: [] },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const source = host.get(battle)!;
            const { round } = self.state;
            const charges: Ref<projectiles.Projectile>[] = [];
            const power = resolveAttack(battle, source);

            for (const mark of round.data.marks) {
                const target = mark.get(battle);
                if (target === undefined || !living(target)) {
                    continue;
                }

                const created = projectiles.initialize(battle, {
                    definition: charge,
                    side: source.side.value,
                    position: target.position,
                    state: {
                        source: host,
                        target: mark,
                        attackHit: roundHit(round),
                        power,
                        expiresAt: battle.tick + secondsToTicks(3.2),
                    },
                });
                battle = projectileEvent.launch(created.state, created.value, null);
                charges.push(ref(created.value));
            }

            return actions.setExecutionState(battle, ref(self), {
                ...self.state,
                round: { ...round, data: { ...round.data, charges } },
            });
        },
        canFinish: (battle, _host, self) =>
            self.state.round.data.charges.every((shot) => shot.get(battle) === undefined),
        onEnd(battle, _host, self, action) {
            for (const shot of self.state.round.data.charges) {
                battle = projectiles.remove(battle, shot, "EXPLICIT");
            }

            return actions.resetCooldown(battle, action);
        },
    });

    return silenceableAction(skill, "BLOCK_START");
}

export function switchMode(skill: ReturnType<typeof createC4>) {
    return Hooks.empty().set(tick, {
        id: "cqbw_t_1",
        priority: 0,
        invoke(battle, previous) {
            const self = ref(previous).get(battle)!;
            if (!living(self) || !actions.hasAction(self)) {
                return { state: battle, value: undefined };
            }

            const ability = self.action.actions.get(skill)!;
            const triple = hpRatio(self) <= 0.5;
            if (triple === ability.state.triple) {
                return { state: battle, value: undefined };
            }

            battle = actions.cancelForUnit(battle, ref(self), "MODE_CHANGED");
            const current = ref(ability).get(battle);
            if (current !== undefined) {
                const { inactive, pausedAt } = current.state;
                battle = actions.setState(battle, ref(current), {
                    triple,
                    pausedAt: battle.tick,
                    inactive: current.cooldown,
                });
                battle = actions.setCooldown(battle, ref(current), {
                    ...inactive,
                    readyAtTick: inactive.readyAtTick + (battle.tick - pausedAt),
                });
            }

            return { state: battle, value: undefined };
        },
    });
}
