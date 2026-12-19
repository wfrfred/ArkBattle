import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState, Result } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as attribute from "../../../../../core/unit/attribute.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { type Unit } from "../../../../../core/unit/index.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { damageTargets, splashTargets, type Snapshot as ShellSnapshot } from "../projectile.js";
import { NORMAL_SPLASH_RADIUS } from "../targeting.js";
import type { Meteorite } from "./unit.js";

type Target = Unit & vitality.Vitality;

export const flight = { speedPerSecond: 8, lifetimeTicks: secondsToTicks(10) };

export interface Snapshot extends ShellSnapshot<Meteorite> {
    readonly attackBonus: number;
}

type Shot = tracking.Shot<Meteorite, Target, Snapshot>;

export type ShotRef = Ref<Shot>;

export function attack(battle: BattleState, source: Meteorite, bonus: number) {
    const { offense } = source;
    // The talent is an additive ATK coefficient for this attack only.
    const stat = attribute.setContribution(offense.attack, {
        id: "meteorite/shot-talent",
        group: null,
        value: [modifier({ multiplier: bonus })],
    });

    return attribute.resolve(source.definition.offense.attack, stat, battle, source);
}

export function launcher(
    launch: ReturnType<typeof tracking.standard<Meteorite, Target, Snapshot>>,
) {
    return (
        battle: BattleState,
        host: Ref<Meteorite>,
        targetRef: Ref<Target>,
        attackBonus: number,
        attackHit: AttackHit,
    ): Result<ShotRef | null> => {
        const source = host.get(battle);
        const target = targetRef.get(battle);
        if (
            source?.lifecycle !== "ACTIVE" ||
            target?.lifecycle !== "ACTIVE" ||
            !vitality.isAlive(target)
        ) {
            return { state: battle, value: null };
        }

        return launch(battle, host, targetRef, {
            selectionSource: source,
            cachedAttack: attack(battle, source, attackBonus),
            attackBonus,
            attackHit,
        });
    };
}

export function splashLauncher(id: string, scale: number, radius: number) {
    const launch = tracking.standard<Meteorite, Target, Snapshot>(
        { id, ...flight },
        (battle, shot, reason) => {
            if (reason !== "ARRIVED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, shot, null);

            return damageTargets(
                battle,
                shot.state,
                splashTargets(battle, shot.state, radius),
                (state, owner) => attack(state, owner, shot.state.snapshot.attackBonus),
                scale,
            );
        },
    );

    return launcher(launch);
}

export function normal() {
    return splashLauncher("projectile_meteo", 1, NORMAL_SPLASH_RADIUS);
}
