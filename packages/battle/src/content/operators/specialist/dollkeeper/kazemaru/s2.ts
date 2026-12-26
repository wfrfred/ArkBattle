import { topK } from "../../../../../core/common/collection/order.js";
import type { Result, State as BattleState } from "../../../../../core/battle/index.js";
import * as rng from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { get as getTile } from "../../../../../core/battlefield/map/map.js";
import { at } from "../../../../../core/battlefield/occupancy.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { undead } from "../../../../../core/effects/protection/index.js";
import { Tile, World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    add,
    all,
    initialize,
    ref,
    remove,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import {
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { inheritOwnership } from "../../../common/summon-owner.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import { normal as normalSite } from "../../../../terrain/condition.js";
import { loseHp } from "./loss.js";
import type { Parameters } from "./parameters.js";
import { createPaper } from "./summons/paper.js";
import type { Kazemaru } from "./unit.js";

interface ActivationState {
    readonly paper: Ref<Unit> | null;
}

function selectTile(
    battle: BattleState,
    unit: Kazemaru,
    area: readonly TilePosition[],
): Result<TilePosition | null> {
    const candidates = area
        .map((offset) => Vec2.add(unit.occupancy.tile, offset))
        .filter((position) => {
            const tile = getTile(battle.battlefield.map, position);

            return (
                tile !== undefined &&
                (tile.state.placement === "MELEE" || tile.state.placement === "ALL") &&
                (tile.state.siteCondition === null || tile.state.siteCondition === normalSite) &&
                at(battle.battlefield, position)?.occupant == null
            );
        });
    if (candidates.length === 0) {
        return { state: battle, value: null };
    }

    const eligible = all(battle)
        .filter(targeting.damage(unit)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter((target) =>
            candidates.some((pos) => Vec2.equal(pos, World.toTile(target.position))),
        );
    const preferred = topK(eligible, 1, hatred(battle))[0];

    if (preferred !== undefined) {
        return { state: battle, value: World.toTile(preferred.position) };
    }

    const selected = rng.int(battle, candidates.length);

    return { state: selected.state, value: candidates[selected.value]! };
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    area: readonly TilePosition[],
) {
    const paper = createPaper(skill);
    const { id } = skill;

    return {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: { paper: null },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, activation) {
                const reference = skills.ref(activation);
                const guard = effects.install(battle, host, undead, {
                    source: host,
                    scopes: [reference],
                    expiration: { type: "INFINITE" },
                    resistable: false,
                    durable: false,
                    enabled: true,
                });
                battle = guard.state;
                const body = host.get(battle);
                if (body?.lifecycle !== "ACTIVE" || reference.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = loseHp(battle, host, body.vitality.health.hp * skill.hpRatio);

                if (guard.value !== null) {
                    battle = effects.remove(battle, guard.value);
                }

                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    reference.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = resetAttack(battle, host, "normal-attack");

                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    reference.get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = update(
                    battle,
                    host,
                    setAttackContribution({
                        id,
                        group: null,
                        value: [modifier({ multiplier: skill.attackBonus })],
                    }),
                );

                const selected = selectTile(battle, host.get(battle)!, area);
                battle = selected.state;

                if (selected.value === null) {
                    return battle;
                }

                const position = selected.value;
                const created = initialize(battle, {
                    definition: paper,
                    position: Tile.center(position),
                    hooks: Hooks.empty(),
                    initial: {
                        occupancy: { tile: position, direction: "RIGHT" },
                        facing: { direction: "RIGHT" },
                    },
                });
                battle = created.state;

                if (reference.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = skills.setActivationState(battle, reference, {
                    paper: ref(created.value),
                });

                return add(battle, inheritOwnership(created.value, host.get(battle)));
            },
            onEnd(battle, host, self) {
                battle = update(battle, host, removeAttackContribution(id));

                if (self.state.paper !== null) {
                    battle = remove(battle, self.state.paper, { reason: "SCRIPT" });
                }

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, "normal-attack")
                    : battle;
            },
        },
    } satisfies skills.Definition<object, ActivationState, Kazemaru>;
}
