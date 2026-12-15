import type { State as BattleState, Result } from "../../../battle/state.js";
import type * as contribution from "../../../common/contribution.js";
import * as attribute from "../../attribute.js";
import { replaceIn } from "../../../common/object.js";
import type { Unit } from "../../unit.js";
import { createChange, type Change } from "../../change.js";

export interface Definition {
    readonly attack: attribute.Definition;
}

export type Input = attribute.Input<Unit & Offense>;

type PhysicalArts = "PHYSICAL" | "ARTS";

export type HitRateType = PhysicalArts;

export type PenetrationType = PhysicalArts;

export interface Penetration {
    readonly fixed: number;
    readonly proportional: number;
}

export type PenetrationKind = keyof Penetration;

export const hitRateDefinition: attribute.Definition = { default: 1, min: 0, max: 1 };

export const penetrationDefinitions = {
    fixed: { default: 0, min: 0, max: null },
    proportional: { default: 0, min: 0, max: 1 },
} satisfies Record<PenetrationKind, attribute.Definition>;

type PenetrationState = Readonly<Record<PenetrationKind, attribute.State<Input>>>;

export interface State {
    readonly attack: attribute.State<Input>;
    readonly hitRate: {
        readonly physical: attribute.State<Input>;
        readonly arts: attribute.State<Input>;
    };
    readonly penetration: {
        readonly physical: PenetrationState;
        readonly arts: PenetrationState;
    };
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

function initializePenetration(): PenetrationState {
    return {
        fixed: attribute.initialize<Input>(penetrationDefinitions.fixed),
        proportional: attribute.initialize<Input>(penetrationDefinitions.proportional),
    };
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
                hitRate: {
                    physical: attribute.initialize<Input>(hitRateDefinition),
                    arts: attribute.initialize<Input>(hitRateDefinition),
                },
                penetration: {
                    physical: initializePenetration(),
                    arts: initializePenetration(),
                },
            },
        },
    };
}

export function setAttackContribution(
    entry: contribution.Contribution<Input>,
): Change<Unit & Offense> {
    return updateAttack((_definition, state) => attribute.setContribution(state, entry));
}

export function removeAttackContribution(id: string): Change<Unit & Offense> {
    return updateAttack((_definition, state) => attribute.removeContribution(state, id));
}

export function setAttackRange(range: attribute.Range): Change<Unit & Offense> {
    return updateAttack((definition, state) => attribute.setRange(definition, state, range));
}

export function clearAttackRange(): Change<Unit & Offense> {
    return updateAttack(attribute.clearRange);
}

function updateAttack(
    update: (
        definition: attribute.Definition,
        state: attribute.State<Input>,
    ) => attribute.State<Input>,
): Change<Unit & Offense> {
    return createChange<Unit & Offense>((self) =>
        updateOffense(
            self,
            replaceIn(
                self.offense,
                ["attack"],
                update(self.definition.offense.attack, self.offense.attack),
            ),
        ),
    );
}

export function damageTypeKey(type: PhysicalArts): "physical" | "arts" {
    return type === "PHYSICAL" ? "physical" : "arts";
}

export function setHitRateContribution(
    type: HitRateType,
    entry: contribution.Contribution<Input>,
): Change<Unit & Offense> {
    return updateHitRate(type, (state) => attribute.setContribution(state, entry));
}

export function removeHitRateContribution(type: HitRateType, id: string): Change<Unit & Offense> {
    return updateHitRate(type, (state) => attribute.removeContribution(state, id));
}

function updateHitRate(
    type: HitRateType,
    update: (state: attribute.State<Input>) => attribute.State<Input>,
): Change<Unit & Offense> {
    const key = damageTypeKey(type);

    return createChange<Unit & Offense>((self) =>
        updateOffense(
            self,
            replaceIn(self.offense, ["hitRate", key], update(self.offense.hitRate[key])),
        ),
    );
}

export function setPenetrationContribution(
    type: PenetrationType,
    kind: PenetrationKind,
    entry: contribution.Contribution<Input>,
): Change<Unit & Offense> {
    return updatePenetration(type, kind, (state) => attribute.setContribution(state, entry));
}

export function removePenetrationContribution(
    type: PenetrationType,
    kind: PenetrationKind,
    id: string,
): Change<Unit & Offense> {
    return updatePenetration(type, kind, (state) => attribute.removeContribution(state, id));
}

export function setPenetrationRange(
    type: PenetrationType,
    kind: PenetrationKind,
    range: attribute.Range,
): Change<Unit & Offense> {
    return updatePenetration(type, kind, (state) =>
        attribute.setRange(penetrationDefinitions[kind], state, range),
    );
}

export function clearPenetrationRange(
    type: PenetrationType,
    kind: PenetrationKind,
): Change<Unit & Offense> {
    return updatePenetration(type, kind, (state) =>
        attribute.clearRange(penetrationDefinitions[kind], state),
    );
}

function updatePenetration(
    type: PenetrationType,
    kind: PenetrationKind,
    update: (state: attribute.State<Input>) => attribute.State<Input>,
): Change<Unit & Offense> {
    const key = damageTypeKey(type);

    return createChange<Unit & Offense>((self) =>
        updateOffense(
            self,
            replaceIn(
                self.offense,
                ["penetration", key, kind],
                update(self.offense.penetration[key][kind]),
            ),
        ),
    );
}

function updateOffense<U extends Unit & Offense>(self: U, offense: State): U {
    return offense === self.offense ? self : { ...self, offense };
}
