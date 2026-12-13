import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../../../core/battle/deployment/deck/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { chance } from "../../../../../core/battle/rng.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { hasSide, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { recover, type SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

type Shield = Parameters["shield"];

export function defenseBonus(id: string, defense: number) {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id: `@effect/${self.id}/defense`,
                    group: null,
                    value: [modifier({ multiplier: defense })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("defense", `@effect/${self.id}/defense`),
            ),
    } satisfies effects.Definition<object, Unit & vitality.Vitality>;
}

export function cover({ range, defense }: Shield) {
    return contactAura(
        "jessica-the-liberated/cover",
        defenseBonus("jessica-the-liberated/cover-defense", defense),
        (battle, source: Unit & Occupancy & Sided) =>
            all(battle).filter(
                targeting.inRange(source.position, fromTiles(range, source.occupancy.direction)),
            ),
        (_battle, source, target): target is Unit & vitality.Vitality =>
            hasSide(target) &&
            target.side.value === source.side.value &&
            vitality.living(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target),
    );
}

const chargeId = "jessica-the-liberated/charge";

export function charge(
    battle: BattleState,
    host: Ref<Unit & SkillCapability>,
    shield: Ref<Unit & vitality.Vitality>,
    card: Ref<cards.Card>,
    talent: NonNullable<Shield["charge"]>,
) {
    const { reduction, probability, sp } = talent;
    if (reduction !== null) {
        battle = replace(
            battle,
            cards.supply.removeRedeployTimeContribution(card.get(battle)!, chargeId),
        );
    }

    return update(
        battle,
        shield,
        setHook(receiving, {
            id: chargeId,
            priority: 0,
            accepts: (_battle, context) =>
                context.type === "DAMAGE" && context.request.nature !== "LOSS",
            invoke(battle, _context, pending) {
                const roll = chance(battle, probability);
                if (!roll.value) {
                    return { state: roll.state, value: pending };
                }

                battle = recover(roll.state, host, "EXTERNAL", sp).state;

                if (reduction !== null && shield.get(battle)?.lifecycle === "ACTIVE") {
                    const current = card.get(battle)!;
                    const previous =
                        current.supply.redeployTime.find((entry) => entry.id === chargeId)?.value[0]
                            ?.addition ?? 0;
                    const addition = Math.max(-reduction.limit, previous - reduction.ticks);
                    battle = replace(
                        battle,
                        cards.supply.setRedeployTimeContribution(current, {
                            id: chargeId,
                            group: null,
                            value: [modifier({ addition })],
                        }),
                    );
                }

                return { state: battle, value: pending };
            },
        }),
    );
}
