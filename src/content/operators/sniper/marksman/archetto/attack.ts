import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { AttackHit } from "../../../../../core/battle/resource/damage.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { WorldPosition } from "../../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import {
    createPrepared,
    faceTarget,
    roundHit,
    type PreparedAttackDefinition,
    type SingleScaledAttackTiming,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { targets } from "../targeting.js";
import type { Archetto } from "./unit.js";

export type Target = Unit & Vitality;

export interface Shot {
    readonly power: number;
    readonly attackHit: AttackHit | null;
}

export const lifetimeTicks = secondsToTicks(5);

export const slot = {
    id: "normal-attack",
    normalAttack: true,
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    initialize: (battle: BattleState) => ({ state: battle, value: {} }),
} as const;

const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 36,
    minScale: 0.1,
    maxScale: null,
    triggers: [{ type: "RELEASE", offsetTicks: 17 }],
};

export function nearby(battle: BattleState, source: Archetto, position: WorldPosition) {
    return all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(position, [{ type: "CIRCLE", offset: [0, 0], radius: 1.5 }]));
}

export function hit(
    battle: BattleState,
    host: Ref<Archetto>,
    target: Ref<Target>,
    shot: Shot,
    scale: number,
) {
    if (!canReceiveHp(battle, target)) {
        return battle;
    }

    const source = host.get(battle);

    return damage.deal(
        battle,
        damage.createRequest({
            source: source === undefined ? null : host,
            killer: host,
            target,
            applyWay: "RANGED",
            attackHit: shot.attackHit,
            parameters: {
                type: "PHYSICAL",
                attack: {
                    power: source === undefined ? shot.power : resolveAttack(battle, source),
                    multiplier: scale,
                },
            },
        }),
    ).state;
}

export function arrow(id: string, speedPerSecond: number) {
    return singleTarget.create<Archetto, Shot>(
        { id, speedPerSecond, lifetimeTicks },
        (battle, host, target, shot) => hit(battle, host, target, shot, 1),
    );
}

const launch = arrow("projectile_chr_archet", 10);

export function prepare(battle: BattleState, host: Ref<Archetto>, timing: ScaledAttackTiming) {
    return {
        state: battle,
        value: {
            hitType: "PHYSICAL" as const,
            timing,
            targets: targets(battle, host.get(battle)!, 1),
            data: {},
        },
    };
}

export const normal = {
    prepare: (battle, host) => prepare(battle, host, timing),
    onStart: faceTarget,
    output: (battle, host, self) =>
        launch(battle, host, self.state.round.targets[0], {
            power: resolveAttack(battle, host.get(battle)!),
            attackHit: roundHit(self.state.round),
        }),
} satisfies Pick<
    PreparedAttackDefinition<object, object, Archetto>,
    "prepare" | "onStart" | "output"
>;

export function createNormal() {
    return createPrepared<object, object, Archetto>({ ...slot, ...normal });
}
