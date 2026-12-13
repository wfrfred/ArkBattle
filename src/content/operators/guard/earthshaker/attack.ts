import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import type { Range } from "../../../../core/geometry/range.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import type { Blocker } from "../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import {
    resolveRange,
    type Range as UnitRange,
} from "../../../../core/unit/capability/range/index.js";
import { canReceiveHp, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import {
    all,
    removing,
    setHook,
    removeHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import * as attack from "../../../common/actions/attack.js";
import { melee } from "../../../common/targeting.js";
import { normalMeleeSlot } from "../../common/attack.js";

export type Target = Ref<Unit & Vitality>;

type Host = Sided & Offense & Blocker & Occupancy & UnitRange;

export function resolveTrait(board: Blackboard, hmrX: boolean) {
    return {
        radius: value(board, "attack@ability_range_radius"),
        splash: value(board, "attack@atk_scale_2"),
        module: hmrX
            ? { threshold: value(board, "cnt"), scale: value(board, "atk_scale_e") }
            : null,
    };
}

export type Trait = ReturnType<typeof resolveTrait>;

export function moduleScale(trait: Trait, count: number) {
    return trait.module !== null && count >= trait.module.threshold ? trait.module.scale : 1;
}

export function ground(
    battle: BattleState,
    source: Unit & Sided,
    center: WorldPosition,
    range: Range,
) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(center, range));
}

export function castTargets(
    battle: BattleState,
    source: Unit & Sided,
    primary: Target | null,
    center: WorldPosition,
    radius: number,
    extra: Iterable<Target> = [],
) {
    const targets = new Set<Target>();
    if (primary !== null) {
        targets.add(primary);
    }
    for (const target of ground(battle, source, center, [
        { type: "CIRCLE", offset: [0, 0], radius },
    ])) {
        targets.add(ref(target));
    }
    for (const target of extra) {
        targets.add(target);
    }

    return [...targets];
}

export interface Strike {
    readonly primary: Target | null;
    readonly targets: readonly Target[];
    readonly scale: number;
    readonly trait: Trait;
    readonly beforeDamage?: (battle: BattleState, target: Target, main: boolean) => BattleState;
    readonly dealSplash?: (battle: BattleState, request: damage.Request) => BattleState;
}

export function strike(
    battle: BattleState,
    host: Ref<Unit & Offense>,
    execution: actions.ExecutionRef,
    round: attack.ReleaseRound<object>,
    input: Strike,
) {
    const { primary, targets, scale, trait } = input;
    const multiplier = scale * moduleScale(trait, targets.length);
    const attackHit = attack.roundHit(round);

    for (const target of targets) {
        if (
            execution.get(battle)?.lifecycle !== "ACTIVE" ||
            host.get(battle)?.lifecycle !== "ACTIVE"
        ) {
            break;
        }
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        const main = target === primary;
        if (input.beforeDamage !== undefined) {
            battle = input.beforeDamage(battle, target, main);

            if (execution.get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (!canReceiveHp(battle, target)) {
                continue;
            }
        }

        const source = host.get(battle);
        if (source?.lifecycle !== "ACTIVE") {
            break;
        }

        const request = damage.createRequest({
            source: host,
            target,
            attackHit,
            applyWay: "MELEE",
            attackType: main ? "NORMAL" : "SPLASH",
            parameters: {
                type: "PHYSICAL",
                attack: {
                    power: resolveAttack(battle, source),
                    multiplier: multiplier * (main ? 1 : trait.splash),
                },
            },
        });
        battle =
            !main && input.dealSplash !== undefined
                ? input.dealSplash(battle, request)
                : damage.deal(battle, request).state;
    }

    return battle;
}

export function timing(release: number, durationTicks: number): attack.SingleScaledAttackTiming {
    return {
        type: "SCALED",
        beginTicks: 0,
        minScale: 0.1,
        maxScale: null,
        durationTicks,
        triggers: [{ type: "RELEASE", offsetTicks: release }],
    };
}

export function selectPrimary(
    battle: BattleState,
    host: Ref<Unit & Sided & Blocker & UnitRange & Occupancy>,
) {
    const source = host.get(battle)!;

    return { state: battle, value: melee(battle, source, resolveRange(source), 1) };
}

type Swing = actions.Execution<attack.State>;

function lockId(self: Swing) {
    return `earthshaker/primary/${self.ref.host.id}/${self.id}`;
}

export function releasePrimary(battle: BattleState, _host: Ref<Unit>, self: Swing) {
    const target = self.state.round.targets[0];

    return target.get(battle) === undefined
        ? battle
        : update(battle, target, removeHook(removing, lockId(self)));
}

export function lockPrimary<P extends object, E extends object, H extends object>(
    program: attack.Attack<P, E, H>,
): attack.Attack<P, E, H> {
    return {
        ...program,
        onStart(battle, host, self, action) {
            const execution = ref(self);
            const target = self.state.round.targets[0];
            battle = update(
                battle,
                target,
                setHook(removing, {
                    id: lockId(self),
                    priority: 0,
                    invoke: (battle, departure) => ({
                        state: actions.cancel(
                            battle,
                            execution,
                            departure.reason === "DEATH" ? "TARGET_DEAD" : "TARGET_LOST",
                        ),
                        value: undefined,
                    }),
                }),
            );

            return program.onStart?.(battle, host, self, action) ?? battle;
        },
        onEnd(battle, host, self, action, end) {
            battle = releasePrimary(battle, host, self);

            if (end.type === "CANCELLED" && end.reason === "TARGET_DEAD") {
                battle = actions.clearCooldown(battle, action);
            }

            return program.onEnd?.(battle, host, self, action, end) ?? battle;
        },
    };
}

export function splash(trait: Trait, scale: number): attack.AttackDefinition<Host>["output"] {
    return (battle, host, self) => {
        const primary = self.state.round.targets[0];
        const targets = castTargets(
            battle,
            host.get(battle)!,
            primary,
            primary.get(battle)!.position,
            trait.radius,
        );

        return strike(battle, host, ref(self), self.state.round, {
            primary,
            targets,
            scale,
            trait,
        });
    };
}

export function createNormal<H extends Host>(
    clock: attack.SingleScaledAttackTiming,
    output: attack.AttackDefinition<H>["output"],
    id = "normal-attack",
    select: attack.AttackDefinition<H>["select"] = selectPrimary,
) {
    return lockPrimary(
        attack.create<H>({
            ...normalMeleeSlot,
            id,
            hitType: "PHYSICAL",
            timing: clock,
            select,
            onStart: attack.faceTarget,
            onRelease: releasePrimary,
            output: (battle, host, self, action, index) =>
                canReceiveHp(battle, self.state.round.targets[0])
                    ? output(battle, host, self, action, index)
                    : battle,
        }),
    );
}
