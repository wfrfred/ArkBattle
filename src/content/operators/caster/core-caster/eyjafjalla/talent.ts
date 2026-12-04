import {
    initialEffect,
    type InitialEffect,
    type State as BattleState,
} from "../../../../../core/battle/index.js";
import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as battleUnits from "../../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { replaceIn } from "../../../../../core/common/object.js";
import { createRng } from "../../../../../core/common/rng.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import { install, type Definition as EffectDefinition } from "../../../../../core/effect/index.js";
import { Tile, World } from "../../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../../core/hook.js";
import * as units from "../../../../../core/unit/index.js";
import {
    hasAction,
    setSpeedContribution,
} from "../../../../../core/unit/capability/action/index.js";
import {
    hasClassification,
    matchesProfession,
    matchesRank,
} from "../../../../../core/unit/capability/classification/index.js";
import { hasDeployable } from "../../../../../core/unit/capability/deployable/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import {
    hasOffense,
    removeAttackContribution,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import { hasSkill, modify } from "../../../../../core/unit/capability/skill/index.js";
import {
    allowsRestrictions,
    hasTargetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import { hasVitality, isAlive } from "../../../../../core/unit/capability/vitality/index.js";
import type { Parameters } from "./parameters.js";

const breathId = "eyjafjalla/flame-breath";

function flameBreath(attackBonus: number, roster: boolean): EffectDefinition<object, null> {
    const eligible = roster
        ? ({
              target,
          }: {
              state: BattleState;
              source: units.Unit | undefined;
              target: units.Unit;
          }) => hasDeployable(target) && target.deployable.card !== null
        : ({
              state,
              source,
              target,
          }: {
              state: BattleState;
              source: units.Unit | undefined;
              target: units.Unit;
          }) =>
              source !== undefined &&
              hasLayer(target) &&
              hasTargetable(target) &&
              target.targetable.category === "DEFAULT" &&
              allowsRestrictions(state, source)(target);

    return {
        id: breathId,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `${breathId}/${self.id}`;
            const bonus = setAttackContribution({
                id,
                group: { id: breathId, priority: attackBonus },
                value: [modifier({ multiplier: attackBonus })],
            });

            function apply(state: BattleState, candidate: units.Unit): BattleState {
                const target = units.ref(candidate).get(state);
                if (
                    target?.lifecycle !== "ACTIVE" ||
                    !hasOffense(target) ||
                    !hasClassification(target) ||
                    target.definition.classification.side !== "ALLY" ||
                    !matchesProfession(target, ["CASTER"], false)
                ) {
                    return state;
                }

                if (!eligible({ state, source: self.source?.get(state), target })) {
                    return state;
                }

                return units.update(state, units.ref(target), bonus);
            }

            battle = battleUnits.setHook(battle, battleUnits.entered, {
                id,
                priority: 0,
                invoke: (state, target) => ({ state: apply(state, target), value: undefined }),
            });

            for (const target of units.all(battle)) {
                battle = apply(battle, target);
            }

            return battle;
        },
        onDisable(battle, self) {
            const id = `${breathId}/${self.id}`;
            battle = battleUnits.removeHook(battle, battleUnits.entered, id);

            for (const target of units.all(battle).filter(hasOffense)) {
                battle = units.update(battle, units.ref(target), removeAttackContribution(id));
            }

            return battle;
        },
    };
}

export function createRosterEffects(parameters: Parameters): readonly InitialEffect[] {
    const breath = parameters.flameBreath;

    return breath?.roster
        ? [
              initialEffect({
                  definition: flameBreath(breath.attackBonus, true),
                  resistable: false,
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
    const tiles =
        direction !== null
            ? host.range.tiles.map((offset) =>
                  Vec2.add(host.occupancy.tile, Tile.rotate(offset, direction)),
              )
            : [];

    // The deployment check looks up enemy grid positions, independently of attack targeting.
    return (
        tiles.length > 0 &&
        units
            .all(battle)
            .some(
                (target) =>
                    target.lifecycle === "ACTIVE" &&
                    hasVitality(target) &&
                    isAlive(target) &&
                    hasLayer(target) &&
                    hasTargetable(target) &&
                    target.targetable.category === "DEFAULT" &&
                    hasClassification(target) &&
                    target.definition.classification.side === "ENEMY" &&
                    matchesRank(target, ["ELITE", "BOSS"]) &&
                    tiles.some((tile) => Vec2.equal(tile, World.toTile(target.position))),
            )
    );
}

function wildFire(fire: NonNullable<Parameters["wildFire"]>) {
    const sampleSpeed = fire.maximizeOnElite
        ? (rng: ReturnType<typeof createRng>, guaranteed: boolean) =>
              guaranteed
                  ? fire.attackSpeedMax - fire.factor
                  : rng.int(fire.attackSpeedMin, fire.attackSpeedMax)
        : () => 0;
    const sampleElite = fire.maximizeOnElite ? hasElite : () => false;

    return (battle: BattleState, host: units.Unit): BattleState => {
        if (!hasSkill(host) || !hasAction(host) || !hasOccupancy(host) || !hasRange(host)) {
            return battle;
        }

        const guaranteed = sampleElite(battle, host);
        const rng = createRng(battle.execution.rngState);
        const sp = guaranteed ? fire.spMax - fire.factor : rng.int(fire.spMin, fire.spMax);
        const speed = sampleSpeed(rng, guaranteed);

        battle = replaceIn(battle, ["execution", "rngState"], rng.state());
        const reference = units.ref(host);
        battle = modify(battle, reference, sp, false).state;

        if (speed === 0 || reference.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        return units.update(
            battle,
            reference,
            setSpeedContribution({
                id: "eyjafjalla/wild-fire",
                group: null,
                value: [modifier({ addition: speed })],
            }),
        );
    };
}

export function talentHooks({
    flameBreath: breath,
    wildFire: fire,
    eliteHitSp,
}: Parameters): Hooks {
    let hooks = Hooks.empty();
    if (eliteHitSp > 0) {
        hooks = hooks.set(sourceFormula, {
            id: "eyjafjalla/elite-hit-sp",
            priority: 0,
            invoke(state, { request }, parameters) {
                const source = request.source?.get(state);
                const target = request.target.get(state);
                if (
                    source !== undefined &&
                    hasSkill(source) &&
                    target !== undefined &&
                    hasClassification(target) &&
                    matchesRank(target, ["ELITE", "BOSS"])
                ) {
                    state = modify(state, units.ref(source), eliteHitSp, false).state;
                }

                return { state, value: parameters };
            },
        });
    }

    const programs: ((battle: BattleState, source: Ref<units.Unit>) => BattleState)[] = [];
    if (breath !== null && !breath.roster) {
        const aura = flameBreath(breath.attackBonus, false);
        programs.push(
            (battle, source) =>
                install(battle, null, aura, {
                    source,
                    scopes: [source],
                    resistable: false,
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
