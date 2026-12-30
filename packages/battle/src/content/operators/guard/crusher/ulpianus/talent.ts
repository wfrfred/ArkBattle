import type { State } from "../../../../../core/battle/index.js";
import {
    targetKilled,
    type ReceivingHook,
    type TargetKilledHook,
} from "../../../../../core/battle/resource/hp/decrease.js";
import { heal } from "../../../../../core/battle/resource/hp/healing/index.js";
import { inCategories, inLayers } from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import {
    compose,
    entered,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { blocker, type Blocker } from "../../../../../core/unit/capability/blocking/index.js";
import { side, groupTag } from "../../../../../core/unit/capability/classification/index.js";
import { beforeRedeploy } from "../../../../../core/unit/capability/deployable/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { hasSkill } from "../../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { entryAura } from "../../../../common/aura.js";
import type { Parameters } from "./parameters.js";

export function healingHook(
    talent: NonNullable<Parameters["healing"]>,
    scale: number,
): ReceivingHook {
    return {
        id: "ulpianus/steadfast",
        priority: 0,
        accepts: (_battle, context) =>
            context.type === "DAMAGE" && context.request.nature !== "LOSS",
        invoke(battle, { request: { target } }, pending) {
            const self = target.get(battle)!;
            const amount = vitality.hpRatio(self) > talent.threshold ? talent.high : talent.low;
            const enhanced = hasSkill(self) && self.skill.activation?.lifecycle === "ACTIVE";

            return {
                state: heal(battle, {
                    source: target,
                    target,
                    parameters: { power: amount * (enhanced ? scale : 1), multiplier: 1 },
                }).state,
                value: pending,
            };
        },
    };
}

type Recipient = Unit & offense.Offense & vitality.Vitality;

type Host = Recipient & Blocker;

type Blood = NonNullable<Parameters["blood"]>;

interface Stacks {
    readonly count: number;
}

type Counter = effects.Effect<Stacks, Host>;

const enemy = side("ENEMY");
const ally = side("ALLY");
const abyssal = groupTag("abyssal");

function eligible(battle: State, source: Unit, target: Unit): target is Recipient {
    return (
        ref(source) !== ref(target) &&
        ally(target) &&
        abyssal(target) &&
        inCategories(["DEFAULT"])(target) &&
        inLayers(["GROUND", "AIR"])(target) &&
        allowsRestrictions(battle, source)(target) &&
        offense.hasOffense(target) &&
        vitality.hasVitality(target)
    );
}

function increase(id: string, bonus: Blood["allies"], count: number) {
    return compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ addition: bonus.attack * count })],
        }),
        vitality.setMaxHpContribution({
            id,
            group: null,
            value: [modifier({ addition: bonus.maxHp * count })],
        }),
    );
}

function clear(id: string) {
    return compose(offense.removeAttackContribution(id), vitality.removeMaxHpContribution(id));
}

function setCount(battle: State, counter: Ref<Counter>, talent: Blood, count: number) {
    const id = `@effect/${counter.get(battle)!.id}/bloodline`;
    battle = effects.setState(battle, counter, { count });
    const shared = talent.sharedKills;
    const bonus = increase(id, talent, count);

    return update(
        battle,
        counter.host,
        shared && count >= shared.threshold
            ? compose(
                  bonus,
                  blocker.setCapacityContribution({
                      id,
                      group: null,
                      value: [{ type: "ADD", value: shared.block }],
                  }),
              )
            : bonus,
    );
}

function credit(id: string, counter: Ref<Counter>, talent: Blood): TargetKilledHook {
    return {
        id,
        priority: 0,
        accepts: (_battle, { unit }) => enemy(unit),
        invoke(battle) {
            const current = counter.get(battle);
            const owner = counter.host.get(battle);
            if (
                current?.lifecycle === "ACTIVE" &&
                owner?.lifecycle === "ACTIVE" &&
                isPresent(owner) &&
                current.state.count < talent.limit
            ) {
                battle = setCount(battle, counter, talent, current.state.count + 1);
            }

            return { state: battle, value: undefined };
        },
    };
}

