import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import { assertPositiveSafeInteger } from "../../../../../core/common/assert.js";
import { roundToEven } from "../../../../../core/common/math.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasLayer, resolveType } from "../../../../../core/unit/capability/layer/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import * as attack from "../../../../common/actions/attack.js";
import type { ActionSlot } from "../../../../common/actions/timed.js";
import type { Aftershocks } from "../aftershock.js";
import { selectTargets } from "../targeting.js";
import { instant, launch, type Center, type Shell } from "./projectile.js";
import type { Rosmontis } from "./unit.js";

export interface Volley {
    readonly primary: Shell;
    readonly centers: readonly Center[];
}

export function triggers(release: number, count: number): attack.AttackTriggers {
    assertPositiveSafeInteger(count, "aftershock count");
    const echo = { type: "OUTPUT" as const, offsetTicks: release };

    return [
        { type: "RELEASE", offsetTicks: release },
        echo,
        ...Array.from({ length: count - 1 }, () => echo),
    ];
}

export function output(aftershock: Shell) {
    return (
        battle: BattleState,
        host: Ref<Rosmontis>,
        self: actions.Execution<attack.State<Volley>>,
        _action: Ref<actions.Action>,
        index: number,
    ) => {
        const identity = ref(self);
        const { round } = self.state;
        const centers = round.data.centers.length
            ? round.data.centers
            : round.targets.flatMap((target) => {
                  const unit = target.get(battle);

                  return unit && canReceiveHp(battle, target)
                      ? [
                            {
                                position: unit.position,
                                air: hasLayer(unit) && resolveType(unit) === "AIR",
                            },
                        ]
                      : [];
              });
        if (centers.length === 0) {
            return actions.cancel(battle, identity, "NO_TARGET");
        }

        for (const center of centers) {
            const owner = host.get(battle);
            if (owner?.lifecycle !== "ACTIVE" || identity.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            battle = launch(
                battle,
                index === 0 ? round.data.primary : aftershock,
                {
                    source: host,
                    selectionSource: owner,
                    attack: resolveAttack(battle, owner),
                    attackHit: attack.roundHit(round),
                },
                index === 0 ? center : { position: center.position, air: false },
            );
        }

        const current = identity.get(battle);
        const owner = host.get(battle);
        if (current?.lifecycle !== "ACTIVE" || owner?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const { timing, nextTrigger } = current.state.clock;
        const schedule = timing.schedule!;
        if (!schedule[nextTrigger]) {
            return battle;
        }

        // Each wait samples the current animation speed only after the preceding salvo.
        const animation = timing.definition;
        const factor =
            animation.type === "FIXED"
                ? 1
                : Math.max(
                      animation.minScale,
                      Math.min(
                          animation.maxScale ?? Infinity,
                          actions.resolveAttackPeriod(owner) / animation.durationTicks,
                      ),
                  );
        const wait = Math.max(1, roundToEven(0.15 * TICKS_PER_SECOND * factor));
        const [first, ...tail] = schedule;
        let atTick = battle.tick;

        for (let i = nextTrigger - 1; i < tail.length; i++) {
            atTick += wait;
            tail[i] = { type: "OUTPUT", atTick };
        }

        return actions.setExecutionState(battle, identity, {
            clock: { ...current.state.clock, timing: { ...timing, schedule: [first, ...tail] } },
            round: { ...current.state.round, data: { ...current.state.round.data, centers } },
        });
    };
}

export interface Pattern {
    readonly previous: "A" | "B" | null;
}

export const slot: ActionSlot<Pattern> = {
    id: "normal-attack",
    normalAttack: true,
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: (battle) => ({ state: battle, value: { previous: null } }),
};

export function normal(
    aftershocks: Aftershocks,
    enhanced?: Shell,
): Pick<
    attack.PreparedAttackDefinition<Pattern, Volley, Rosmontis>,
    "prepare" | "onStart" | "output"
> {
    const shells = {
        A: instant("projectile_chr_rosmon_a", 1),
        B: instant("projectile_chr_rosmon_b", 1),
    };
    const timing: attack.ScaledAttackTiming = {
        type: "SCALED",
        durationTicks: 63,
        beginTicks: 0,
        minScale: 0.1,
        maxScale: null,
        triggers: triggers(16, aftershocks.count),
    };

    return {
        prepare(battle, host, self) {
            const targets = selectTargets(battle, host.get(battle)!);
            if (!targets.length) {
                return { state: battle, value: null };
            }

            let primary = enhanced;
            if (!primary) {
                let next: "A" | "B";
                if (self.state.previous === null) {
                    const roll = rng.int(battle, 2);
                    battle = roll.state;
                    next = roll.value === 0 ? "A" : "B";
                } else {
                    next = self.state.previous === "A" ? "B" : "A";
                }

                battle = actions.setState(battle, ref(self), { previous: next });
                primary = shells[next];
            }

            return {
                state: battle,
                value: { targets, timing, hitType: "PHYSICAL", data: { primary, centers: [] } },
            };
        },
        onStart: attack.faceTarget,
        output: output(instant("projectile_chr_rosmon_after_shock", aftershocks.scale)),
    };
}

export function createNormal(aftershocks: Aftershocks) {
    return attack.createPrepared<Pattern, Volley, Rosmontis>({ ...slot, ...normal(aftershocks) });
}
