import { blockedUnits } from "../../../../../core/battle/blocking/index.js";
import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import {
    sleep,
    isSleeping,
    sleepTargetRestriction,
} from "../../../../../core/effects/abnormal/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import {
    hasAction,
    released,
    type ActionCapability,
} from "../../../../../core/unit/capability/action/index.js";
import { blocker, type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import {
    groupTag,
    hasProfession,
    hasSide,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    allowsRestrictions,
    type Targetable,
} from "../../../../../core/unit/capability/targetable/capability.js";
import { canReceiveHp, living } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    entered,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";

function ally(target: Unit): target is Unit & Targetable {
    return (
        living(target) &&
        isPresent(target) &&
        side("ALLY")(target) &&
        targeting.inCategories(["DEFAULT"])(target) &&
        targeting.inLayers(["GROUND", "AIR"])(target)
    );
}

type KnightRecipient = Unit & ActionCapability & skills.SkillCapability;

export function knight(amount: number | null) {
    if (amount === null) {
        return Hooks.empty();
    }

    const id = "blemishine/sword-and-shield";
    const child = {
        id,
        group: { id, type: "DEFAULT", priority: amount },
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;

            return update(
                battle,
                host,
                setHook(released, {
                    id: `@effect/${self.id}/recover`,
                    priority: 0,
                    accepts(battle, { execution }) {
                        const source = host.get(battle)!;

                        return (
                            source.skill.definition.sp?.recovery.type === "HIT" &&
                            source.action.actions.getByExecution(execution)?.definition
                                .normalAttack === true
                        );
                    },
                    invoke: (battle) => ({
                        state: skills.modify(battle, host, amount, false).state,
                        value: undefined,
                    }),
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(released, `@effect/${self.id}/recover`)),
    } satisfies effects.Definition<object, KnightRecipient>;
    const aura = entryAura(
        "blemishine/knight-aura",
        child,
        (battle, source, target): target is KnightRecipient =>
            ally(target) &&
            allowsRestrictions(battle, source)(target) &&
            hasAction(target) &&
            skills.hasSkill(target),
    );

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state: effects.install(battle, ref(self), aura, {
                source: ref(self),
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state,
            value: undefined,
        }),
    });
}

export function deploymentRecovery(amount: number | null) {
    if (amount === null) {
        return Hooks.empty();
    }

    const kazimierz = groupTag("kazimierz");
    const listener: effects.Definition<object, Unit & skills.SkillCapability> = {
        id: "blemishine/kazimierz-deployment",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;

            return observers.setHook(battle, observers.entered, {
                id: `@effect/${self.id}/deployment`,
                priority: 0,
                accepts: (battle, target) =>
                    ref(target) !== host &&
                    ally(target) &&
                    allowsRestrictions(battle, host.get(battle)!)(target) &&
                    kazimierz(target) &&
                    hasProfession(target) &&
                    target.definition.profession.base !== "TOKEN" &&
                    target.definition.profession.base !== "TRAP" &&
                    cardForUnit(battle, ref(target)) !== null,
                invoke: (battle) => ({
                    state: skills.modify(battle, host, amount, false).state,
                    value: undefined,
                }),
            });
        },
        onDisable: (battle, self) =>
            observers.removeHook(battle, observers.entered, `@effect/${self.id}/deployment`),
    };

    return Hooks.empty().set(entered, {
        id: listener.id,
        priority: 0,
        invoke(battle, self) {
            if (skills.hasSkill(self)) {
                battle = effects.install(battle, ref(self), listener, {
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

export function mercy(scale: number | null) {
    if (scale === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(sourceFormula, {
        id: "blemishine/mercy",
        priority: 0,
        accepts: (battle, { request }) => isSleeping(battle, request.target),
        invoke: (battle, _context, value) => ({
            state: battle,
            value: {
                ...value,
                attack: { ...value.attack, multiplier: value.attack.multiplier * scale },
            },
        }),
    });
}

type SleepHost = Unit & Sided & Blocker;

const ownTile = fromTiles([[0, 0]], "RIGHT");

export function putToSleep(
    battle: BattleState,
    host: Ref<SleepHost>,
    ticks: number,
    mode: "DEPLOYMENT" | "S2",
) {
    const source = host.get(battle)!;
    const eligible = targeting.damage(
        source,
        mode === "S2" ? (rule) => rule === sleepTargetRestriction : undefined,
    )(battle);
    const blocked = blockedUnits(battle, host).filter(eligible);
    const targets = all(battle)
        .filter(eligible)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND"]))
        .filter(targeting.inRange(source.position, ownTile))
        .concat(() => blocked)
        .distinct(ref);

    for (const target of targets) {
        if (host.get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }
        if (canReceiveHp(battle, ref(target))) {
            battle = effects.install(battle, ref(target), sleep, {
                source: host,
                scopes: [],
                expiration: effects.duration(ticks),
                resistable: false,
                durable: false,
                enabled: true,
            }).state;
        }
    }

    return battle;
}

export function deploymentSleep(ticks: number | null) {
    if (ticks === null) {
        return Hooks.empty();
    }

    const delay: effects.Definition<object, SleepHost> = {
        id: "blemishine/deployment-sleep",
        group: null,
        initialize: () => ({}),
        onEnd: (battle, self, reason) =>
            reason === "EXPIRED" ? putToSleep(battle, self.ref.host, ticks, "DEPLOYMENT") : battle,
    };

    return Hooks.empty().set(entered, {
        id: delay.id,
        priority: 0,
        invoke(battle, self) {
            if (hasSide(self) && blocker.hasBlocker(self)) {
                battle = effects.install(battle, ref(self), delay, {
                    source: ref(self),
                    scopes: [],
                    expiration: effects.duration(secondsToTicks(0.1)),
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
