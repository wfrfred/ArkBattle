import type { State as BattleState } from "../../../core/battle/index.js";
import * as damage from "../../../core/battle/resource/hp/damage/index.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import { Vec2 } from "../../../core/common/vector.js";
import { setState, type Effect } from "../../../core/effect/index.js";
import type { WorldPosition } from "../../../core/geometry/coordinate.js";
import type { Vitality } from "../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../core/unit/index.js";

export interface Sample {
    readonly position: WorldPosition;
    readonly nextTick: number;
}

type Target = Unit & Vitality;

type DamageType = "ARTS" | "TRUE";

const intervalTicks = 2;
const maxDistance = 4;

export function start(battle: BattleState, target: Ref<Unit>): Sample {
    return { position: target.get(battle)!.position, nextTick: battle.tick + intervalTicks };
}

function settle(
    battle: BattleState,
    self: Effect<Sample, Target>,
    position: WorldPosition,
    type: DamageType,
    powerPerTile: number,
): BattleState {
    const distance = Vec2.length(Vec2.sub(position, self.state.position));
    if (distance === 0 || distance > maxDistance) {
        return battle;
    }

    const request = damage.createRequest({
        source: self.source?.get(battle)?.lifecycle === "ACTIVE" ? self.source : null,
        killer: self.source,
        target: self.ref.host,
        attackHit: null,
        attackType: "BUFF",
        applyWay: "NONE",
        parameters: { type, attack: { power: distance * powerPerTile } },
    });

    return damage.apply(damage.output(damage.formula(battle, request, null))).state;
}

export function advance(
    battle: BattleState,
    self: Effect<Sample, Target>,
    type: DamageType,
    powerPerTile: number,
): BattleState {
    if (battle.tick < self.state.nextTick) {
        return battle;
    }

    const next = start(battle, self.ref.host);
    // Damage callbacks can end the effect and sample its last displacement synchronously.
    battle = setState(battle, ref(self), next);

    return settle(battle, self, next.position, type, powerPerTile);
}

export function finish(
    battle: BattleState,
    self: Effect<Sample, Target>,
    type: DamageType,
    powerPerTile: number,
): BattleState {
    const target = self.ref.host.get(battle);

    return target?.lifecycle === "ACTIVE"
        ? settle(battle, self, target.position, type, powerPerTile)
        : battle;
}
