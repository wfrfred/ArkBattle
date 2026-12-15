import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { periodic, advance, type PeriodicTimer } from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import * as elemental from "../../../../../core/unit/capability/elemental/index.js";
import {
    resolveAttack,
    setAttackContribution,
    removeAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { resolveRange, setTiles } from "../../../../../core/unit/capability/range/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import {
    compose,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import { entryAura } from "../../../../common/aura.js";
import { enemies, strike } from "../attack.js";
import { preferred, recovering } from "./attack.js";
import type { Parameters, S3 } from "./parameters.js";
import { expire, imprison, retain } from "./summons/cage.js";
import { attachment, neural, spread } from "./talent.js";
import type { Tragodia } from "./unit.js";

type Enemy = Unit & elemental.Elemental;

function field(owner: Ref<Tragodia>, skill: S3) {
    const child = {
        id: "tragodia/theatre-watch",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/theatre`;

            return update(
                battle,
                self.ref.host,
                compose(
                    elemental.setContribution("burstRecoverySpeed", {
                        id,
                        group: { id: "tragodia/theatre", priority: skill.recovery },
                        value: (state, target) => {
                            const source = owner.get(state);

                            return source?.lifecycle === "ACTIVE" &&
                                elemental.getRecovery(target)?.type === "NEURAL" &&
                                targeting.damage(source)(state)(target) &&
                                targeting.inRange(source.position, resolveRange(source))(target)
                                ? [modifier({ multiplier: skill.recovery })]
                                : [];
                        },
                    }),
                    setHook(elemental.burstStarting, {
                        id,
                        priority: 0,
                        invoke(state, { event, host }) {
                            const target = host.get(state);
                            const source = owner.get(state);
                            if (
                                event.type === "NEURAL" &&
                                source?.lifecycle === "ACTIVE" &&
                                target &&
                                targeting.damage(source)(state)(target) &&
                                targeting.inRange(source.position, resolveRange(source))(target)
                            ) {
                                state = imprison(state, owner, target, skill, true);
                            }

                            return { state, value: undefined };
                        },
                    }),
                ),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    elemental.removeContribution(
                        "burstRecoverySpeed",
                        `@effect/${self.id}/theatre`,
                    ),
                    removeHook(elemental.burstStarting, `@effect/${self.id}/theatre`),
                ),
            ),
    } satisfies effects.Definition<object, Enemy>;

    return entryAura(
        "tragodia/theatre",
        child,
        (_state, _source, target): target is Enemy =>
            elemental.hasElemental(target) &&
            side("ENEMY")(target) &&
            targeting.inCategories(["DEFAULT"])(target),
    );
}

function mark(
    owner: Ref<Tragodia>,
    skill: S3,
): effects.Definition<{ readonly start: number; readonly timer: PeriodicTimer }, Enemy> {
    return {
        id: "tragodia/echo",
        group: { id: "tragodia/echo", type: "DEFAULT", priority: skill.ratio },
        initialize: (state) => ({
            start: state.tick,
            timer: periodic(skill.intervalTicks, secondsToTicks(0.1)),
        }),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(elemental.recoveryStarted, {
                    id: `@effect/${self.id}/echo`,
                    priority: 0,
                    invoke: (state) => ({
                        state: effects.remove(state, ref(self), "BURST"),
                        value: undefined,
                    }),
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(elemental.recoveryStarted, `@effect/${self.id}/echo`),
            ),
        onTick(battle, self) {
            if (battle.tick === self.state.start) {
                return battle;
            }

            const { timer, triggered } = advance(
                self.state.timer,
                effects.resolveRate(battle, self),
            );
            battle = effects.setState(battle, ref(self), { ...self.state, timer });
            const source = owner.get(battle);

            return triggered && source?.lifecycle === "ACTIVE"
                ? neural(
                      battle,
                      owner,
                      self.ref.host,
                      resolveAttack(battle, source) * skill.ratio,
                      "BUFF",
                  )
                : battle;
        },
    };
}

export function createS3(skill: S3, pulse: Parameters["pulse"], normalId: string) {
    const attach = attachment(pulse);
    const action = create<Tragodia>({
        id: "tragodia/theatre-attack",
        normalAttack: true,
        period: { type: "ATTACK_SPEED" },
        applyWay: "MELEE",
        hitType: "ARTS",
        timing: {
            type: "FIXED",
            durationTicks: secondsToTicks(0.2),
            triggers: [{ type: "RELEASE", offsetTicks: secondsToTicks(0.2) }],
        },
        select: (battle, host) => ({ state: battle, value: preferred(battle, host.get(battle)!) }),
        onStart: faceTarget,
        output(battle, host, { state: { round } }) {
            const target = round.targets[0];

            return strike(attach(battle, host, target), host, target, roundHit(round), 1);
        },
    });
    const definition: skills.Definition<object, object, Tragodia> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const active = ref(self);
                battle = resetAttack(battle, host, action);

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = retain(battle, host);
                const echo = mark(host, skill);
                const initial: effects.Initial = {
                    source: host,
                    scopes: [active],
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                };
                battle = update(
                    battle,
                    host,
                    compose(
                        setTiles(skill.range),
                        setAttackContribution({
                            id: skill.id,
                            group: null,
                            value: [modifier({ multiplier: skill.attack })],
                        }),
                        setHook(ep.sourceApplied, {
                            id: "tragodia/mark",
                            priority: 0,
                            invoke(state, { application, request: { target } }) {
                                const enemy = target.get(state);
                                if (
                                    active.get(state)?.lifecycle === "ACTIVE" &&
                                    application.type === "NEURAL" &&
                                    application.epLoss > 0 &&
                                    enemy?.lifecycle === "ACTIVE" &&
                                    !recovering(enemy) &&
                                    !effects
                                        .forHost(state, target)
                                        .some((item) => item.definition === echo)
                                ) {
                                    state = effects.install(state, target, echo, initial).state;
                                }

                                return { state, value: undefined };
                            },
                        }),
                    ),
                );
                battle = effects.install(battle, host, field(host, skill), initial).state;

                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const existing = enemies(battle, host.get(battle)!)
                    .filter(recovering)
                    .map(ref)
                    .toArray();

                for (const target of existing) {
                    if (active.get(battle)?.lifecycle !== "ACTIVE") {
                        break;
                    }

                    battle = spread(battle, host, target, pulse);
                    const enemy = target.get(battle);
                    if (
                        active.get(battle)?.lifecycle === "ACTIVE" &&
                        enemy?.lifecycle === "ACTIVE" &&
                        elemental.hasElemental(enemy) &&
                        elemental.getRecovery(enemy)?.type === "NEURAL"
                    ) {
                        battle = imprison(battle, host, enemy, skill, false);
                    }
                }

                return battle;
            },
            onEnd(battle, host) {
                battle = update(
                    battle,
                    host,
                    compose(
                        setTiles(host.get(battle)!.definition.range.tiles),
                        removeAttackContribution(skill.id),
                        removeHook(ep.sourceApplied, "tragodia/mark"),
                    ),
                );
                battle = expire(battle, host, skill.lingerTicks);

                return resetAttack(battle, host, normalId);
            },
        },
    };

    return { action, opening: null, skill: definition };
}
