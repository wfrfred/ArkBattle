import { secondsToTicks } from "../../../core/tick.js";
import type { State as BattleState } from "../../../core/battle/index.js";
import * as damage from "../../../core/battle/resource/hp/damage/index.js";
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
import * as singleTarget from "../../common/projectiles/single-target.js";
import { rangeDamageCandidates } from "../../common/targeting.js";
import type { Operator } from "../common/unit.js";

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

    const request = damage.createRequest({
        source: attacker === undefined ? null : host,
        target,
        applyWay: "RANGED",
        parameters: {
            type: "ARTS",
            attack: {
                power: attacker === undefined ? snapshot.attack : resolveAttack(battle, attacker),
                multiplier: snapshot.multiplier,
            },
            penetration: { fixed: attacker === undefined ? 0 : (snapshot.penetration ?? 0) },
        },
    });

    return damage.applyDamage(request, damage.calculateDamage(battle, request, null), null).state;
}

export function attackProjectile(id: string, speed: number) {
    const launch = singleTarget.create(
        { id, speedPerSecond: speed, lifetimeTicks: secondsToTicks(10) },
        strike,
    );

    return (
        battle: BattleState,
        self: Operator,
        target: Ref<Unit & Vitality>,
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
