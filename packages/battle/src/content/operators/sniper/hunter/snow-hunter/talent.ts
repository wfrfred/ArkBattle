import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { applyColdForEnemy } from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import {
    hasOffense,
    resolveAttack,
    sampleHit,
    type Offense,
} from "../../../../../core/unit/capability/offense/index.js";
import { activationStarted } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import * as projectileEvent from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { targets } from "../targeting.js";
import type { Parameters } from "./parameters.js";

type Source = Unit & Offense;

interface Shot {
    readonly source: Ref<Source>;
    readonly target: Ref<Unit & Vitality>;
    readonly power: number;
    readonly attackHit: AttackHit;
    readonly impactTick: number;
}

export function hooks(talent: Parameters["talent"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    const definition: projectiles.Definition<Shot, projectiles.Eliminatable> &
        projectiles.Eliminatable["definition"] = {
        id: "projectile_chr_snhunt_animal",
        eliminatable: true,
        target: tracking.target,
        onTick: (battle, self) =>
            battle.tick < self.state.impactTick
                ? battle
                : projectiles.remove(battle, ref(self), "EXPIRED"),
        onEnd(battle, self, reason) {
            const { source, target, power } = self.state;
            if (reason !== "EXPIRED" || !canReceiveHp(battle, target)) {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, target, target.get(battle)!.position);
            battle = applyColdForEnemy(battle, target, source, talent.coldTicks);

            if (!canReceiveHp(battle, target)) {
                return battle;
            }

            const host = source.get(battle);
            const request = damage.createRequest({
                attackHit: self.state.attackHit,
                source: host === undefined ? null : source,
                target,
                applyWay: "RANGED",
                parameters: {
                    type: "PHYSICAL",
                    attack: {
                        power: host === undefined ? power : resolveAttack(battle, host),
                        multiplier: talent.scale,
                    },
                },
            });
            const formulated = damage.formula(battle, request, request.source, {
                exclude: [[damage.sourceFormula, null]],
            });

            return damage.apply(damage.output(formulated)).state;
        },
    };

    return Hooks.empty().set(activationStarted, {
        id: "snow-hunter/cloud-splitter",
        priority: 0,
        invoke(battle: BattleState, { host, event }) {
            const source = host.get(battle);
            if (
                source?.lifecycle !== "ACTIVE" ||
                event.ref.get(battle)?.lifecycle !== "ACTIVE" ||
                !hasOffense(source) ||
                !hasSide(source) ||
                !hasRange(source) ||
                !hasOccupancy(source)
            ) {
                return { state: battle, value: undefined };
            }

            const [target] = targets(battle, source);
            if (target === undefined) {
                return { state: battle, value: undefined };
            }

            const sampled = sampleHit(battle, source, "PHYSICAL");
            const shot = projectiles.initialize<Shot, projectiles.Eliminatable, typeof definition>(
                sampled.state,
                {
                    definition,
                    side: source.side.value,
                    position: source.position,
                    state: {
                        source: ref(source),
                        target,
                        power: resolveAttack(battle, source),
                        attackHit: sampled.value,
                        impactTick: battle.tick + 3,
                    },
                },
            );

            return {
                state: projectileEvent.launch(shot.state, shot.value, ref(source)),
                value: undefined,
            };
        },
    });
}
