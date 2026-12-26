import type { Deployment } from "../../../../../core/battle/deployment/index.js";
import {
    initialDeploymentEffect,
    type InitialDeploymentEffect,
    type State as BattleState,
} from "../../../../../core/battle/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import * as deck from "../../../../../core/battle/deployment/deck/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { advance, periodic, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import {
    belongsTo,
    deploymentOf,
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

function fourSui(battle: BattleState, deployment: Ref<Deployment>) {
    return cards.all(battle, deployment).filter(sui).take(4).toArray().length === 4;
}

function receivesSuiBonus(battle: BattleState, source: Unit) {
    const deployment = deploymentOf(source);
    if (deployment === null) {
        return false;
    }

    return effects.forHost(battle, ref(source)).some((effect) => {
        const { state } = effect;

        return (
            effect.definition.id === suiRecoveryId &&
            effect.lifecycle === "ACTIVE" &&
            "parent" in state &&
            effects
                .forHost(battle, deployment)
                .some((roster) => roster.lifecycle === "ACTIVE" && ref(roster) === state.parent)
        );
    });
}

function recipient(card: cards.Card) {
    return (
        isOperator(card) &&
        hasSideDefinition(card.unitDefinition) &&
        card.unitDefinition.side.value === "ALLY"
    );
}

function roster(seasons: Seasons): effects.Definition<object, Deployment> {
    function grant(battle: BattleState, self: effects.Effect<object, Deployment>) {
        const id = `@effect/${self.id}/sui`;
        const parent = ref(self);
        const deployment = self.ref.host;
        const recovery: effects.Definition<
            { readonly timer: PeriodicTimer; readonly parent: typeof parent },
            Unit & skills.SkillCapability
        > = {
            id: suiRecoveryId,
            group: null,
            initialize: () => ({ timer: periodic(seasons.intervalTicks), parent }),
            onTick(battle, self) {
                const { timer, triggered } = advance(self.state.timer, 1);
                battle = effects.setState(battle, ref(self), { timer, parent });

                return triggered
                    ? skills.modify(battle, self.ref.host, seasons.sp, false).state
                    : battle;
            },
        };

        function attach(battle: BattleState, target: Unit) {
            if (
                !belongsTo(target, deployment) ||
                !hasDeployable(target) ||
                !skills.hasSkill(target)
            ) {
                return battle;
            }

            const card = target.deployable.card?.get(battle);
            if (card?.deployment !== deployment || !recipient(card)) {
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

        battle = setRosterBonus(battle, deployment, id, recipient, (key) =>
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
            const deployment = self.ref.host;
            if (fourSui(battle, deployment)) {
                return grant(battle, self);
            }

            const id = `@effect/${self.id}/count-sui`;

            return deck.setHook(battle, deployment, deck.cardAdded, {
                id,
                priority: 0,
                accepts: (battle, card) => sui(card) && fourSui(battle, deployment),
                invoke: (battle) => ({
                    state: grant(deck.removeHook(battle, deployment, deck.cardAdded, id), self),
                    value: undefined,
                }),
            });
        },
        onDisable(battle, self) {
            const deployment = self.ref.host;
            const id = `@effect/${self.id}/sui`;
            battle = deck.removeHook(
                battle,
                deployment,
                deck.cardAdded,
                `@effect/${self.id}/count-sui`,
            );
            battle = observers.removeHook(battle, observers.entered, id);
            battle = removeRosterBonus(battle, deployment, id, (key) =>
                optional(offense.hasOffense, offense.removeAttackContribution(key)),
            );

            for (const target of all(battle)) {
                battle = effects.removeMatching(
                    battle,
                    ref(target),
                    (effect) =>
                        effect.definition.id === suiRecoveryId &&
                        "parent" in effect.state &&
                        effect.state.parent === ref(self),
                    "ROSTER_ENDED",
                );
            }

            return battle;
        },
    };
}

export function createRosterEffects({ seasons }: Parameters): readonly InitialDeploymentEffect[] {
    return seasons === null
        ? []
        : [
              initialDeploymentEffect({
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
