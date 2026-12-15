import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasSide, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import { hasRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import {
    allowsRestrictions,
    type Targetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import { contactAura, entryAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

type Source = units.Unit & Sided & Range & Occupancy;

function allies(source: units.Unit, target: units.Unit): target is units.Unit & Targetable {
    return (
        hasSide(source) &&
        hasSide(target) &&
        source.side.value === target.side.value &&
        isPresent(target) &&
        hasLayer(target) &&
        targeting.inCategories(["DEFAULT"])(target)
    );
}

function acceleration(speed: number) {
    return {
        id: "angelina/acceleration-field",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                units.optional(
                    actions.hasAction,
                    actions.setSpeedContribution({
                        id: `@effect/${self.id}/speed`,
                        group: null,
                        value: [modifier({ addition: speed })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                units.optional(
                    actions.hasAction,
                    actions.removeSpeedContribution(`@effect/${self.id}/speed`),
                ),
            ),
    } satisfies effects.Definition<object, units.Unit>;
}

function partTimeJob(amount: number): effects.Definition<object, units.Unit> {
    const recovery = [modifier({ addition: amount })];

    return {
        id: "angelina/part-time-job",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                units.optional(
                    vitality.hasVitality,
                    vitality.setContribution("recoverySpeed", {
                        id: `@effect/${self.id}/recovery`,
                        group: null,
                        value(current) {
                            const source = self.source?.get(current);

                            return source !== undefined &&
                                hasSkill(source) &&
                                source.skill.activation === null
                                ? recovery
                                : [];
                        },
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                units.optional(
                    vitality.hasVitality,
                    vitality.removeContribution("recoverySpeed", `@effect/${self.id}/recovery`),
                ),
            ),
    };
}

export function hooks({ speed, regeneration, localSpeed }: Parameters) {
    if (speed === 0) {
        return Hooks.empty();
    }

    const field = acceleration(speed);
    const global = entryAura(
        "angelina/global-field",
        regeneration === 0 ? field : effects.composeEffect(field, [partTimeJob(regeneration)]),
        (battle, source, target): target is units.Unit =>
            allies(source, target) && allowsRestrictions(battle, source)(target),
    );
    const local =
        localSpeed === 0
            ? null
            : contactAura(
                  "angelina/local-field",
                  acceleration(localSpeed),
                  (battle, source: Source) =>
                      units
                          .all(battle)
                          .filter(
                              targeting.inRange(
                                  source.position,
                                  fromTiles(source.range.tiles, source.occupancy.direction),
                              ),
                          ),
                  (_battle, source, target): target is units.Unit => allies(source, target),
              );

    return Hooks.empty().set(units.entered, {
        id: "angelina/talents",
        priority: 0,
        invoke(battle, self) {
            const source = ref(self);
            const initial = {
                source,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" },
            } as const;
            battle = effects.install(battle, source, global, initial).state;
            const owner = source.get(battle);
            if (
                local !== null &&
                owner?.lifecycle === "ACTIVE" &&
                hasSide(owner) &&
                hasRange(owner) &&
                hasOccupancy(owner)
            ) {
                battle = effects.install(battle, ref(owner), local, initial).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
