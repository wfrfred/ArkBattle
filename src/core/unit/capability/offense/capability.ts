import type { State as BattleState, Result } from "../../../battle/state.js";
import type * as contribution from "../../../common/contribution.js";
import * as attribute from "../../attribute.js";
import type { Unit } from "../../unit.js";
import { createChange, type Change } from "../../change.js";

export interface Definition {
    readonly attack: attribute.Definition;
}

export type Input = attribute.Input<Unit & Offense>;

export type HitRateType = "PHYSICAL" | "ARTS";

export const hitRateDefinition: attribute.Definition = { default: 1, min: 0, max: 1 };

export interface State {
    readonly attack: attribute.State<Input>;
    readonly physicalHitRate: attribute.State<Input>;
    readonly artsHitRate: attribute.State<Input>;
}

export interface Offense {
    readonly definition: {
        readonly offense: Definition;
    };
    readonly offense: State;
}

export function hasOffense<U extends Unit>(unit: U): unit is U & Offense {
    return "offense" in unit && "offense" in unit.definition;
}

export function initialize<U extends Unit & Pick<Offense, "definition">>(
    battle: BattleState,
    unit: U,
): Result<U & Offense> {
    return {
        state: battle,
        value: {
            ...unit,
            offense: {
                attack: attribute.initialize<Input>(unit.definition.offense.attack),
                physicalHitRate: attribute.initialize<Input>(hitRateDefinition),
                artsHitRate: attribute.initialize<Input>(hitRateDefinition),
            },
        },
    };
}

export function setAttackContribution(
    entry: contribution.Contribution<Input>,
): Change<Unit & Offense> {
    return createChange<Unit & Offense>((self) =>
        updateAttribute(self, "attack", attribute.setContribution(self.offense.attack, entry)),
    );
}

export function removeAttackContribution(id: string): Change<Unit & Offense> {
    return createChange<Unit & Offense>((self) =>
        updateAttribute(self, "attack", attribute.removeContribution(self.offense.attack, id)),
    );
}

export function setAttackRange(range: attribute.Range): Change<Unit & Offense> {
    return createChange<Unit & Offense>((self) =>
        updateAttribute(
            self,
            "attack",
            attribute.setRange(self.definition.offense.attack, self.offense.attack, range),
        ),
    );
}

export function clearAttackRange(): Change<Unit & Offense> {
    return createChange<Unit & Offense>((self) =>
        updateAttribute(
            self,
            "attack",
            attribute.clearRange(self.definition.offense.attack, self.offense.attack),
        ),
    );
}

export function hitRateKey(type: HitRateType): "physicalHitRate" | "artsHitRate" {
    return type === "PHYSICAL" ? "physicalHitRate" : "artsHitRate";
}

export function setHitRateContribution(
    type: HitRateType,
    entry: contribution.Contribution<Input>,
): Change<Unit & Offense> {
    const key = hitRateKey(type);

    return createChange<Unit & Offense>((self) =>
        updateAttribute(self, key, attribute.setContribution(self.offense[key], entry)),
    );
}

export function removeHitRateContribution(type: HitRateType, id: string): Change<Unit & Offense> {
    const key = hitRateKey(type);

    return createChange<Unit & Offense>((self) =>
        updateAttribute(self, key, attribute.removeContribution(self.offense[key], id)),
    );
}

function updateAttribute<U extends Unit & Offense>(
    self: U,
    key: keyof State,
    value: attribute.State<Input>,
): U {
    return value === self.offense[key]
        ? self
        : { ...self, offense: { ...self.offense, [key]: value } };
}
