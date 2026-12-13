import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { isSluggish } from "../../../../../core/effects/abnormal/index.js";
import { spRecover } from "../../../../../core/effects/attribute.js";
import { fragile } from "../../../../../core/effects/damage.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    hasSide,
    profession,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { hasRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { hasSkill, type SkillCapability } from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import { contactAura, entryAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

const supporter = profession(["SUPPORTER"], false);
const normal = targeting.inCategories(["DEFAULT"]);
const layers = targeting.inLayers(["GROUND", "AIR"]);

type Source = units.Unit & Sided & Range & Occupancy;

type Recipient = units.Unit & Vitality;

function supportAuras({ speed, attack }: NonNullable<Parameters["support"]>) {
    function eligible(battle: BattleState, source: units.Unit, target: units.Unit) {
        return (
            hasSide(source) &&
            hasSide(target) &&
            target.side.value === source.side.value &&
            isPresent(target) &&
            supporter(target) &&
            normal(target) &&
            layers(target) &&
            allowsRestrictions(battle, source)(target)
        );
    }

    const recovery = entryAura(
        "suzuran/supporter-recovery",
        spRecover(speed),
        (battle, source, target): target is units.Unit & SkillCapability =>
            eligible(battle, source, target) && hasSkill(target),
    );
    if (attack === 0) {
        return [recovery];
    }

    const bonus: effects.Definition<object, units.Unit & offense.Offense> = {
        id: "suzuran/amulet",
        group: { id: "suzuran/amulet", type: "DEFAULT", priority: attack },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/attack`,
                    group: null,
                    value: [modifier({ multiplier: attack })],
                }),
            ),
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };

    return [
        recovery,
        entryAura(
            "suzuran/supporter-attack",
            bonus,
            (battle, source, target): target is units.Unit & offense.Offense =>
                eligible(battle, source, target) && offense.hasOffense(target),
        ),
    ];
}

export function inField(battle: BattleState, source: Source) {
    return units
        .all(battle)
        .filter(normal)
        .filter(layers)
        .filter(
            targeting.inRange(
                source.position,
                fromTiles(source.range.tiles, source.occupancy.direction),
            ),
        );
}

export function enemy(
    battle: BattleState,
    source: Source,
    target: units.Unit,
): target is Recipient {
    return targeting.damage(source)(battle)(target);
}

const prisonId = "suzuran/binding-circle";

export function prison(talent: NonNullable<Parameters["prison"]>, scale: number) {
    const vulnerability = fragile("GENERAL", talent.fragile * scale);
    const reduction = talent.reduction * scale;
    const penalty: effects.Definition<object, Recipient> = {
        id: "suzuran/children",
        group: { id: "suzuran/children", type: "DEFAULT", priority: reduction },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                units.optional(
                    offense.hasOffense,
                    offense.setAttackContribution({
                        id: `@effect/${self.id}/attack`,
                        group: null,
                        value: [modifier({ finalScaler: 1 - reduction })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                units.optional(
                    offense.hasOffense,
                    offense.removeAttackContribution(`@effect/${self.id}/attack`),
                ),
            ),
    };
    const marker: effects.Definition<object, Recipient> = {
        id: "suzuran/sluggish",
        group: null,
        initialize: () => ({}),
    };
    const child =
        reduction === 0 ? vulnerability : effects.composeEffect(marker, [vulnerability, penalty]);

    return contactAura(
        prisonId,
        child,
        (battle, source: Source) =>
            inField(battle, source).filter((target) => isSluggish(battle, ref(target))),
        enemy,
    );
}

export function setPrisonEnabled(battle: BattleState, host: Ref<units.Unit>, enabled: boolean) {
    const original = effects
        .forHost(battle, host)
        .find((item) => item.definition.id === prisonId && item.lifecycle !== "ENDING");

    return original === undefined ? battle : effects.setEnabled(battle, ref(original), enabled);
}

export function hooks(parameters: Parameters) {
    const support = parameters.support === null ? [] : supportAuras(parameters.support);
    const field = parameters.prison === null ? null : prison(parameters.prison, 1);
    if (support.length === 0 && field === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(units.entered, {
        id: "suzuran/talents",
        priority: 0,
        invoke(battle, self) {
            const source = ref(self);
            const initial = {
                source,
                scopes: [],
                enabled: true,
                durable: false,
                resistable: false,
                expiration: { type: "INFINITE" },
            } as const;

            for (const aura of support) {
                if (source.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = effects.install(battle, source, aura, initial).state;
            }

            const owner = source.get(battle);
            if (
                field !== null &&
                owner?.lifecycle === "ACTIVE" &&
                hasSide(owner) &&
                hasRange(owner) &&
                hasOccupancy(owner)
            ) {
                battle = effects.install(battle, ref(owner), field, initial).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
