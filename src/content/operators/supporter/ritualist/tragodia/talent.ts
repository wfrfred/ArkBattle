import type { State } from "../../../../../core/battle/index.js";
import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { Vec2 } from "../../../../../core/common/vector.js";
import * as effects from "../../../../../core/effect/index.js";
import { isParalysisExemptAction } from "../../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../../core/hook.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasSide, side } from "../../../../../core/unit/capability/classification/index.js";
import * as elemental from "../../../../../core/unit/capability/elemental/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange, resolveRange } from "../../../../../core/unit/capability/range/index.js";
import {
    all,
    compose,
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";
import type { Operator } from "../../../common/unit.js";

export function neural(
    battle: State,
    source: Ref<Unit>,
    target: Ref<Unit & elemental.Elemental>,
    power: number,
    attackType: ep.AttackType,
) {
    return ep.deal(battle, {
        source,
        target,
        applyWay: attackType === "NORMAL" ? "MELEE" : "NONE",
        attackType,
        nature: "DAMAGE",
        parameters: { type: "NEURAL", power },
    }).state;
}

export function spread(
    battle: State,
    host: Ref<Operator>,
    target: Ref<Unit>,
    pulse: Parameters["pulse"],
) {
    const source = host.get(battle);
    const main = target.get(battle);
    if (source?.lifecycle !== "ACTIVE" || main?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const others = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(elemental.hasElemental)
        .filter(
            (unit) =>
                ref(unit) !== target &&
                Vec2.distanceSquared(unit.position, main.position) <= pulse.radius ** 2,
        )
        .map(ref)
        .toArray();

    for (const other of others) {
        const current = host.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            break;
        }

        battle = neural(
            battle,
            host,
            other,
            resolveAttack(battle, current) * pulse.secondary,
            "ADDITION",
        );
    }

    return battle;
}

export function attachment(pulse: Parameters["pulse"]) {
    return (battle: State, host: Ref<Operator>, target: Ref<Unit>) => {
        battle = spread(battle, host, target, pulse);
        const main = target.get(battle);
        const source = host.get(battle);

        return source?.lifecycle === "ACTIVE" &&
            main?.lifecycle === "ACTIVE" &&
            elemental.hasElemental(main)
            ? neural(battle, host, ref(main), resolveAttack(battle, source) * pulse.main, "NORMAL")
            : battle;
    };
}

type Attacker = Unit & actions.ActionCapability & elemental.Elemental;

function watch({ speed, power }: NonNullable<Parameters["dream"]>) {
    return {
        id: "tragodia/dream-watch",
        group: null,
        initialize: () => ({}),
        onEnable(state, self) {
            const id = `@effect/${self.id}/dream`;
            const target = self.ref.host;
            const slow = actions.setSpeedContribution({
                id,
                group: { id: "tragodia/dream", priority: -speed },
                value: [modifier({ addition: speed })],
            });
            const clear = actions.removeSpeedContribution(id);
            if (elemental.getRecovery(target.get(state)!)?.type === "NEURAL") {
                state = update(state, target, slow);
            }

            return update(
                state,
                target,
                compose(
                    setHook(elemental.recoveryStarted, {
                        id,
                        priority: 0,
                        accepts: (_, { event }) => event.type === "NEURAL",
                        invoke: (current) => ({
                            state: update(current, target, slow),
                            value: undefined,
                        }),
                    }),
                    setHook(elemental.recoveryEnded, {
                        id,
                        priority: 0,
                        invoke: (current) => ({
                            state: update(current, target, clear),
                            value: undefined,
                        }),
                    }),
                    setHook(actions.beforeRelease, {
                        id,
                        priority: 0,
                        invoke(current, { execution }) {
                            const owner = self.source!;
                            const source = owner.get(current);
                            const enemy = target.get(current);
                            const action =
                                enemy?.action.actions.getByExecution(execution)?.definition;
                            if (
                                source?.lifecycle === "ACTIVE" &&
                                hasSide(source) &&
                                hasRange(source) &&
                                hasOccupancy(source) &&
                                enemy &&
                                action?.normalAttack &&
                                !isParalysisExemptAction(action) &&
                                targeting.damage(source)(current)(enemy) &&
                                targeting.inCategories(["DEFAULT"])(enemy) &&
                                targeting.inLayers(["GROUND", "AIR"])(enemy) &&
                                targeting.inRange(source.position, resolveRange(source))(enemy)
                            ) {
                                current = neural(current, owner, target, power, "BUFF");
                            }

                            return { state: current, value: undefined };
                        },
                    }),
                ),
            );
        },
        onDisable(state, self) {
            const id = `@effect/${self.id}/dream`;

            return update(
                state,
                self.ref.host,
                compose(
                    removeHook(actions.beforeRelease, id),
                    removeHook(elemental.recoveryStarted, id),
                    removeHook(elemental.recoveryEnded, id),
                    actions.removeSpeedContribution(id),
                ),
            );
        },
    } satisfies effects.Definition<object, Attacker>;
}

export function dream(talent: NonNullable<Parameters["dream"]>) {
    const child = watch(talent);
    const aura = entryAura(
        "tragodia/dream",
        child,
        (_battle, _source, target): target is Attacker =>
            side("ENEMY")(target) && actions.hasAction(target) && elemental.hasElemental(target),
    );

    return Hooks.empty().set(entered, {
        id: "tragodia/dream",
        priority: 0,
        invoke(battle, unit) {
            const owner = ref(unit);

            return {
                state: effects.install(battle, owner, aura, {
                    source: owner,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: true,
                    resistable: false,
                }).state,
                value: undefined,
            };
        },
    });
}
