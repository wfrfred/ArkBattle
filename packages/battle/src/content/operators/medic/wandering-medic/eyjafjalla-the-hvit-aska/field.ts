import type { State } from "../../../../../core/battle/index.js";
import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as effects from "../../../../../core/effect/index.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import { hasElemental } from "../../../../../core/unit/capability/elemental/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import {
    living,
    setMaxHpContribution,
    removeMaxHpContribution,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import { createInjurySpeed } from "./injury-speed.js";
import type { Parameters } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

export function nearby(battle: State, source: Eyjafjalla) {
    return all(battle)
        .filter(side(source.side.value))
        .filter(targeting.inRange(source.position, resolveRange(source)));
}

export function eligible(
    battle: State,
    source: Eyjafjalla,
    target: Unit,
): target is Unit & Vitality {
    return (
        living(target) &&
        targeting.inCategories(["DEFAULT"])(target) &&
        targeting.inLayers(["GROUND", "AIR"])(target) &&
        allowsRestrictions(battle, source)(target)
    );
}

function protection(
    ash: NonNullable<Parameters["ash"]>,
    scale: number,
): effects.Definition<object, Unit & Vitality> {
    const id = "eyjafjalla-the-hvit-aska/ash";
    const maxHp = ash.maxHp * scale;
    const resistance = ash.resistance * scale;

    return {
        id,
        group: { id, type: "DEFAULT", priority: maxHp },
        initialize: () => ({}),
        onEnable(battle, self) {
            const key = `@effect/${self.id}/ash`;
            const target = self.ref.host;
            const current = target.get(battle)!;
            if (hasElemental(current)) {
                battle = update(
                    battle,
                    ref(current),
                    setHook(ep.beforeReceive, {
                        id: key,
                        priority: 0,
                        invoke(state, _context, pending) {
                            return {
                                state,
                                value:
                                    pending.type === "NORMAL"
                                        ? { ...pending, amount: pending.amount * (1 - resistance) }
                                        : pending,
                            };
                        },
                    }),
                );
            }

            return update(
                battle,
                target,
                setMaxHpContribution({
                    id: key,
                    group: null,
                    value: [modifier({ multiplier: maxHp })],
                }),
            );
        },
        onDisable(battle, self) {
            const key = `@effect/${self.id}/ash`;
            const target = self.ref.host;
            const current = target.get(battle)!;
            if (hasElemental(current)) {
                battle = update(battle, ref(current), removeHook(ep.beforeReceive, key));
            }

            return update(battle, target, removeMaxHpContribution(key));
        },
    };
}

export function createField(
    ash: NonNullable<Parameters["ash"]>,
    speed: number | null,
    globalScale: number | null,
) {
    const global = globalScale !== null;
    const field = contactAura(
        global ? "eyjafjalla-the-hvit-aska/global-ash" : "eyjafjalla-the-hvit-aska/local-ash",
        protection(ash, globalScale ?? 1),
        global
            ? (battle: State, source: Eyjafjalla) => all(battle).filter(side(source.side.value))
            : nearby,
        eligible,
    );

    return speed === null
        ? field
        : effects.composeEffect(field, [createInjurySpeed(speed, global)]);
}
