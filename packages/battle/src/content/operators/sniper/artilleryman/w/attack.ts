import type { State as BattleState, Result } from "../../../../../core/battle/index.js";
import type { Outcome } from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { modify } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import {
    create,
    faceTarget,
    roundHit,
    type AttackRound,
} from "../../../../common/actions/attack.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import { standard } from "../../../../common/projectiles/tracking.js";
import { damageTarget, splashTargets, type Snapshot } from "../projectile.js";
import { NORMAL_SPLASH_RADIUS, selectTargets } from "../targeting.js";
import type { W } from "./unit.js";

export type Target = Unit & Vitality;

export function stunTarget(
    battle: BattleState,
    source: Ref<Unit>,
    target: Ref<Target>,
    ticks: number,
) {
    return install(battle, target, stun, {
        source: source.get(battle)?.lifecycle === "ACTIVE" ? source : null,
        scopes: [],
        expiration: duration(ticks),
        enabled: true,
        resistable: true,
        durable: false,
    }).state;
}

export function afterShell(result: Result<Outcome>, launcher: Ref<W>, sp: number) {
    return sp > 0 &&
        result.value.type === "APPLIED" &&
        result.value.killed &&
        launcher.get(result.state)?.lifecycle === "ACTIVE"
        ? modify(result.state, launcher, sp, true).state
        : result.state;
}

export function shell(
    id: string,
    speedPerSecond: number,
    radius: number,
    killSp: number,
    scale: number,
    stunTicks: number,
) {
    const launch = standard<W, Target, Snapshot<W>>(
        { id, speedPerSecond, lifetimeTicks: secondsToTicks(10) },
        (battle, shot, reason) => {
            if (reason === "ELIMINATED") {
                return battle;
            }

            const { source } = shot.state;
            if (reason === "ARRIVED") {
                battle = projectileEvent.impact(battle, shot, null);
            } else if (canReceiveHp(battle, shot.state.target)) {
                battle = projectileEvent.impact(battle, shot, shot.state.target);
            }

            const targets =
                reason === "ARRIVED"
                    ? splashTargets(battle, shot.state, radius)
                    : [shot.state.target];

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }
                if (stunTicks > 0) {
                    battle = stunTarget(battle, source, target, stunTicks);

                    if (!canReceiveHp(battle, target)) {
                        continue;
                    }
                }

                battle = afterShell(
                    damageTarget(battle, shot.state, target, resolveAttack, scale),
                    source,
                    killSp,
                );
            }

            return battle;
        },
    );

    return (battle: BattleState, host: Ref<W>, round: AttackRound<object>) => {
        const owner = host.get(battle)!;

        return launch(battle, host, round.targets[0], {
            selectionSource: owner,
            cachedAttack: resolveAttack(battle, owner),
            attackHit: roundHit(round),
        });
    };
}

export const timing = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 44,
    triggers: [{ type: "RELEASE", offsetTicks: 12 }],
    minScale: 0.1,
    maxScale: 1,
} as const;

export function createNormal(killSp: number) {
    const launch = shell("projectile_chr_cqbw", 10, NORMAL_SPLASH_RADIUS, killSp, 1, 0);

    return create<W>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing,
        hitType: "PHYSICAL",
        select: (state, host) => ({ state, value: selectTargets(state, host.get(state)!) }),
        onStart: faceTarget,
        output: (battle, host, self) => launch(battle, host, self.state.round).state,
    });
}
