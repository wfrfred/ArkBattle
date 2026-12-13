import type { State } from "../../../../../core/battle/index.js";
import { createRequest, deal } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { applyColdForEnemy } from "../../../../../core/effects/abnormal/index.js";
import { isInvincible } from "../../../../../core/effects/protection/index.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import {
    hasProfession,
    side,
    hasRank,
} from "../../../../../core/unit/capability/classification/index.js";
import * as movement from "../../../../../core/unit/capability/locomotion/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    disappeared,
    hasPresence,
    isPresent,
} from "../../../../../core/unit/capability/presence/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    optional,
    setHook,
    removeHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import type { Target } from "../attack.js";
import type { Parameters } from "./parameters.js";
import type { FieldRef } from "./snow.js";

interface Slow {
    readonly layers: number;
}

interface Contact {
    readonly key: string;
    readonly effect: Ref<effects.Effect<Slow, Unit & Vitality>>;
    readonly check: number;
    readonly pulse: number | null;
}

export type Contacts = ReadonlyMap<Target, Contact>;

function walk(unit: Unit) {
    return movement.hasLocomotion(unit) && unit.locomotion.mode === "WALK";
}
function accepts(battle: State, field: FieldRef, unit: Unit) {
    return (
        (hasRank(unit) ? walk(unit) : hasProfession(unit)) &&
        !isInvincible(battle, ref(unit)) &&
        targeting.damage(field.host.get(battle)!, (r) => r === camouflageRestriction)(battle)(unit)
    );
}
function speed(id: number, scale: number) {
    const key = `@effect/${id}/snow`;

    return optional(
        movement.hasLocomotion,
        scale === 0
            ? movement.removeSpeedContribution(key)
            : movement.setSpeedContribution({
                  id: key,
                  group: null,
                  value: [modifier({ finalScaler: 1 + scale })],
              }),
    );
}
function contact(layers: number, slow: number): effects.Definition<Slow, Unit & Vitality> {
    return {
        id: "pramanix-the-prerita/snow-contact",
        group: null,
        initialize: () => ({ layers }),
        onInstall(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                optional(
                    hasPresence,
                    setHook(disappeared, {
                        id: `@effect/${self.id}/disappear`,
                        priority: 0,
                        invoke: (battle) => ({
                            state: effects.remove(battle, reference, "DISAPPEARED"),
                            value: undefined,
                        }),
                    }),
                ),
            );
        },
        onEnable(battle, self) {
            return update(battle, self.ref.host, speed(self.id, self.state.layers * slow));
        },
        onDisable(battle, self) {
            return update(battle, self.ref.host, speed(self.id, 0));
        },
        onEnd(battle, self) {
            return update(
                battle,
                self.ref.host,
                optional(hasPresence, removeHook(disappeared, `@effect/${self.id}/disappear`)),
            );
        },
    };
}

