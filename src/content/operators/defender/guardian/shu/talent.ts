import {
    initialEffect,
    type InitialEffect,
    type State as BattleState,
} from "../../../../../core/battle/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import * as deck from "../../../../../core/battle/deployment/deck/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    hasProfession,
    hasSideDefinition,
    side,
    type Profession,
    type ProfessionCapability,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasDeployable } from "../../../../../core/unit/capability/deployable/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    entered,
    optional,
    update,
    type Change,
    type Unit,
} from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import {
    alliedGroup,
    isOperator,
    removeRosterBonus,
    setRosterBonus,
} from "../../../common/roster.js";
import type { Parameters } from "./parameters.js";

type Seasons = NonNullable<Parameters["seasons"]>;

const sui = alliedGroup("sui");
const suiRecoveryId = "shu/sui-recovery";

function fourSui(battle: BattleState) {
    return cards.all(battle).filter(sui).take(4).toArray().length === 4;
}

function receivesSuiBonus(battle: BattleState, source: Unit) {
    return effects
        .forHost(battle, ref(source))
        .some((effect) => effect.definition.id === suiRecoveryId && effect.lifecycle === "ACTIVE");
}

function recipient(card: cards.Card) {
    return (
        isOperator(card) &&
        hasSideDefinition(card.unitDefinition) &&
        card.unitDefinition.side.value === "ALLY"
    );
}

function roster(seasons: Seasons): effects.Definition<object, null> {
    const recovery: effects.Definition<PeriodicTimer, Unit & skills.SkillCapability> = {
        id: suiRecoveryId,
        group: null,
        initialize: () => periodic(seasons.intervalTicks),
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state, 1);
            battle = effects.setState(battle, ref(self), timer);

            return triggered
                ? skills.modify(battle, self.ref.host, seasons.sp, false).state
                : battle;
        },
    };

    function grant(battle: BattleState, self: effects.Effect<object, null>) {
        const id = `@effect/${self.id}/sui`;
        const parent = ref(self);

        function attach(battle: BattleState, target: Unit) {
            if (!hasDeployable(target) || !skills.hasSkill(target)) {
                return battle;
            }

            const card = target.deployable.card?.get(battle);
            if (card === undefined || !recipient(card)) {
                return battle;
            }

            return effects.install(battle, ref(target), recovery, {
                source: null,
                scopes: [parent],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: false,
                resistable: false,
            }).state;
        }

        battle = setRosterBonus(battle, id, recipient, (key) =>
            optional(
                offense.hasOffense,
                offense.setAttackContribution({
                    id: key,
                    group: null,
                    value: [modifier({ multiplier: seasons.attack })],
                }),
            ),
        );
        battle = observers.setHook(battle, observers.entered, {
            id,
            priority: 0,
            invoke: (battle, target) => ({ state: attach(battle, target), value: undefined }),
        });

        for (const target of all(battle)) {
            battle = attach(battle, target);
        }

        return battle;
    }

    return {
        id: "shu/four-sui",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            if (fourSui(battle)) {
                return grant(battle, self);
            }

            const id = `@effect/${self.id}/count-sui`;

            return deck.setHook(battle, deck.cardAdded, {
                id,
                priority: 0,
                accepts: (battle, card) => sui(card) && fourSui(battle),
                invoke: (battle) => ({
                    state: grant(deck.removeHook(battle, deck.cardAdded, id), self),
                    value: undefined,
                }),
            });
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/sui`;
            battle = deck.removeHook(battle, deck.cardAdded, `@effect/${self.id}/count-sui`);
            battle = observers.removeHook(battle, observers.entered, id);
            battle = removeRosterBonus(battle, id, (key) =>
                optional(offense.hasOffense, offense.removeAttackContribution(key)),
            );

            for (const target of all(battle)) {
                battle = effects.removeMatching(
                    battle,
                    ref(target),
                    (effect) => effect.definition === recovery,
                    "ROSTER_ENDED",
                );
            }

            return battle;
        },
    };
}

export function createRosterEffects({ seasons }: Parameters): readonly InitialEffect[] {
    return seasons === null
        ? []
        : [
              initialEffect({
                  definition: roster(seasons),
                  expiration: { type: "INFINITE" },
                  resistable: false,
                  durable: false,
                  enabled: true,
              }),
          ];
}

function operators(battle: BattleState) {
    return all(battle)
        .filter(isPresent)
        .filter(side("ALLY"))
        .filter(vitality.living)
        .filter(
            (target): target is Unit & vitality.Vitality & ProfessionCapability<Profession> =>
                hasProfession(target) &&
                target.definition.profession.base !== "TOKEN" &&
                target.definition.profession.base !== "TRAP",
        );
}

function professions(battle: BattleState) {
    const counts = new Map<Profession, number>();
    let same = false;

    for (const target of operators(battle)) {
        const { base } = target.definition.profession;

        const count = (counts.get(base) ?? 0) + 1;
        counts.set(base, count);

        if (count >= 3) {
            same = true;
        }
    }

    return { same, different: counts.size >= 3 };
}

function fieldBonus(
    id: string,
    active: (battle: BattleState, source: Unit) => boolean,
    apply: (key: string) => Change<Unit & vitality.Vitality>,
    clear: (key: string) => Change<Unit & vitality.Vitality>,
) {
    const child: effects.Definition<object, Unit & vitality.Vitality> = {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(battle, self.ref.host, apply(`@effect/${self.id}/seasons`)),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, clear(`@effect/${self.id}/seasons`)),
    };

    return contactAura(
        `${id}-aura`,
        child,
        (battle, source: Unit) =>
            active(battle, source)
                ? operators(battle)
                      .filter(targeting.inCategories(["DEFAULT"]))
                      .filter(targeting.inLayers(["GROUND", "AIR"]))
                      .filter(allowsRestrictions(battle, source))
                : [],
        (_battle, _source, target): target is Unit & vitality.Vitality =>
            vitality.hasVitality(target),
    );
}

export function fourSeasons(seasons: Parameters["seasons"]) {
    if (seasons === null) {
        return Hooks.empty();
    }

    const { maxHp, speed, extra } = seasons;
    const auras = [
        fieldBonus(
            "shu/diversity",
            (battle) => professions(battle).different,
            (id) =>
                vitality.setMaxHpContribution({
                    id,
                    group: null,
                    value: [modifier({ multiplier: maxHp })],
                }),
            vitality.removeMaxHpContribution,
        ),
        fieldBonus(
            "shu/unity",
            (battle) => professions(battle).same,
            (id) =>
                optional(
                    actions.hasAction,
                    actions.setSpeedContribution({
                        id,
                        group: null,
                        value: [modifier({ addition: speed })],
                    }),
                ),
            (id) => optional(actions.hasAction, actions.removeSpeedContribution(id)),
        ),
    ];
    if (extra !== null) {
        auras.push(
            fieldBonus(
                "shu/harvest",
                (battle, source) => {
                    const { same, different } = professions(battle);

                    return (
                        (same && different) ||
                        ((same || different) && receivesSuiBonus(battle, source))
                    );
                },
                (id) =>
                    optional(
                        offense.hasOffense,
                        offense.setAttackContribution({
                            id,
                            group: null,
                            value: [modifier({ multiplier: extra })],
                        }),
                    ),
                (id) => optional(offense.hasOffense, offense.removeAttackContribution(id)),
            ),
        );
    }

    return Hooks.empty().set(entered, {
        id: "shu/four-seasons",
        priority: 0,
        invoke(battle, self) {
            for (const aura of auras) {
                battle = effects.install(battle, ref(self), aura, {
                    source: ref(self),
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
