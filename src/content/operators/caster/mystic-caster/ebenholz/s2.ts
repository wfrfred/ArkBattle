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
import {
    request,
    type ActivationDefinition,
    type ActivationRef,
} from "../../../../../core/unit/capability/skill/index.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import * as timed from "../../../../common/actions/timed.js";
import { hatred } from "../../../../common/targeting.js";
import { normal } from "../../../../terrain/condition.js";
import { candidates as attackCandidates } from "../attack.js";
import { selectPair } from "../charge.js";
import type { Storage } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { inBlast, place } from "./summons/unit.js";
import type { Ebenholz } from "./unit.js";

function sites(battle: BattleState, owner: Ebenholz) {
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
                (site.siteCondition === null || site.siteCondition === normal) &&
                at(battle.battlefield, position)?.occupant == null
            );
        });
}

function select(battle: BattleState, owner: Ebenholz) {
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

export function createS2(
    { cost, remnant }: Extract<Parameters["skill"], { type: "S2" }>,
    charge: Storage,
) {
    const action = timed.create<object, { readonly activation: ActivationRef }, Ebenholz, "PLACE">({
        id: "ebenholz/place-remnants",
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
                                  durationTicks: 30,
                                  triggers: [{ type: "PLACE", offsetTicks: 11 }],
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
        onTrigger(battle, host, self) {
            const limit = 1 + host.get(battle)!.action.actions.get(charge)!.state.energy;

            for (let i = 0; i < limit; i++) {
                const unit = host.get(battle);
                if (unit?.lifecycle !== "ACTIVE" || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                const site = select(battle, unit);
                if (!site.value) {
                    break;
                }

                battle = site.state;

                if (i > 0) {
                    const stored = unit.action.actions.get(charge)!;
                    const { energy, special } = stored.state;
                    if (!energy) {
                        break;
                    }

                    battle = actions.setState(battle, ref(stored), {
                        energy: energy - 1,
                        special: Math.max(0, special - 1),
                    });
                }

                battle = place(battle, host, site.value, remnant);
            }

            return battle;
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.activation, end),
    });
    const activation: ActivationDefinition<object, object, Ebenholz> = {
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
                actions.canStart(battle, ref(owner.action.actions.get(charge)!)) &&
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
    };

    return {
        activation,
        definitions: [action],
        select: (battle: BattleState, unit: Ebenholz) => {
            if (unit.skill.activation !== null) {
                return { state: battle, value: [] };
            }

            // An execution may finish after this tick's automatic skill phase.
            const cast = request(battle, ref(unit.skill));

            return cast.value
                ? { state: cast.state, value: [] }
                : selectPair(battle, unit, "normal-attack", charge.id);
        },
    };
}