function damage(
    battle: State,
    field: FieldRef,
    target: Target,
    scale: number,
    attackType: "NORMAL" | "BUFF",
) {
    const source = field.host.get(battle);
    if (source?.lifecycle !== "ACTIVE" || field.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    return deal(
        battle,
        createRequest({
            source: field.host,
            target,
            attackType,
            applyWay: "NONE",
            attackHit: null,
            parameters: {
                type: "ARTS",
                attack: { power: resolveAttack(battle, source), multiplier: scale },
            },
        }),
    ).state;
}

function leave(battle: State, field: FieldRef, target: Target, previous: Contact) {
    const unit = target.get(battle);
    const effect = previous.effect.get(battle);
    const consume =
        effect?.lifecycle === "ACTIVE" &&
        effect.state.layers > 0 &&
        unit &&
        living(unit) &&
        isPresent(unit) &&
        walk(unit) &&
        accepts(battle, field, unit);
    battle = effects.remove(battle, previous.effect, "LEFT_TILE");

    const current = field.get(battle);
    if (!consume || current?.lifecycle !== "ACTIVE" || !current.state.cells.has(previous.key)) {
        return battle;
    }

    const { mode, cells } = current.state;
    const rest = new Map(cells);
    rest.delete(previous.key);
    battle = effects.setState(battle, field, { ...current.state, cells: rest });

    return mode?.type === "S2"
        ? applyColdForEnemy(battle, target, field.host, mode.coldTicks)
        : battle;
}

const enemySide = side("ENEMY");
const checkInterval = TICKS_PER_SECOND / 2;

export function contacts(battle: State, field: FieldRef, talent: Parameters["snow"]) {
    const previous = field.get(battle)!.state.contacts;
    if (!previous.size && !field.get(battle)!.state.cells.size) {
        return battle;
    }

    const next = new Map(previous);

    for (const [target, touch] of previous) {
        const unit = target.get(battle);
        if (field.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const effect = touch.effect.get(battle);
        if (!effect || effect.lifecycle === "ENDING") {
            next.delete(target);
        } else if (
            !unit ||
            !living(unit) ||
            !isPresent(unit) ||
            World.toTile(unit.position).toString() !== touch.key
        ) {
            next.delete(target);
            battle = leave(battle, field, target, touch);
        }
    }

    // 同格的离开者可能排在留守者之后，等离格耗雪全部结算再清接触。
    const remaining = field.get(battle);
    if (remaining?.lifecycle !== "ACTIVE") {
        return battle;
    }
    for (const [target, touch] of next) {
        if (!remaining.state.cells.has(touch.key)) {
            next.delete(target);
            battle = effects.remove(battle, touch.effect, "LEFT_TILE");
        }
    }

    for (const target of all(battle).filter(living).filter(enemySide).map(ref).toArray()) {
        const current = field.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            return battle;
        }

        const unit = target.get(battle);
        if (!unit || !living(unit) || !isPresent(unit)) {
            continue;
        }

        const key = World.toTile(unit.position).toString();
        const cell = current.state.cells.get(key);
        if (!cell) {
            continue;
        }

        const old = next.get(target);
        if (old && battle.tick < old.check) {
            continue;
        }
        if (!hasRank(unit) && !hasProfession(unit)) {
            continue;
        }

        const eligible = accepts(battle, field, unit);
        const layers = eligible && hasRank(unit) ? cell.layers : 0;
        if (!old) {
            const definition = contact(layers, talent.slow);
            const installed = effects.install(battle, target, definition, {
                source: field.host,
                scopes: [field],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" },
            });
            battle = installed.state;

            const effect = installed.value && effects.get(battle, installed.value, definition);
            if (!effect) {
                continue;
            }

            next.set(target, {
                key,
                effect: ref(effect),
                check: battle.tick + checkInterval,
                pulse: eligible ? battle.tick + TICKS_PER_SECOND : null,
            });

            if (eligible && effect.lifecycle === "ACTIVE") {
                battle = damage(battle, field, target, talent.scale, "NORMAL");
            }
        } else {
            const effect = old.effect.get(battle);
            if (!effect || effect.lifecycle === "ENDING") {
                continue;
            }
            if (layers !== effect.state.layers) {
                battle = effects.setState(battle, old.effect, { layers });

                if (effect.lifecycle === "ACTIVE") {
                    battle = update(battle, target, speed(effect.id, talent.slow * layers));
                }
            }

            // 资格恢复只重新挂减速和周期伤害，未离格就不重播入雪伤害。
            const due = eligible && old.pulse !== null && battle.tick >= old.pulse;
            let pulse = old.pulse;
            if (!eligible) {
                pulse = null;
            } else if (due || pulse === null) {
                pulse = battle.tick + TICKS_PER_SECOND;
            }

            next.set(target, {
                ...old,
                check: battle.tick + checkInterval,
                pulse,
            });
            const mode = current.state.mode;
            if (due && mode?.type === "S2" && effect.lifecycle === "ACTIVE") {
                battle = damage(battle, field, target, mode.pulse, "BUFF");
            }
        }
    }

    const current = field.get(battle);

    return current?.lifecycle === "ACTIVE" && (next.size || previous.size)
        ? effects.setState(battle, field, { ...current.state, contacts: next })
        : battle;
}
