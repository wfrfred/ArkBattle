import type { State as BattleState } from "../../../../../core/battle/index.js";
import { sourceApplied } from "../../../../../core/battle/resource/hp/damage/index.js";
import { inCategories, inLayers } from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import type { ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { entryAura, type EntryAuraDefinition } from "../../../../common/aura.js";
import type { Operator } from "../../../common/unit.js";
import { healOnDamage } from "../trait.js";
import type { Parameters } from "./parameters.js";

type Recipient = Unit & vitality.Vitality;

const ally = side("ALLY");
const category = inCategories(["DEFAULT"]);
const layers = inLayers(["GROUND", "AIR"]);

function eligible(battle: BattleState, source: Unit, target: Unit): target is Recipient {
    return (
        vitality.living(target) &&
        isPresent(target) &&
        ally(target) &&
        category(target) &&
        layers(target) &&
        allowsRestrictions(battle, source)(target)
    );
}

function installAura(
    battle: BattleState,
    host: Ref<Unit>,
    aura: EntryAuraDefinition,
    scopes: readonly ActivationRef[],
): BattleState {
    return install(battle, host, aura, {
        source: host,
        scopes,
        enabled: true,
        durable: false,
        resistable: false,
        expiration: { type: "INFINITE" },
    }).state;
}

function maxHpAura(talent: NonNullable<Parameters["talent"]>) {
    const bonus: Definition<object, Recipient> = {
        id: "amiya-medic/max-hp",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setMaxHpContribution({
                    id: `@effect/${self.id}/max-hp`,
                    group: null,
                    value: [modifier({ multiplier: talent.maxHp })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeMaxHpContribution(`@effect/${self.id}/max-hp`),
            ),
    };

    return entryAura("amiya-medic/max-hp-aura", bonus, eligible);
}

export function enter({ talent, healScale }: Parameters) {
    const aura = talent && maxHpAura(talent);

    return (battle: BattleState, host: Ref<Operator>) => {
        battle = update(battle, host, setHook(sourceApplied, healOnDamage(host, healScale)));

        return aura ? installAura(battle, host, aura, []) : battle;
    };
}

export function recover(
    battle: BattleState,
    host: Ref<Unit>,
    activation: ActivationRef,
    talent: Parameters["talent"],
): BattleState {
    if (!talent) {
        return battle;
    }

    const recovery: Definition<object, Recipient> = {
        id: "amiya-medic/recovery",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("recoveryRatio", {
                    id: `@effect/${self.id}/recovery`,
                    group: null,
                    value: [modifier({ addition: talent.recovery })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("recoveryRatio", `@effect/${self.id}/recovery`),
            ),
    };
    const aura = entryAura("amiya-medic/recovery-aura", recovery, eligible);

    return installAura(battle, host, aura, [activation]);
}
