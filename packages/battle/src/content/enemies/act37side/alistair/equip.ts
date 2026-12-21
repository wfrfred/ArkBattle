import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as rng from "../../../../core/battle/rng.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { get } from "../../../../core/battlefield/map/map.js";
import { at } from "../../../../core/battlefield/occupancy.js";
import { Vec2 } from "../../../../core/common/vector.js";
import { forHost } from "../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import { World, type TilePosition } from "../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { hasProfession, side } from "../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { pay } from "../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { createPrepared, faceTarget, roundHit } from "../../../common/actions/attack.js";
import { normal as normalSite } from "../../../terrain/condition.js";
import { spawn } from "../../common/summon.js";
import { selectRangedTarget } from "../../common/targeting.js";
import { enemyIds } from "../londinium-equipment/parameters.js";
import { enemyId, type Mode, type Parameters } from "./parameters.js";
import type { Alistair } from "./unit.js";

const cross = [
    [0, 1],
    [-1, 0],
    [0, 0],
    [1, 0],
    [0, -1],
] as const;
const range = fromTiles(cross, "RIGHT");

function acceptsDrop(battle: BattleState, source: Alistair, unit: Unit) {
    return (
        side("ALLY")(unit) &&
        living(unit) &&
        isPresent(unit) &&
        hasOffense(unit) &&
        hasProfession(unit) &&
        unit.definition.profession.base !== "TOKEN" &&
        unit.definition.profession.base !== "TRAP" &&
        targeting.inLayers(["GROUND"])(unit) &&
        targeting.inCategories(["DEFAULT"])(unit) &&
        allowsRestrictions(battle, source)(unit) &&
        !forHost(battle, ref(unit)).some(
            (effect) => effect.definition.group?.id === "londinium-equipment/operator",
        )
    );
}

function free(battle: BattleState, source: Alistair, tile: TilePosition) {
    const state = get(battle.battlefield.map, tile)?.state;
    if (
        !state ||
        (state.siteCondition !== null && state.siteCondition !== normalSite) ||
        state.passability === "NONE" ||
        (state.elevation === "HIGHLAND" && state.placement === "NONE")
    ) {
        return false;
    }

    const occupant = at(battle.battlefield, tile)?.occupant?.get(battle);
    if (occupant && !acceptsDrop(battle, source, occupant)) {
        return false;
    }

    return !all(battle).some(
        (unit) =>
            isPresent(unit) &&
            living(unit) &&
            (unit.definition.id === enemyId || enemyIds.some((id) => id === unit.definition.id)) &&
            Vec2.equal(World.toTile(unit.position), tile),
    );
}

function scatter(
    battle: BattleState,
    source: Alistair,
    center: TilePosition,
    drops: Parameters["drops"],
) {
    const tiles = cross
        .map((offset) => Vec2.add(center, offset))
        .filter((tile) => free(battle, source, tile));
    const order = rng.shuffle(battle, tiles);
    battle = order.state;

    for (const position of order.value) {
        const index = rng.int(battle, drops.length);
        battle = spawn(
            index.state,
            {
                position,
                plan: { startPosition: position, checkpoints: [], destination: null },
                offset: [0, 0],
                index: 0,
            },
            drops[index.value]!,
            0,
        ).state;
    }

    return battle;
}

export function createEquip(
    { id, cost, multiplier }: Mode["equip"],
    { rangeRadius, drops }: Parameters,
) {
    return createPrepared<object, { readonly center: TilePosition }, Alistair>({
        id,
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const targets = selectRangedTarget(battle, source, rangeRadius, ["GROUND", "AIR"]);
            const target = targets[0]?.get(battle);
            if (!target || source.skill.sp!.value < cost) {
                return { state: battle, value: null };
            }

            return {
                state: battle,
                value: {
                    targets,
                    hitType: "PHYSICAL",
                    data: { center: World.toTile(target.position) },
                    timing: {
                        type: "FIXED",
                        durationTicks: 110,
                        triggers: [{ type: "RELEASE", offsetTicks: 27 }],
                    },
                },
            };
        },
        onStart(battle, host, self) {
            return faceTarget(pay(battle, host, cost).state, host, self);
        },
        output(battle, host, self) {
            const source = host.get(battle)!;
            const { round } = self.state;
            const target = round.targets[0].get(battle);
            const center =
                target && isPresent(target) ? World.toTile(target.position) : round.data.center;
            const splash = all(battle)
                .filter(targeting.damage(source, (rule) => rule === camouflageRestriction)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(targeting.inRange(center, range))
                .map(ref)
                .toArray();
            const victims =
                !target ||
                !isPresent(target) ||
                splash.some((victim) => victim === round.targets[0])
                    ? splash
                    : [...splash, round.targets[0]];
            const power = resolveAttack(battle, source);

            for (const victim of victims) {
                if (!canReceiveHp(battle, victim)) {
                    continue;
                }

                battle = damage.deal(
                    battle,
                    damage.createRequest({
                        source: host.get(battle) ? host : null,
                        killer: host,
                        target: victim,
                        attackHit: roundHit(round),
                        applyWay: "RANGED",
                        parameters: { type: "PHYSICAL", attack: { power, multiplier } },
                    }),
                ).state;
            }

            return scatter(battle, host.get(battle) ?? source, center, drops);
        },
    });
}
