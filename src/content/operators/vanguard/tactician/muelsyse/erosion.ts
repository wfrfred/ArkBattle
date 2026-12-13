import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { inRange } from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import * as elemental from "../../../../../core/unit/capability/elemental/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasRange, resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { modify } from "../../../../../core/unit/capability/skill/index.js";
import { hasVitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    entered,
    setHook,
    removeHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";
import { reinforcements } from "../owner.js";
import { isLive } from "../rally-point.js";
import type { Parameters } from "./parameters.js";
import { flowRange, isFlow, isMain } from "./summons/flow.js";

type Erosion = NonNullable<Parameters["erosion"]>;

export function injuryHooks(erosion: Parameters["erosion"]) {
    if (!erosion) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.sourceApplied, {
        id: "muelsyse/erosion",
        priority: 0,
        invoke(battle, { request, received }) {
            const target = request.target.get(battle);
            if (
                request.nature !== "LOSS" &&
                received.amount > 0 &&
                target &&
                elemental.hasElemental(target)
            ) {
                battle = ep.deal(battle, {
                    source: request.source,
                    target: ref(target),
                    attackType: "NORMAL",
                    applyWay: "NONE",
                    nature: "DAMAGE",
                    parameters: { type: "EROSION", power: received.amount * erosion.ratio },
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

function covers(battle: BattleState, source: Ref<Unit>, target: Unit) {
    const owner = source.get(battle);
    if (owner?.lifecycle !== "ACTIVE" || !hasOccupancy(owner) || !hasRange(owner)) {
        return false;
    }

    return (
        inRange(owner.position, resolveRange(owner))(target) ||
        reinforcements(battle, source)
            .filter(isFlow)
            .some((flow) => inRange(flow.position, flowRange(flow))(target))
    );
}

function burstHooks(burst: NonNullable<Erosion["burst"]>) {
    const child = {
        id: "muelsyse/erosion-burst",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const source = self.source!;
            const id = `@effect/${self.id}/erosion`;

            return update(
                battle,
                self.ref.host,
                compose(
                    setHook(elemental.burstStarting, {
                        id,
                        priority: 0,
                        invoke(battle, { host, event }) {
                            const target = host.get(battle);
                            if (
                                event.type === "EROSION" &&
                                target &&
                                covers(battle, source, target)
                            ) {
                                const main = reinforcements(battle, source).find(isMain);
                                if (main && isLive(battle, ref(main))) {
                                    battle = modify(battle, ref(main), burst.sp, false).state;
                                }
                            }

                            return { state: battle, value: undefined };
                        },
                    }),
                    setHook(elemental.burstStarted, {
                        id,
                        priority: 0,
                        invoke(battle, { host, event }) {
                            const target = host.get(battle);
                            const owner = source.get(battle);
                            if (
                                event.state.type === "EROSION" &&
                                target &&
                                hasVitality(target) &&
                                owner &&
                                hasOffense(owner) &&
                                covers(battle, source, target)
                            ) {
                                battle = damage.deal(
                                    battle,
                                    damage.createRequest({
                                        source,
                                        target: ref(target),
                                        attackHit: null,
                                        applyWay: "NONE",
                                        parameters: {
                                            type: "ELEMENTAL",
                                            attack: {
                                                power: resolveAttack(battle, owner) * burst.scale,
                                            },
                                        },
                                    }),
                                ).state;
                            }

                            return { state: battle, value: undefined };
                        },
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/erosion`;

            return update(
                battle,
                self.ref.host,
                compose(
                    removeHook(elemental.burstStarting, id),
                    removeHook(elemental.burstStarted, id),
                ),
            );
        },
    } satisfies effects.Definition<object, Unit & elemental.Elemental>;
    const enemy = side("ENEMY");
    const aura = entryAura(
        "muelsyse/erosion-aura",
        child,
        (_battle, _source, target): target is Unit & elemental.Elemental =>
            enemy(target) && elemental.hasElemental(target),
    );

    return Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke: (battle, self) => ({
            state: effects.install(battle, ref(self), aura, {
                source: ref(self),
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: false,
                resistable: false,
            }).state,
            value: undefined,
        }),
    });
}

export function erosionHooks(erosion: Parameters["erosion"]) {
    const hooks = injuryHooks(erosion);

    return erosion?.burst ? hooks.merge(burstHooks(erosion.burst)) : hooks;
}
