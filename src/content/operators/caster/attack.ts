import type { State as BattleState } from "../../../core/battle/index.js";
import { replaceIn } from "../../../core/common/object.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import { createRng } from "../../../core/common/rng.js";
import { install, type Definition as EffectDefinition } from "../../../core/effect/index.js";
import type { TilePosition } from "../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../core/geometry/range.js";
import { resolveAttack } from "../../../core/unit/capability/offense/index.js";
import type { Vitality } from "../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../core/unit/index.js";
import { createBolt } from "../../common/projectiles/bolt.js";
import { rangeDamageCandidates } from "../../common/targeting.js";
import type { Operator } from "../common/unit.js";
import { artsDamage } from "./damage.js";

export function candidates(battle: BattleState, self: Operator, range: readonly TilePosition[]) {
    const direction = self.occupancy.direction;

    return rangeDamageCandidates(battle, self, {
        origin: self.position,
        range: direction === null ? [] : fromTiles(range, direction),
        layers: ["GROUND", "AIR"],
        categories: ["DEFAULT"],
    });
}

export interface Control {
    readonly effect: EffectDefinition<object, Unit>;
    readonly chance: number;
    readonly durationTicks: number;
    readonly resistable: boolean;
}

export function strike(
    battle: BattleState,
    host: Ref<Operator>,
    target: Ref<Unit & Vitality>,
    snapshot: {
        readonly attack: number;
        readonly multiplier: number;
        readonly control: Control | null;
        readonly penetration?: number;
    },
) {
    const { control } = snapshot;
    if (control !== null) {
        const rng = createRng(battle.execution.rngState);
        const triggered = rng.chance(control.chance);
        battle = replaceIn(battle, ["execution", "rngState"], rng.state());

        if (triggered) {
            battle = install(battle, target, control.effect, {
                source: host,
                scopes: [],
                enabled: true,
                resistable: control.resistable,
                expiration: control.resistable
                    ? {
                          type: "DURATION",
                          duration: control.durationTicks,
                          remaining: control.durationTicks,
                          rate: [],
                      }
                    : { type: "DEADLINE", tick: battle.tick + control.durationTicks },
            }).state;
        }
    }

    const unit = host.get(battle);

    return artsDamage(battle, {
        source: unit === undefined ? null : host,
        target,
        attackType: "NORMAL",
        applyWay: "RANGED",
        hitRecovery: true,
        power: unit === undefined ? snapshot.attack : resolveAttack(battle, unit),
        multiplier: snapshot.multiplier,
        penetration: snapshot.penetration ?? 0,
    }).state;
}

export function attackBolt(id: string, speed: number) {
    const launch = createBolt(id, speed, strike);

    return (
        battle: BattleState,
        self: Operator,
        target: Ref<Unit>,
        multiplier: number,
        control: Control | null,
        penetration = 0,
    ) =>
        launch(battle, ref(self), target, {
            attack: resolveAttack(battle, self),
            multiplier,
            control,
            penetration,
        });
}
