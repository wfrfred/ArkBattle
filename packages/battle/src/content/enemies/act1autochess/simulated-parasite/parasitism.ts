import {
    defineContentEvent,
    emitContentEvent,
    type State as BattleState,
} from "../../../../core/battle/index.js";
import * as ep from "../../../../core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import {
    duration,
    forHost,
    install,
    remove,
    removeMatching,
    type Definition,
} from "../../../../core/effect/index.js";
import { selfBind } from "../../../../core/effects/abnormal/index.js";
import { isEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { Hooks } from "../../../../core/hook.js";
import { blockable, type Blockable } from "../../../../core/unit/capability/blocking/index.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import * as elemental from "../../../../core/unit/capability/elemental/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { hasOffense, resolveAttack } from "../../../../core/unit/capability/offense/index.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    optional,
    ref,
    removeHook,
    setHook,
    relocate,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export const parasiteAttached = defineContentEvent<{ readonly source: Ref<Unit> }>(
    "simulated-parasite.attached",
);

export const parasiteReborn = defineContentEvent<{ readonly host: Ref<Unit> }>(
    "simulated-parasite.reborn",
);

const cross = fromTiles(
    [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
    ],
    "RIGHT",
);

function spread(battle: BattleState, source: Ref<Unit>, host: Ref<Unit>, type: elemental.Type) {
    const owner = source.get(battle);
    const target = host.get(battle);
    if (!owner || !hasSide(owner) || !target) {
        return battle;
    }

    const receivers = all(battle)
        .filter(targeting.elementDamage(owner)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(World.toTile(target.position), cross))
        .map(ref)
        .toArray();

    for (const receiver of receivers) {
        battle = ep.deal(battle, {
            source,
            target: receiver,
            nature: "DAMAGE",
            applyWay: "NONE",
            attackType: "NONE",
            parameters: { type, power: 1000 },
        }).state;
    }

    return battle;
}

const reborn: Definition<object, Unit & locomotion.Locomotion> = {
    id: "simulated-parasite/reborn",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        const host = self.ref.host;
        if (host.get(battle)?.lifecycle === "ACTIVE") {
            battle = emitContentEvent(battle, parasiteReborn, { host });
        }

        return update(
            battle,
            host,
            locomotion.setRestriction({
                id: `@effect/${self.id}/reborn`,
                group: null,
                value: { allows: () => false },
            }),
        );
    },
    onDisable: (battle, self) =>
        update(battle, self.ref.host, locomotion.removeRestriction(`@effect/${self.id}/reborn`)),
};

const attachmentId = "simulated-parasite/attachment";

export function isParasitic(battle: BattleState, self: Unit) {
    const source = ref(self);

    return forHost(battle, source).some(
        (effect) =>
            effect.source === source &&
            effect.definition.id === selfBind.id &&
            isEffectiveEffect(battle, effect),
    );
}

function attachment(
    source: Ref<Unit & Blockable>,
    { attackScale, elementScale }: Parameters,
): Definition<{ readonly start: number }, Unit & Vitality> {
    const tether = { ...selfBind };

    return {
        id: attachmentId,
        group: { id: attachmentId, type: "DEFAULT", priority: -1 },
        initialize: (battle) => ({ start: battle.tick }),
        onEnable(battle, self) {
            const host = self.ref.host;
            const owner = source.get(battle);
            const target = host.get(battle);
            if (!target || owner?.blockable.relation?.blocker.id !== host.id) {
                return remove(battle, ref(self));
            }

            battle = relocate(battle, source, World.toTile(target.position));
            battle = install(battle, source, tether, {
                source,
                scopes: [ref(self)],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            }).state;

            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            if (source.get(battle)?.lifecycle === "ACTIVE") {
                battle = emitContentEvent(battle, parasiteAttached, { source });
            }

            const id = `@effect/${self.id}/parasite`;

            return update(
                battle,
                host,
                optional(
                    elemental.hasElemental,
                    compose(
                        setHook(ep.receiving, {
                            id,
                            priority: 0,
                            invoke: (state, _context, pending) => ({
                                state,
                                value:
                                    pending.type === "NORMAL"
                                        ? { ...pending, amount: pending.amount * elementScale }
                                        : pending,
                            }),
                        }),
                        setHook(elemental.recoveryStarted, {
                            id,
                            priority: 0,
                            invoke: (state, { event }) => ({
                                state: spread(state, source, host, event.type),
                                value: undefined,
                            }),
                        }),
                    ),
                ),
            );
        },
        onTick(battle, self) {
            const age = battle.tick - self.state.start;
            const host = self.ref.host;
            const owner = source.get(battle);
            if (
                !owner ||
                !living(owner) ||
                (age % 6 === 0 && owner.blockable.relation?.blocker.id !== host.id)
            ) {
                return remove(battle, ref(self), "DETACHED");
            }
            // 阻挡插值结束时落实寄生落点，保留用于检查寄生的原阻挡关系。
            if (age === 7) {
                const target = host.get(battle);
                if (target) {
                    battle = relocate(battle, source, World.toTile(target.position));
                }
            }

            if (age <= 0 || age % 30 !== 0 || !hasOffense(owner)) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source,
                    target: host,
                    attackType: "BUFF",
                    applyWay: "NONE",
                    attackHit: null,
                    parameters: {
                        type: "ARTS",
                        attack: { power: resolveAttack(battle, owner), multiplier: attackScale },
                    },
                }),
            ).state;
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/parasite`;
            battle = update(
                battle,
                self.ref.host,
                optional(
                    elemental.hasElemental,
                    compose(
                        removeHook(ep.receiving, id),
                        removeHook(elemental.recoveryStarted, id),
                    ),
                ),
            );

            return removeMatching(
                battle,
                source,
                (e) => e.definition === tether && e.source === source,
                "DETACHED",
            );
        },
        onEnd(battle) {
            const owner = source.get(battle);
            if (
                !owner ||
                !living(owner) ||
                owner.blockable.relation !== null ||
                !locomotion.hasLocomotion(owner)
            ) {
                return battle;
            }

            return install(battle, ref(owner), reborn, {
                source,
                scopes: [],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: duration(30),
            }).state;
        },
    };
}

export function parasitism(parameters: Parameters) {
    return Hooks.empty().set(blockable.acquired, {
        id: attachmentId,
        priority: 0,
        invoke(battle, { host, relation }) {
            const target = relation.blocker.get(battle);
            if (
                target &&
                living(target) &&
                !forHost(battle, relation.blocker).some(
                    (effect) =>
                        effect.definition.id === attachmentId &&
                        effect.source === host &&
                        effect.lifecycle !== "ENDING",
                )
            ) {
                battle = removeMatching(battle, host, (e) => e.definition === reborn, "ATTACHED");
                battle = install(battle, ref(target), attachment(host, parameters), {
                    source: host,
                    scopes: [host],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