function sharing(talent: Blood, current: (battle: State, host: Ref<Unit>) => Counter | undefined) {
    const child = {
        id: "ulpianus/bloodline-ally",
        group: null,
        initialize: (battle: State) => ({ count: 0, next: battle.tick + secondsToTicks(0.04) }),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/bloodline`;

            const counter = current(battle, self.source!);
            const bonus = increase(id, talent.allies, self.state.count);

            return update(
                battle,
                self.ref.host,
                talent.sharedKills && counter
                    ? compose(bonus, setHook(targetKilled, credit(id, ref(counter), talent)))
                    : bonus,
            );
        },
        onTick(battle, self) {
            if (battle.tick < self.state.next) {
                return battle;
            }

            const counter = current(battle, self.source!);
            if (!counter) {
                return battle;
            }

            const count = Math.min(talent.allies.limit, counter.state.count);
            battle = effects.setState(battle, ref(self), {
                count,
                next: battle.tick + secondsToTicks(1),
            });

            return count === self.state.count
                ? battle
                : update(
                      battle,
                      self.ref.host,
                      increase(`@effect/${self.id}/bloodline`, talent.allies, count),
                  );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/bloodline`;

            return update(battle, self.ref.host, compose(removeHook(targetKilled, id), clear(id)));
        },
    } satisfies effects.Definition<{ readonly count: number; readonly next: number }, Recipient>;

    return entryAura("ulpianus/bloodline-aura", child, eligible);
}

export function createBloodline(talent: Blood) {
    const parent: effects.Definition<Stacks, Host> = {
        id: "ulpianus/bloodline",
        group: null,
        initialize: () => ({ count: 0 }),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/bloodline`;
            const counter = ref(self);
            battle = update(
                battle,
                counter.host,
                setHook(targetKilled, credit(id, counter, talent)),
            );

            return self.state.count > 0
                ? setCount(battle, counter, talent, self.state.count)
                : battle;
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/bloodline`;

            return update(
                battle,
                self.ref.host,
                compose(
                    removeHook(targetKilled, id),
                    clear(id),
                    blocker.removeCapacityContribution(id),
                ),
            );
        },
    };

    const definition = effects.composeEffect(parent, [sharing(talent, current)]);

    function current(battle: State, host: Ref<Unit>): Counter | undefined {
        const effect = effects
            .forHost(battle, host)
            .find((self) => self.definition === definition && self.lifecycle === "ACTIVE");

        return effect && effects.get(battle, ref(effect), definition);
    }

    return Hooks.empty()
        .set(entered, {
            id: definition.id,
            priority: 2,
            invoke(battle, self) {
                if (
                    blocker.hasBlocker(self) &&
                    vitality.hasVitality(self) &&
                    offense.hasOffense(self)
                ) {
                    const host = ref(self);
                    battle = effects.install(battle, host, definition, {
                        source: host,
                        scopes: [],
                        enabled: true,
                        resistable: false,
                        durable: false,
                        expiration: { type: "INFINITE" },
                    }).state;
                }

                return { state: battle, value: undefined };
            },
        })
        .set(beforeRedeploy, {
            id: definition.id,
            priority: 0,
            accepts: (_battle, { kind }) => kind === "SELF",
            invoke(battle, { self }, hooks) {
                const count = current(battle, ref(self))?.state.count ?? 0;
                if (count === 0) {
                    return { state: battle, value: hooks };
                }

                return {
                    state: battle,
                    value: hooks.set(entered, {
                        id: "ulpianus/restore-bloodline",
                        priority: 1,
                        invoke(battle, unit) {
                            const counter = current(battle, ref(unit));

                            return {
                                state: counter
                                    ? setCount(battle, ref(counter), talent, count)
                                    : battle,
                                value: undefined,
                            };
                        },
                    }),
                };
            },
        });
}
