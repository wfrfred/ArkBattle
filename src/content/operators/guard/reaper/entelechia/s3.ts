import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { contains } from "../../../../../core/battlefield/map/map.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { Tile, World, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { profession } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import {
    resolveRange,
    resolveRangeTiles,
    setTiles,
} from "../../../../../core/unit/capability/range/index.js";
import type { Definition, ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, update } from "../../../../../core/unit/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import { create as createStartup } from "../../../../common/actions/startup.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { behavior, targets } from "../attack.js";
import { normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { clearCandles, isCandle, summon } from "./summons/heartcandle/unit.js";
import type { Entelechia } from "./unit.js";

type S3 = Extract<Parameters["skill"], { type: "S3" }>;

const excluded = profession(["TRAP", "TOKEN"], false);

function attackTargets(battle: BattleState, source: Entelechia) {
    const candles = all(battle)
        .filter(living)
        .filter(isPresent)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(source.position, resolveRange(source)))
        .filter((unit) => isCandle(battle, unit))
        .map(ref);

    return [...new Set([...targets(battle, source), ...candles])];
}

function lightCandles(
    battle: BattleState,
    host: Ref<Entelechia>,
    activation: ActivationRef,
    skill: S3,
) {
    const source = host.get(battle)!;
    const candidates = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(source.position, resolveRange(source)))
        .filter((target) => !excluded(target));
    const targets = topK(
        candidates,
        skill.count,
        (a, b) => b.vitality.health.hp - a.vitality.health.hp,
    ).map(ref);

    for (const target of targets) {
        const current = host.get(battle);
        if (current?.lifecycle !== "ACTIVE" || activation.get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }

        const original = target.get(battle);
        const direction = current.occupancy.direction;
        if (!original || !living(original) || direction === null) {
            continue;
        }

        const tiles = resolveRangeTiles(current)
            .map((offset) =>
                Vec2.add(World.toTile(current.position), Tile.rotate(offset, direction)),
            )
            .filter((tile) => contains(battle.battlefield.map, tile));
        const [tile] = topK(
            tiles,
            1,
            (a, b) =>
                Vec2.distanceSquared(a, original.position) -
                    Vec2.distanceSquared(b, original.position) ||
                Vec2.distanceSquared(a, current.position) -
                    Vec2.distanceSquared(b, current.position),
        );
        if (tile) {
            battle = summon(battle, original, activation, tile, skill);
        }
    }

    return battle;
}

export function createS3(skill: S3, normal: string, baseRange: readonly TilePosition[]) {
    const { id } = skill;
    const startup = createStartup("entelechia/s3-startup", 10);
    const attack = createPrepared<object, object, Entelechia>({
        ...normalMeleeSlot,
        id: "entelechia/s3-attack",
        ...behavior<Entelechia>(
            { ...normalTiming, triggers: [{ type: "RELEASE", offsetTicks: 14 }] },
            attackTargets,
        ),
    });
    const apply = compose(
        setTiles(skill.range),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        actions.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ addition: skill.speed })],
        }),
    );
    const clear = compose(
        setTiles(baseRange),
        offense.removeAttackContribution(id),
        actions.removeSpeedContribution(id),
    );
    const definition: Definition<object, object, Entelechia> = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: startup.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = resetAttack(update(battle, host, apply), host, attack);

                return ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? lightCandles(battle, host, ref(self), skill)
                    : battle;
            },
            onEnd(battle, host) {
                battle = resetAttack(update(battle, host, clear), host, normal);

                return clearCandles(battle);
            },
        },
    };

    return { skill: definition, attack, startup };
}
