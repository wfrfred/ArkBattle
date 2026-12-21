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
import { reportAttackImpact } from "../../../common/actions/event.js";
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

    return targets;
}

export interface Strike {
    readonly primary: Target | null;
    readonly targets: ReadonlySet<Target>;
    readonly trait: Trait;
    readonly scale: number;
}

export function prepareStrike(
    host: Ref<Unit & Offense>,
    self: actions.Execution<attack.ReleaseState>,
    { primary, targets, trait, scale }: Strike,
) {
    const execution = ref(self);
    const attackHit = attack.roundHit(self.state.round);
    const multiplier = scale * moduleScale(trait, targets.size);

    function request(battle: BattleState, target: Target) {
        const source = host.get(battle);
        if (
            source?.lifecycle !== "ACTIVE" ||
            execution.get(battle)?.lifecycle !== "ACTIVE" ||
            !canReceiveHp(battle, target)
        ) {
            return null;
        }

        const main = target === primary;

        return damage.createRequest({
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
    }

    return { attackHit, request };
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

        const strike = prepareStrike(host, self, { primary, targets, trait, scale });

        for (const target of targets) {
            const request = strike.request(battle, target);
            if (request !== null) {
                battle = reportAttackImpact(battle, ref(self), target);
                battle = damage.deal(battle, request).state;
            }
        }

        return battle;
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
