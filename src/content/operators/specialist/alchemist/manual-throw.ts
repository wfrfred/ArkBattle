import type { Result, State as BattleState } from "../../../../core/battle/index.js";
import { contains } from "../../../../core/battlefield/map/map.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import { Tile, type WorldPosition } from "../../../../core/geometry/coordinate.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import { fromVector, turn } from "../../../../core/unit/capability/facing/index.js";
import { resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { resolveRangeTiles, type Range } from "../../../../core/unit/capability/range/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import {
    createRelease,
    resetAttack,
    type ScaledAttackTiming,
    type ReleaseAttackDefinition,
} from "../../../common/actions/attack.js";
import * as paidCast from "../../../common/actions/paid-cast.js";
import { targets } from "./attack.js";
import type { Operator } from "../../common/unit.js";
import type { AlchemyUnit } from "./alchemy-unit.js";

export interface Cast {
    readonly activation: skills.ActivationRef;
    readonly target: Ref<Unit> | null;
    readonly destination: WorldPosition;
}

export function forwardTile(battle: BattleState, host: Unit & Range & Occupancy): WorldPosition {
    const direction = host.occupancy.direction;
    const offsets = resolveRangeTiles(host)
        .filter(([x, y]) => x >= 0 && y === 0)
        .sort((a, b) => b[0] - a[0]);
    if (direction !== null) {
        for (const offset of offsets) {
            const position = Vec2.add(host.occupancy.tile, Tile.rotate(offset, direction));
            if (contains(battle.battlefield.map, position)) {
                return Tile.center(position);
            }
        }
    }

    return host.position;
}

export function createManualThrow<
    H extends Operator & actions.ActionCapability & skills.SkillCapability,
>(
    skill: { readonly id: string; readonly sp: skills.SpDefinition; readonly cost: number },
    normal: Pick<actions.Definition, "id">,
    parameters: {
        readonly id: string;
        readonly timing: ScaledAttackTiming;
        readonly faceDestination: boolean;
    },
    launch: (
        battle: BattleState,
        host: Ref<H>,
        destination: WorldPosition,
        attack: number,
    ) => Result<Ref<AlchemyUnit> | null>,
) {
    return createManualCast<H, Cast>(skill, normal, {
        id: parameters.id,
        prepare(battle, host) {
            const unit = host.get(battle)!;
            const active = unit.skill.activation;
            if (active?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            const target = targets(battle, unit, true)[0] ?? null;

            return {
                state: battle,
                value: {
                    hitType: null,
                    timing: parameters.timing,
                    data: {
                        activation: ref(active),
                        target,
                        destination: target?.get(battle)?.position ?? forwardTile(battle, unit),
                    },
                },
            };
        },
        ...(parameters.faceDestination
            ? {
                  onStart(battle, host, self) {
                      const unit = host.get(battle)!;
                      const destination = self.state.round.data.destination;
                      const direction = fromVector(Vec2.sub(destination, unit.position));

                      return direction === null ? battle : turn(battle, host, direction);
                  },
              }
            : {}),
        output(battle, host, self) {
            const { destination, target } = self.state.round.data;

            return launch(
                battle,
                host,
                target?.get(battle)?.position ?? destination,
                resolveAttack(battle, host.get(battle)!),
            ).state;
        },
    });
}

export function createManualCast<
    H extends Operator & actions.ActionCapability & skills.SkillCapability,
    C extends { readonly activation: skills.ActivationRef },
>(
    skill: { readonly id: string; readonly sp: skills.SpDefinition; readonly cost: number },
    normal: Pick<actions.Definition, "id">,
    program: Pick<ReleaseAttackDefinition<object, C, H>, "id" | "prepare" | "onStart" | "output">,
) {
    const cast = createRelease<object, C, H>({
        ...program,
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        onEnd(battle, _host, self, _action, end) {
            const { activation } = self.state.round.data;

            return paidCast.endActivation(battle, activation, end);
        },
    });

    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, active) {
                battle = resetAttack(battle, host, cast);

                return paidCast.start(battle, host, ref(active), cast, "INTERRUPTED");
            },
            onEnd(battle, host, active) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    cast,
                    (state) => state.round.data.activation,
                    "MODE_CHANGED",
                );
                const current = host.get(battle);

                return current?.lifecycle === "ACTIVE"
                    ? actions.clearCooldown(battle, ref(current.action.actions.get(normal.id)!))
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, H>;

    return { action: cast, skill: definition };
}
