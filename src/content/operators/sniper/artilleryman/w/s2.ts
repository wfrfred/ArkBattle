import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import { get as getTile } from "../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../core/battlefield/occupancy.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { Tile, World } from "../../../../../core/geometry/coordinate.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { resolveType } from "../../../../../core/unit/capability/layer/index.js";
import { resolveRangeTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition, ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import * as timed from "../../../../common/actions/timed.js";
import { hatred } from "../../../../common/targeting.js";
import { normal } from "../../../../terrain/condition.js";
import { attackCandidates } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import { inBlast, place } from "./summons/unit.js";
import type { W } from "./unit.js";

function sites(battle: BattleState, owner: W) {
    const { tile, direction } = owner.occupancy;
    if (direction === null) {
        return [];
    }

    return resolveRangeTiles(owner)
        .map((offset) => Vec2.add(tile, Tile.rotate(offset, direction)))
        .filter((position) => {
            const site = getTile(battle.battlefield.map, position)?.state;

            return (
                site !== undefined &&
                site.placement !== "NONE" &&
                site.passability !== "NONE" &&
                (site.siteCondition === null || site.siteCondition === normal) &&
                at(battle.battlefield, position)?.occupant == null
            );
        });
}

function select(battle: BattleState, owner: W) {
    const candidates = sites(battle, owner);
    if (candidates.length === 0) {
        return { state: battle, value: null };
    }

    const enemies = attackCandidates(battle, owner)
        .filter((enemy) => resolveType(enemy) === "GROUND")
        .toArray();
    const occupied = enemies.filter((enemy) =>
        candidates.some((tile) => Vec2.equal(tile, World.toTile(enemy.position))),
    );
    const preferred = topK(occupied, 1, hatred(battle))[0];
    if (preferred !== undefined) {
        return { state: battle, value: World.toTile(preferred.position) };
    }

    const nearby = candidates.filter((tile) => enemies.some(inBlast(Tile.center(tile))));
    const pool = nearby.length > 0 ? nearby : candidates;
    const roll = rng.int(battle, pool.length);

    return { state: roll.state, value: pool[roll.value]! };
}

export function createS2({ id, cost, sp, mine }: Extract<Parameters["skill"], { type: "S2" }>) {
    const action = timed.create<object, { readonly activation: ActivationRef }, W, "PLACE">({
        id: "w/place-mine",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        scalePeriod: null,
        initialize: (state) => ({ state, value: {} }),
        prepare(state, host) {
            const active = host.get(state)!.skill.activation;

            return {
                state,
                value:
                    active?.lifecycle === "ACTIVE"
                        ? {
                              timing: {
                                  type: "FIXED",
                                  durationTicks: 84,
                                  triggers: [{ type: "PLACE", offsetTicks: 8 }],
                              },
                              round: { activation: ref(active) },
                          }
                        : null,
            };
        },
        onStart: (battle, host) =>
            actions.resetCooldown(
                battle,
                ref(host.get(battle)!.action.actions.get("normal-attack")!),
            ),
        onTrigger(battle, host) {
            const { state, value } = select(battle, host.get(battle)!);

            return value === null ? state : place(state, host, value, mine);
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.activation, end),
    });
    const skill: Definition<object, object, W> = {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            accepts(battle, host) {
                const owner = host.get(battle)!;

                return (
                    actions.canStart(battle, ref(owner.action.actions.get("normal-attack")!)) &&
                    sites(battle, owner).length > 0
                );
            },
            onStart: (battle, host, active) =>
                paidCast.start(battle, host, ref(active), action, "INTERRUPTED"),
            onEnd: (battle, host, active) =>
                paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    action,
                    (state) => state.round.activation,
                    "INTERRUPTED",
                ),
        },
    };

    return { action, skill };
}
