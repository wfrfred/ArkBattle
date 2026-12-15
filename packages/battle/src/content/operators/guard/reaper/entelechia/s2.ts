import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { get as getTile } from "../../../../../core/battlefield/map/map.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { forceDisarm } from "../../../../../core/effects/abnormal/index.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { hasBlocker } from "../../../../../core/unit/capability/blocking/blocker/index.js";
import {
    hasSide,
    hasProfession,
    side,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { permanent } from "./effect.js";
import type { Parameters } from "./parameters.js";
import type { Entelechia } from "./unit.js";

type S2 = Extract<Parameters["skill"], { type: "S2" }>;

function lastAlly(battle: BattleState, source: Unit) {
    const allies = all(battle)
        .filter(living)
        .filter(isPresent)
        .filter(side("ALLY"))
        .filter(hasProfession)
        .filter(
            (target) => ref(target) !== ref(source) && target.definition.profession.base !== "TRAP",
        )
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(allowsRestrictions(battle, source))
        .filter(
            (target) =>
                getTile(battle.battlefield.map, World.toTile(target.position))?.state.elevation ===
                "LOWLAND",
        );

    return topK(allies, 1, (a, b) => b.ref.id - a.ref.id)[0];
}

function scythe(
    skill: S2,
): effects.Definition<{ readonly timer: PeriodicTimer; readonly installedAt: number }, Unit> {
    const area = fromTiles(skill.range, "RIGHT");
    const id = "entelechia/blood-scythe";

    return {
        id,
        group: { id, type: "DEFAULT", priority: 0 },
        initialize: (battle) => ({
            timer: periodic(skill.intervalTicks),
            installedAt: battle.tick,
        }),
        onTick(battle, self) {
            if (battle.tick === self.state.installedAt) {
                return battle;
            }

            const { timer, triggered } = advance(self.state.timer, 1);
            battle = effects.setState(battle, ref(self), { ...self.state, timer });

            if (!triggered) {
                return battle;
            }

            const center = self.ref.host.get(battle)!;
            const source = self.source?.get(battle);
            if (source?.lifecycle !== "ACTIVE" || !hasOffense(source) || !hasSide(source)) {
                return battle;
            }

            const airborne = hasBlocker(center) && center.blocker.rule.layers.includes("AIR");
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(airborne ? ["GROUND", "AIR"] : ["GROUND"]))
                .filter(targeting.inRange(center.position, area))
                .map(ref)
                .toArray();
            const host = ref(source);

            for (const target of targets) {
                const current = host.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                const request = damage.createRequest({
                    source: host,
                    target,
                    applyWay: "ALL",
                    attackHit: null,
                    parameters: {
                        type: "PHYSICAL",
                        attack: { power: resolveAttack(battle, current), multiplier: skill.scale },
                    },
                });
                battle = damage.deal(battle, request).state;
            }

            return battle;
        },
    };
}

export function createS2(skill: S2, normal: string): Definition<object, object, Entelechia> {
    const ally = scythe(skill);
    const own = effects.composeEffect(ally, [forceDisarm]);

    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const partner = lastAlly(battle, host.get(battle)!);
                const initial = { ...permanent, source: host, scopes: [ref(self)] };
                battle = effects.install(battle, host, own, initial).state;

                if (!partner || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return effects.install(battle, ref(partner), ally, initial).state;
            },
            onEnd: (battle, host) => resetAttack(battle, host, normal),
        },
    };
}
