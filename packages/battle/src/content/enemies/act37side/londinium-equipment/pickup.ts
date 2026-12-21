import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { invisible } from "../../../../core/effects/visibility.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { secondsToTicks } from "../../../../core/tick.js";
import {
    hasProfession,
    hasRank,
    hasSide,
    side,
    type Sided,
} from "../../../../core/unit/capability/classification/index.js";
import { hasOffense } from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, remove, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry } from "../../common/aura.js";
import { attackBonus, defenseBonus, type Holder } from "./bonus.js";
import type { Parameters } from "./parameters.js";
import { accessFor, heldEquipment, shield } from "./shield.js";
import { operatorWand } from "./wand.js";

function sameTile(source: Unit, target: Unit) {
    return Vec2.equal(World.toTile(source.position), World.toTile(target.position));
}

function eligible(battle: BattleState, source: Unit & Sided, target: Unit): target is Holder {
    if (
        ref(source) === ref(target) ||
        !living(target) ||
        !isPresent(target) ||
        !hasOffense(target) ||
        !targeting.inCategories(["DEFAULT"])(target) ||
        !targeting.inLayers(["GROUND"])(target) ||
        !allowsRestrictions(battle, source)(target)
    ) {
        return false;
    }
    if (side("ENEMY")(target)) {
        return (
            hasRank(target) &&
            accessFor(battle, ref(target)) !== undefined &&
            !hasEffectiveEffect(battle, ref(target), invisible)
        );
    }

    return (
        side("ALLY")(target) &&
        hasProfession(target) &&
        target.definition.profession.base !== "TOKEN" &&
        target.definition.profession.base !== "TRAP"
    );
}

function operatorEquipment(parameters: Parameters): effects.Definition<object, Holder> {
    const group = { id: "londinium-equipment/operator", type: "UNIQUE" } as const;

    switch (parameters.id) {
        case "enemy_10028_vtswd":
            return { ...attackBonus(parameters.operatorAttack), group };

        case "enemy_10029_vtshld":
            return { ...defenseBonus(parameters.operatorDefense), group };

        case "enemy_10030_vtwand":
            return { ...operatorWand(parameters), group };
    }
}

const retryTicks = secondsToTicks(0.1);

export function pickup(parameters: Parameters) {
    const operator = operatorEquipment(parameters);
    const enemy = shield(parameters);

    function attempt(battle: BattleState, self: effects.Effect<object, Holder>) {
        const source = self.source?.get(battle);
        const host = self.ref.host;
        const target = host.get(battle);
        if (
            !source ||
            !living(source) ||
            !isPresent(source) ||
            !hasSide(source) ||
            !target ||
            !sameTile(source, target) ||
            !eligible(battle, source, target)
        ) {
            return battle;
        }

        const hostile = side("ENEMY")(target);
        if (hostile && (!accessFor(battle, host)?.state.ready || heldEquipment(battle, host))) {
            return battle;
        }

        const initial: effects.Initial = {
            source: ref(source),
            scopes: [],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        };
        const result = hostile
            ? effects.install(battle, host, enemy, initial)
            : effects.install(battle, host, operator, initial);

        if (result.value === null) {
            return result.state;
        }
        if (result.value.get(result.state)?.lifecycle !== "ACTIVE") {
            return effects.remove(result.state, result.value, "CANCELLED");
        }

        return remove(result.state, ref(source), { reason: "SCRIPT" });
    }

    const contact: effects.Definition<{ readonly start: number }, Holder> = {
        id: "londinium-equipment/contact",
        group: null,
        initialize: (battle) => ({ start: battle.tick }),
        onEnable: attempt,
        onTick(battle, self) {
            const target = self.ref.host.get(battle);
            const elapsed = battle.tick - self.state.start;

            return target && side("ENEMY")(target) && elapsed > 0 && elapsed % retryTicks === 0
                ? attempt(battle, self)
                : battle;
        },
    };

    return auraOnEntry(
        contactAura(
            "londinium-equipment/pickup",
            contact,
            (battle, source) => all(battle).filter((target) => sameTile(source, target)),
            eligible,
        ),
    );
}
