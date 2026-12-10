import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { contactAura } from "../../../../common/aura.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import { install, ref, type Definition, type Group } from "../../../../../core/effect/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import type { Pramanix } from "./unit.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import {
    areHostile,
    hasSide,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import type { Range } from "../../../../../core/unit/capability/range/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";

type Host = Unit & Sided & Range & Occupancy;

export function enemyAura<S extends object, T extends object>(
    id: string,
    child: Definition<S, Unit & T>,
    qualifies: (target: Unit) => target is Unit & T,
) {
    return contactAura(
        id,
        child,
        (battle, source: Host) =>
            all(battle).filter(
                targeting.inRange(
                    source.position,
                    fromTiles(source.range.tiles, source.occupancy.direction),
                ),
            ),
        (battle: BattleState, source, target): target is Unit & T =>
            qualifies(target) &&
            hasSide(target) &&
            areHostile(source, target) &&
            isPresent(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target),
    );
}

export const sourcePartition: NonNullable<Group["partition"]> = (battle, source) =>
    source === null ? null : (cardForUnit(battle, source) ?? source);

export function createAuraSkill<S extends object>(
    skill: Pick<Parameters["skill"], "id" | "sp" | "cost" | "durationTicks">,
    field: Definition<S, Host>,
    normal: string,
    special: string,
) {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = install(battle, host, field, {
                    source: host,
                    scopes: [ref(active)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;

                return ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, special)
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(battle, host, normal),
        },
    } satisfies SkillDefinition<object, object, Pramanix>;
}
