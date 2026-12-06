import type { State as BattleState } from "../../../core/battle/index.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import * as rng from "../../../core/battle/rng.js";
import {
    duration,
    install,
    type Definition as EffectDefinition,
} from "../../../core/effect/index.js";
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
        const { state: nextState, value: triggered } = rng.chance(battle, control.chance);
        battle = nextState;

        if (triggered) {
            battle = install(battle, target, control.effect, {
                source: host,
                scopes: [],
                enabled: true,
                resistable: control.resistable,
                expiration: control.resistable
                    ? duration(control.durationTicks)
                    : { type: "DEADLINE", tick: battle.tick + control.durationTicks },
            }).state;
        }
    }

    const attacker = host.get(battle);

    return artsDamage(battle, {
        source: attacker === undefined ? null : host,
        power: attacker === undefined ? snapshot.attack : resolveAttack(battle, attacker),
        target,
        attackType: "NORMAL",
        applyWay: "RANGED",
        hitRecovery: true,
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
