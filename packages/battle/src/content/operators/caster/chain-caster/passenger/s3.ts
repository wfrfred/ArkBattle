import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { Tile, World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { hatred } from "../../../../common/targeting.js";
import { candidates } from "../projectile.js";
import type { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { createStorm } from "./storm.js";
import type { Passenger } from "./unit.js";

interface Cast {
    readonly activation: skills.ActivationRef;
    readonly tile: TilePosition;
}

export function createS3(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    normal: ReturnType<typeof createNormal>,
) {
    const launch = createStorm(skill, parameters.analysis);

    function eligible(battle: BattleState, source: Passenger) {
        return candidates(battle, source).filter(targeting.inRange(source.position, skill.range));
    }

    const cast = createPrepared<object, Cast, Passenger>({
        id: "passenger/s3",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const active = source.skill.activation;
            const order = hatred(battle);
            const [target] = topK(
                eligible(battle, source),
                1,
                (a, b) => b.vitality.health.hp - a.vitality.health.hp || order(a, b),
            );
            if (active?.lifecycle !== "ACTIVE" || target === undefined) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets: [ref(target)],
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: source.occupancy.direction === "UP" ? 30 : 36,
                        triggers: [{ type: "RELEASE", offsetTicks: 8 }],
                    },
                    data: { activation: ref(active), tile: World.toTile(target.position) },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            const { round } = self.state;
            const target = round.targets[0];
            const tile = canReceiveHp(battle, target)
                ? World.toTile(target.get(battle)!.position)
                : round.data.tile;

            return launch(battle, host, Tile.center(tile), roundHit(round));
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });

    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, host) => eligible(battle, host.get(battle)!).some(() => true),
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart(battle, host, self) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                return paidCast.start(battle, host, ref(self), cast, "CAST_FAILED");
            },
            onEnd(battle, host, self, _skill, end) {
                battle = paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    cast,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );
                const unit = host.get(battle);
                if (unit?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = actions.clearCooldown(battle, ref(unit.action.actions.get(normal)!));

                return end.type === "CANCELLED" &&
                    end.reason === "CAST_FAILED" &&
                    !eligible(battle, unit).some(() => true)
                    ? skills.modify(battle, host, skill.cost, true).state
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Passenger>;

    return { action: cast, skill: definition };
}
