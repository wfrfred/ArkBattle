import { sourceOutput } from "../../../../../core/battle/resource/hp/damage/index.js";
import { inRange } from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import * as startup from "../../../../common/actions/startup.js";
import { candidates } from "../targeting.js";
import type { Parameters } from "./parameters.js";
import type { Fartooth } from "./unit.js";

const id = "fartooth/feathershine";

function outsideBonus(host: Ref<Fartooth>, scale: number) {
    return setHook(sourceOutput, {
        id,
        priority: 0,
        invoke(battle, { request }, amount) {
            const source = host.get(battle);
            const target = request.target.get(battle);
            if (
                source?.lifecycle !== "ACTIVE" ||
                request.nature === "LOSS" ||
                target === undefined
            ) {
                return { state: battle, value: amount };
            }

            const original = fromTiles(source.definition.range.tiles, source.occupancy.direction);

            return {
                state: battle,
                value: inRange(source.position, original)(target) ? amount : amount * scale,
            };
        },
    });
}

export function createS3(skill: Extract<Parameters["skill"], { type: "S3" }>) {
    const opening = startup.create("fartooth/skill-startup", 5);
    const shot = { id, projectile: "projectile_chr_fartth_s3", collect: candidates };
    const bonus = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                const { rows, columns } = battle.battlefield.map;
                const line = Array.from(
                    { length: Math.max(rows, columns) },
                    (_, i): TilePosition => [i, 0],
                );

                return update(
                    battle,
                    host,
                    compose(setTiles(line), bonus, outsideBonus(host, skill.outsideScale)),
                );
            },
            onEnd: (battle, host) =>
                update(
                    battle,
                    host,
                    compose(
                        setTiles(host.get(battle)!.definition.range.tiles),
                        offense.removeAttackContribution(skill.id),
                        removeHook(sourceOutput, id),
                    ),
                ),
        },
    } satisfies Definition<object, object, Fartooth>;

    return { definition, shot, opening };
}
