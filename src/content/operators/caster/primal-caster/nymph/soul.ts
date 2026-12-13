import type { State } from "../../../../../core/battle/index.js";
import { settling } from "../../../../../core/battle/resource/hp/decrease.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import {
    hasElemental,
    recoveryEnded,
    type Elemental,
} from "../../../../../core/unit/capability/elemental/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { ref, update, setHook, removeHook, type Unit } from "../../../../../core/unit/index.js";
import { isInBurst } from "../trait.js";
import type { Parameters } from "./parameters.js";

type Victim = Unit & Vitality & Elemental;

type Pulse = effects.Effect<{ readonly next: number }, Victim>;

const id = "nymph/lost-soul";

function fromSource(source: Ref<Unit>) {
    return (effect: effects.Effect) =>
        effect.definition.id === id && effect.source === source && effect.lifecycle !== "ENDING";
}

function periodic(
    scale: number,
    intervalTicks: number,
): effects.Definition<Pulse["state"], Victim> {
    function pulse(battle: State, self: Pulse) {
        const source = self.source?.get(battle);
        if (
            battle.tick < self.state.next ||
            source?.lifecycle !== "ACTIVE" ||
            !hasOffense(source)
        ) {
            return battle;
        }

        battle = effects.setState(battle, ref(self), { next: battle.tick + intervalTicks });

        return damage.deal(
            battle,
            damage.createRequest({
                source: ref(source),
                target: self.ref.host,
                applyWay: "NONE",
                attackType: "BUFF",
                attackHit: null,
                parameters: {
                    type: "ELEMENTAL",
                    attack: { power: resolveAttack(battle, source), multiplier: scale },
                },
            }),
        ).state;
    }

    return {
        id,
        group: { id, type: "DEFAULT", partition: (_battle, source) => source, priority: scale },
        initialize: (battle) => ({ next: battle.tick }),
        onEnable(battle, self) {
            const source = self.source!;
            battle = update(
                battle,
                self.ref.host,
                setHook(recoveryEnded, {
                    id: `@effect/${self.id}/recovery`,
                    priority: 0,
                    invoke: (battle, { host }) => ({
                        state: effects.removeMatching(
                            battle,
                            host,
                            fromSource(source),
                            "RECOVERY_ENDED",
                        ),
                        value: undefined,
                    }),
                }),
            );
            const current = ref(self).get(battle);

            return current?.lifecycle === "ACTIVE" ? pulse(battle, current) : battle;
        },
        onTick: pulse,
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(recoveryEnded, `@effect/${self.id}/recovery`)),
    };
}

function apply(
    battle: State,
    source: Ref<Unit>,
    target: Ref<Unit & Vitality>,
    dot: ReturnType<typeof periodic>,
) {
    const victim = target.get(battle);
    if (
        source.get(battle)?.lifecycle !== "ACTIVE" ||
        !victim ||
        !living(victim) ||
        !hasElemental(victim) ||
        !isInBurst(victim, "NECROSIS")
    ) {
        return battle;
    }

    return effects.install(battle, ref(victim), dot, {
        source,
        scopes: [source],
        enabled: true,
        durable: false,
        resistable: false,
        expiration: { type: "INFINITE" },
    }).state;
}

export function enhancedSoul(talent: Parameters["soul"], scale: number) {
    // The skill's product explicitly attaches to the original talent, even with PRI-Y equipped.
    const dot = talent?.parent === "nymph_t_1" ? periodic(scale, TICKS_PER_SECOND) : null;

    return (battle: State, source: Ref<Unit>, target: Ref<Unit & Vitality>) =>
        dot ? apply(battle, source, target, dot) : battle;
}

export function lostSoul(talent: Parameters["soul"]) {
    if (talent === null) {
        return Hooks.empty();
    }

    const dot = periodic(talent.scale, talent.intervalTicks);
    const listener: effects.Definition<object, Victim> = {
        id: "nymph/soul-listener",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            const source = self.source!;
            const target = self.ref.host;

            return reason === "EXPIRED" && !effects.forHost(battle, target).some(fromSource(source))
                ? apply(battle, source, target, dot)
                : battle;
        },
    };

    return Hooks.empty().set(settling, {
        id,
        priority: 0,
        accepts: (_battle, context) =>
            context.type === "DAMAGE" && context.request.nature !== "LOSS",
        invoke(battle, { request: { source, target } }, pending) {
            const victim = target.get(battle);
            if (
                source &&
                victim &&
                hasElemental(victim) &&
                !effects.forHost(battle, target).some(fromSource(source))
            ) {
                battle = effects.install(battle, ref(victim), listener, {
                    source,
                    scopes: [source],
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: { type: "DEADLINE", tick: battle.tick + secondsToTicks(0.1) },
                }).state;
            }

            return { state: battle, value: pending };
        },
    });
}
