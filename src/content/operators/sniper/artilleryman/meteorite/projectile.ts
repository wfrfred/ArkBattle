import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState, Result } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as attribute from "../../../../../core/unit/attribute.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { type Unit } from "../../../../../core/unit/index.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { damageTargets, splashTargets, type Snapshot as ShellSnapshot } from "../projectile.js";
import { NORMAL_SPLASH_RADIUS } from "../targeting.js";
import type { Meteorite } from "./unit.js";

type Target = Unit & vitality.Vitality;

const SPEED_PER_SECOND = 8;

interface Shell {
    readonly scale: number;
    readonly radius: number;
    readonly needsMain: boolean;
    readonly hitMainOnStop: boolean;
    readonly beforeImpact?: (
        battle: BattleState,
        source: Ref<Meteorite>,
        target: Ref<Target>,
    ) => BattleState;
}

interface Snapshot extends ShellSnapshot<Meteorite> {
    readonly attackBonus: number;
}

type Shot = tracking.Shot<Meteorite, Target, Snapshot>;

export type ShotRef = Ref<Shot>;

function attack(battle: BattleState, source: Meteorite, bonus: number) {
    const { offense } = source;
    // The talent is an additive ATK coefficient for this attack only.
    const stat = attribute.setContribution(offense.attack, {
        id: "meteorite/shot-talent",
        group: null,
        value: [modifier({ multiplier: bonus })],
    });

    return attribute.resolve(source.definition.offense.attack, stat, battle, source);
}

function explode(shell: Shell) {
    return function (battle: BattleState, self: Shot, mode: "SPLASH" | "MAIN") {
        const { target: main, snapshot } = self.state;
        if (shell.needsMain && !vitality.canReceiveHp(battle, main)) {
            return battle;
        }

        const candidates =
            mode === "SPLASH" ? splashTargets(battle, self.state, shell.radius) : [main];

        return damageTargets(
            battle,
            self.state,
            candidates,
            (state, owner) => attack(state, owner, snapshot.attackBonus),
            shell.scale,
            shell.beforeImpact,
        );
    };
}

export function launcher(id: string, shell: Shell) {
    const impact = explode(shell);
    const launch = tracking.standard<Meteorite, Target, Snapshot>(
        { id, speedPerSecond: SPEED_PER_SECOND, lifetimeTicks: secondsToTicks(10) },
        (battle, self, reason) => {
            if (reason === "ARRIVED") {
                return impact(battle, self, "SPLASH");
            }

            // S2's ordinary Stop has a locked-target fallback but no forced arrival splash.
            return shell.hitMainOnStop && (reason === "EXPLICIT" || reason === "EXPIRED")
                ? impact(battle, self, "MAIN")
                : battle;
        },
    );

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

export function normal() {
    return launcher("projectile_meteo", {
        scale: 1,
        radius: NORMAL_SPLASH_RADIUS,
        needsMain: false,
        hitMainOnStop: false,
    });
}
