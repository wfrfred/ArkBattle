import type { State as BattleState } from "../../../../../core/battle/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { allows } from "../../../../../core/restriction.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    optional,
    setHook,
    removeHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import * as projectileEvents from "../../../../common/projectiles/event.js";
import * as tracking from "../../../../common/projectiles/tracking.js";
import { cast } from "./cast.js";
import type { Parameters } from "./parameters.js";
import { allies, hasActiveSkill, type Talents } from "./talent.js";
import type { Toska } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Target = Unit & Vitality & skills.SkillCapability;

const markId = "toska/s2-trigger";
const buffId = "toska/auto-skill";
const interval = secondsToTicks(0.2);

function select(battle: BattleState, source: Toska) {
    const eligible = allies(battle, source)
        .filter(hasActiveSkill)
        .filter(
            (target) =>
                !effects
                    .forHost(battle, ref(target))
                    .some(
                        (effect) =>
                            effect.lifecycle !== "ENDING" &&
                            (effect.definition.id === markId || effect.definition.id === buffId),
                    ),
        );

    return topK(
        eligible,
        1,
        (a, b) => Number(a === source) - Number(b === source) || b.ref.id - a.ref.id,
    ).map(ref);
}

function available(battle: BattleState, unit: Target) {
    const activation = unit.definition.skill.definition.activation;
    if (!activation || activation.trigger === "PASSIVE") {
        return false;
    }

    const sp = unit.skill.sp?.value ?? 0;
    // Only the owning unit and its own skill may be passed to this target predicate.
    const accepts = activation.accepts as skills.ActivationDefinition["accepts"];

    return (
        sp >= activation.requirement &&
        sp >= activation.cost &&
        allows<skills.ActivationRestrictionContext>(
            battle,
            { self: unit },
            unit.skill.activationRestrictions,
            (r) => activation.ignoreRestrictions.includes(r),
        ) &&
        (accepts?.(battle, ref(unit), unit.skill) ?? true)
    );
}

interface Check {
    readonly next: number;
}

function initialize(battle: BattleState) {
    return { next: battle.tick + interval };
}

function automatic(speed: number): effects.Definition<Check, Target> {
    return {
        id: buffId,
        group: { id: buffId, type: "EXTEND", partition: (_state, source) => source },
        initialize,
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    actions.hasAction,
                    actions.setSpeedContribution({
                        id: `@effect/${self.id}/speed`,
                        group: null,
                        value: [modifier({ addition: speed })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                optional(
                    actions.hasAction,
                    actions.removeSpeedContribution(`@effect/${self.id}/speed`),
                ),
            ),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), initialize(battle));
            const { skill } = self.ref.host.get(battle)!;

            return skill.definition.activation?.trigger === "MANUAL"
                ? skills.request(battle, ref(skill)).state
                : battle;
        },
    };
}

function mark(
    source: Ref<Toska>,
    skill: Skill,
    talents: Talents,
): effects.Definition<Check, Target> {
    function trigger(battle: BattleState, self: effects.Effect<Check, Target>) {
        battle = effects.remove(battle, ref(self));
        battle = effects.install(battle, self.ref.host, automatic(skill.speed), {
            source,
            scopes: [],
            expiration: { type: "DEADLINE", tick: battle.tick + skill.durationTicks },
            enabled: true,
            resistable: false,
            durable: true,
        }).state;

        return talents.triggered(battle, source);
    }

    return {
        id: markId,
        group: { id: markId, type: "UNIQUE", partition: (_state, owner) => owner },
        initialize,
        onInstall: (battle) => talents.applied(battle, source),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(skills.activationStarted, {
                    id: `@effect/${self.id}/skill`,
                    priority: 0,
                    invoke: (state) => ({ state: trigger(state, self), value: undefined }),
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(skills.activationStarted, `@effect/${self.id}/skill`),
            ),
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            return available(battle, self.ref.host.get(battle)!)
                ? trigger(battle, self)
                : effects.setState(battle, ref(self), initialize(battle));
        },
    };
}

export function createS2(skill: Skill, talents: Talents) {
    const launch = tracking.standard<Toska, Target, object>(
        { id: "projectile_chr_tocka_s2", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        (battle, self, reason) => {
            const { target, source } = self.state;
            if (reason !== "ARRIVED" || !canReceiveHp(battle, target)) {
                return battle;
            }

            battle = projectileEvents.impact(battle, self, target);

            return effects.install(battle, target, mark(source, skill, talents), {
                source,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            }).state;
        },
    );

    return cast<Target>(
        skill,
        "toska/s2",
        { type: "FIXED", durationTicks: 65, triggers: [{ type: "RELEASE", offsetTicks: 24 }] },
        select,
        (battle, host) => {
            const [target] = select(battle, host.get(battle)!);

            return target ? launch(battle, host, target, {}).state : battle;
        },
    );
}
