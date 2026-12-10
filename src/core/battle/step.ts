import type { State } from "./state.js";
import type { Unit } from "../unit/unit.js";
import type { Operation } from "../unit/capability/skill/activation.js";
import { replaceIn } from "../common/object.js";
import { ref, type Ref } from "../common/ref.js";
import {
    advance as advanceDeployment,
    resolveDeploymentCommands,
    type DeploymentCommand,
} from "./deployment/operations.js";
import { advance as advanceSchedule } from "./schedule/operations.js";
import { advance as advanceUnits } from "../unit/operations.js";
import { advance as advanceEffects } from "../effect/operations.js";
import * as units from "../unit/query.js";
import { hasVitality } from "../unit/capability/vitality/capability.js";
import * as vitality from "../unit/capability/vitality/operations.js";
import { hasElemental } from "../unit/capability/elemental/capability.js";
import * as elemental from "../unit/capability/elemental/operations.js";
import { hasSkill, type Skill } from "../unit/capability/skill/capability.js";
import * as skills from "../unit/capability/skill/operations.js";
import * as actions from "../unit/capability/action/operations.js";
import { forUnit } from "../unit/capability/action/query.js";
import {
    hasAction,
    type Definition as CapabilityDefinition,
} from "../unit/capability/action/capability.js";
import * as presence from "../unit/capability/presence/capability.js";
import { advance as advanceProjectiles } from "../projectile/operations.js";
import * as projectiles from "../projectile/query.js";
import { hasRoute } from "../unit/capability/route/capability.js";
import * as route from "../unit/capability/route/operations.js";
import { hasLocomotion } from "../unit/capability/locomotion/capability.js";
import * as locomotion from "../unit/capability/locomotion/operations.js";
import { hasBlockable } from "../unit/capability/blocking/blockable/blockable.js";
import * as blockable from "../unit/capability/blocking/blockable/operations.js";
import { hasShiftable } from "../unit/capability/shifting/shiftable.js";
import * as unbalance from "../unit/capability/shifting/unbalance.js";
import { advance as advanceBlocking } from "./blocking/operations.js";

export interface SkillCommand {
    readonly type: "SKILL";
    readonly ref: Ref<Unit & Skill>;
    readonly operation: "ACTIVATE" | Operation;
}

export type Command = DeploymentCommand | SkillCommand;

export function step(battle: State, commands: readonly Command[]): State {
    const projectileCandidates = projectiles.all(battle).map(projectiles.ref);
    let state = replaceIn(battle, ["events"], []);

    state = advanceDeployment(state);

    state = resolveDeploymentCommands(
        state,
        commands.filter((command) => command.type !== "SKILL"),
    );

    state = advanceSchedule(state);

    state = advanceUnits(state);

    state = advanceEffects(state);

    state = advanceVitality(state);

    state = advanceElements(state);

    state = advanceSkills(
        state,
        commands.filter((command) => command.type === "SKILL"),
    );

    state = advanceActions(state);

    state = advanceProjectiles(state, projectileCandidates);

    state = advanceMovement(state);

    state = advanceBlocking(state);

    return replaceIn(state, ["tick"], battle.tick + 1);
}

function advanceVitality(battle: State): State {
    const candidates = units.all(battle).filter(hasVitality);

    for (const unit of candidates) {
        battle = vitality.advance(battle, units.ref(unit));
    }

    return battle;
}

function advanceElements(battle: State): State {
    const candidates = units.all(battle).filter(hasElemental);

    for (const unit of candidates) {
        battle = elemental.advance(battle, units.ref(unit));
    }

    return battle;
}

function advanceSkills(state: State, commands: readonly SkillCommand[]): State {
    const candidates = units.all(state).filter(hasSkill);

    for (const unit of candidates) {
        state = skills.advance(state, units.ref(unit));
    }

    for (const command of commands) {
        const unit = command.ref.get(state);
        if (unit === undefined) {
            continue;
        }

        if (command.operation === "ACTIVATE") {
            if (unit.skill.definition.activation?.trigger === "MANUAL") {
                state = skills.request(state, ref(unit.skill)).state;
            }
        } else if (unit.skill.activation !== null) {
            state = skills.operate(state, ref(unit.skill.activation), command.operation).state;
        }
    }

    return state;
}

export function advanceActions(battle: State): State {
    const initial = battle;
    const candidates = units.all(initial);

    for (const candidate of candidates.filter(hasAction)) {
        const source = units.ref(candidate);

        battle = actions.advanceCooldowns(battle, candidate);

        for (const reference of forUnit(initial, source)) {
            battle = actions.advance(battle, reference);
        }

        const unit = source.get(battle);
        if (unit?.lifecycle !== "ACTIVE" || !presence.isPresent(unit)) {
            continue;
        }

        const configuration = unit.definition.action as CapabilityDefinition<object>;
        const selected = configuration.select?.(battle, unit) ?? {
            state: battle,
            value: unit.action.actions.values().map(({ definition }) => definition.id),
        };
        battle = selected.state;

        for (const id of new Set(selected.value)) {
            const latest = source.get(battle);
            if (latest?.lifecycle !== "ACTIVE") {
                break;
            }

            const started = actions.startConfigured(battle, latest, id);
            battle =
                started.value !== null
                    ? actions.advance(started.state, started.value)
                    : started.state;
        }
    }

    return battle;
}

export function advanceMovement(battle: State): State {
    const candidates = units.all(battle);

    for (const unit of candidates.filter(hasBlockable)) {
        battle = blockable.advanceOffset(battle, units.ref(unit));
    }

    for (const initial of candidates) {
        const reference = units.ref(initial);
        if (hasRoute(initial)) {
            battle = route.advance(battle, units.ref(initial));
        }

        const unit = reference.get(battle);
        if (unit?.lifecycle !== "ACTIVE" || !hasLocomotion(unit)) {
            continue;
        }

        const pendingUnbalance = hasShiftable(unit) ? unit.shiftable.unbalance : null;
        battle = locomotion.advance(battle, units.ref(unit));

        if (pendingUnbalance?.lifecycle === "ACTIVE") {
            battle = unbalance.advance(battle, unbalance.ref(pendingUnbalance));
        }
    }

    return battle;
}
