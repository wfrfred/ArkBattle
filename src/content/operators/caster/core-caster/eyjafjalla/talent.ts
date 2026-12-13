import { by } from "../../../../../core/common/predicate.js";
import { containsTile } from "../../../../../core/geometry/range.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import {
    initialEffect,
    type InitialEffect,
    type State as BattleState,
} from "../../../../../core/battle/index.js";
import * as deck from "../../../../../core/battle/deployment/deck/index.js";
import * as cards from "../../../../../core/battle/deployment/deck/card/index.js";
import * as battleUnits from "../../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import * as rng from "../../../../../core/battle/rng.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { inCategories } from "../../../../../core/battle/targeting/index.js";
import { install, type Definition as EffectDefinition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as units from "../../../../../core/unit/index.js";
import {
    hasAction,
    setSpeedContribution,
} from "../../../../../core/unit/capability/action/index.js";
import {
    hasProfessionDefinition,
    hasSideDefinition,
    side,
    profession,
    rank,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import {
    hasOffense,
    removeAttackContribution,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import { hasSkill, modify } from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import type { Parameters } from "./parameters.js";

const allySide = side("ALLY");
const enemySide = side("ENEMY");
const casterProfession = profession(["CASTER"], false);
const eliteRank = rank(["ELITE", "BOSS"]);

const inDefaultCategory = inCategories(["DEFAULT"]);

const breathId = "eyjafjalla/flame-breath";

function breathBonus(id: string, attackBonus: number) {
    return setAttackContribution({
        id,
        group: { id: breathId, priority: attackBonus },
        value: [modifier({ multiplier: attackBonus })],
    });
}

function removeBreath(battle: BattleState, id: string): BattleState {
    const remove = removeAttackContribution(id);

    for (const target of units.all(battle).filter(hasOffense)) {
        battle = units.update(battle, units.ref(target), remove);
    }

    return battle;
}

function flameBreath(attackBonus: number): EffectDefinition<object, null> {
    return {
        id: breathId,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const bonus = breathBonus(`${breathId}/${self.id}`, attackBonus);

            function apply(state: BattleState, candidate: units.Unit): BattleState {
                const target = units.ref(candidate).get(state);
                const source = self.source?.get(state);
                if (
                    target?.lifecycle !== "ACTIVE" ||
                    !hasOffense(target) ||
                    !allySide(target) ||
                    !casterProfession(target) ||
                    source === undefined ||
                    !hasLayer(target) ||
                    !inDefaultCategory(target) ||
                    !allowsRestrictions(state, source)(target)
                ) {
                    return state;
                }

                return units.update(state, units.ref(target), bonus);
            }

            battle = battleUnits.setHook(battle, battleUnits.entered, {
                id: `@effect/${self.id}/entered`,
                priority: 0,
                invoke: (state, target) => ({ state: apply(state, target), value: undefined }),
            });

            for (const target of units.all(battle)) {
                battle = apply(battle, target);
            }

            return battle;
        },
        onDisable(battle, self) {
            battle = battleUnits.removeHook(
                battle,
                battleUnits.entered,
                `@effect/${self.id}/entered`,
            );

            return removeBreath(battle, `${breathId}/${self.id}`);
        },
    };
}

function rosterRegistration(id: string, attackBonus: number) {
    const bonus = breathBonus(`@card/${id}`, attackBonus);

    function apply(state: BattleState, reference: Ref<units.Unit>): BattleState {
        const target = reference.get(state);

        return target?.lifecycle === "ACTIVE" && hasOffense(target)
            ? units.update(state, units.ref(target), bonus)
            : state;
    }

    const entry: cards.UnitInitHook = {
        id,
        priority: 0,
        invoke: (state, target) => ({ state: apply(state, units.ref(target)), value: undefined }),
    };

    return (state: BattleState, candidate: cards.Card): BattleState => {
        const reference = cards.ref(candidate);
        const card = reference.get(state);
        if (card === undefined) {
            return state;
        }

        const definition = card.unitDefinition;
        if (
            !hasSideDefinition(definition) ||
            definition.side.value !== "ALLY" ||
            !hasProfessionDefinition(definition) ||
            definition.profession.base !== "CASTER"
        ) {
            return state;
        }

        state = cards.setHook(state, reference, cards.unitInitHooks, entry);

        for (const target of card.units) {
            state = apply(state, target);
        }

        return state;
    };
}

function rosterFlameBreath(attackBonus: number): EffectDefinition<object, null> {
    return {
        id: breathId,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/${breathId}`;
            const register = rosterRegistration(id, attackBonus);
            battle = deck.setHook(battle, deck.cardAdded, {
                id,
                priority: 0,
                invoke: (state, card) => ({ state: register(state, card), value: undefined }),
            });

            for (const card of cards.all(battle)) {
                battle = register(battle, card);
            }

            return battle;
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/${breathId}`;
            battle = deck.removeHook(battle, deck.cardAdded, id);

            for (const card of cards.all(battle)) {
                battle = cards.removeHook(battle, cards.ref(card), cards.unitInitHooks, id);
            }

            return removeBreath(battle, `@card/${id}`);
        },
    };
}

export function createRosterEffects(parameters: Parameters): readonly InitialEffect[] {
    const breath = parameters.flameBreath;

    return breath?.roster
        ? [
              initialEffect({
                  definition: rosterFlameBreath(breath.attackBonus),
                  resistable: false,
                  durable: false,
                  expiration: { type: "INFINITE" },
                  enabled: true,
              }),
          ]
        : [];
}

function hasElite(
    battle: BattleState,
    host: units.Unit &
        import("../../../../../core/unit/capability/occupancy/index.js").Occupancy &
        import("../../../../../core/unit/capability/range/index.js").Range,
) {
    const direction = host.occupancy.direction;
    if (direction === null || host.range.tiles.length === 0) {
        return false;
    }

    return units
        .all(battle)
        .filter(living)
        .filter(isPresent)
        .filter(hasLayer)
        .filter(inCategories(["DEFAULT"]))
        .filter(enemySide)
        .filter(eliteRank)
        .some(
            by(
                (target) => World.toTile(target.position),
                containsTile(host.occupancy.tile, host.range.tiles, direction),
            ),
        );
}

function wildFire(fire: NonNullable<Parameters["wildFire"]>) {
    const sampleSpeed = fire.maximizeOnElite
        ? (battle: BattleState, guaranteed: boolean) =>
              guaranteed
                  ? { state: battle, value: fire.attackSpeedMax - fire.factor }
                  : rng.int(battle, fire.attackSpeedMin, fire.attackSpeedMax)
        : (battle: BattleState) => ({ state: battle, value: 0 });
    const sampleElite = fire.maximizeOnElite ? hasElite : () => false;

    return (battle: BattleState, host: units.Unit): BattleState => {
        if (!hasSkill(host) || !hasAction(host) || !hasOccupancy(host) || !hasRange(host)) {
            return battle;
        }

        const guaranteed = sampleElite(battle, host);
        const sp = guaranteed
            ? { state: battle, value: fire.spMax - fire.factor }
            : rng.int(battle, fire.spMin, fire.spMax);
        const speed = sampleSpeed(sp.state, guaranteed);

        const reference = units.ref(host);
        battle = modify(speed.state, reference, sp.value, false).state;

        if (speed.value === 0 || reference.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        return units.update(
            battle,
            reference,
            setSpeedContribution({
                id: "eyjafjalla/wild-fire",
                group: null,
                value: [modifier({ addition: speed.value })],
            }),
        );
    };
}

export function talentHooks({ flameBreath: breath, wildFire: fire }: Parameters): Hooks {
    let hooks = Hooks.empty();
    const programs: ((battle: BattleState, source: Ref<units.Unit>) => BattleState)[] = [];
    if (breath !== null && !breath.roster) {
        const aura = flameBreath(breath.attackBonus);
        programs.push(
            (battle, source) =>
                install(battle, null, aura, {
                    source,
                    scopes: [source],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
        );
    }
    if (fire !== null) {
        const initializeFire = wildFire(fire);
        programs.push((battle, source) => initializeFire(battle, source.get(battle)!));
    }
    if (programs.length > 0) {
        hooks = hooks.set(units.entered, {
            id: "eyjafjalla/talents",
            priority: 0,
            invoke(state, host) {
                const source = units.ref(host);

                for (const program of programs) {
                    if (source.get(state)?.lifecycle !== "ACTIVE") {
                        break;
                    }

                    state = program(state, source);
                }

                return { state, value: undefined };
            },
        });
    }

    return hooks;
}
