import { TICKS_PER_SECOND } from "../../../dist/core/tick.js";
import { Hooks } from "../../../dist/core/hook.js";
import { entered, tick } from "../../../dist/core/unit/hook.js";
import { ref, update } from "../../../dist/core/unit/index.js";
import { setTarget } from "../../../dist/core/unit/capability/locomotion/index.js";
import { install } from "../../../dist/core/effect/index.js";
import { shelter } from "../../../dist/core/effects/protection/index.js";
import { hurt } from "../../../dist/core/effects/elemental/damage.js";
import { attribute, vitality } from "../../../test/helpers/attribute.js";
import { battle } from "../../../test/helpers/battle.js";
import { effectInitial } from "../../../test/helpers/effect.js";

const noCommands = () => [];
const emptyHooks = Hooks.empty();
const sizes = [30, 100, 300];

const moveColumns = 64;
const moveRows = 10;
const left = 1;
const right = moveColumns - 2;

function turnToward(state, unit, x) {
    const goal = [x, unit.position[1]];
    return update(state, ref(unit), setTarget({ nextPoint: goal, goal }));
}

// Shuttle within the same lane; reaching an endpoint does not turn a long run
// into an idle-unit test. The direction is entirely in BattleState.
const mover = {
    id: "bench/mover",
    hooks: emptyHooks
        .set(entered, {
            id: "bench/move-start",
            priority: 0,
            invoke: (state, unit) => ({
                state: turnToward(state, unit, unit.ref.id % 2 === 0 ? right : left),
                value: undefined,
            }),
        })
        .set(tick, {
            id: "bench/move-turn",
            priority: 0,
            invoke(state, unit) {
                const goal = unit.locomotion.target.goal[0];
                return {
                    state:
                        unit.position[0] === goal
                            ? turnToward(state, unit, goal === right ? left : right)
                            : state,
                    value: undefined,
                };
            },
        }),
    presence: {},
    locomotion: {
        speed: attribute(1.2 / TICKS_PER_SECOND),
        halfBodyWidth: 0,
        steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 },
    },
};

function createMovement(count) {
    const state = battle(
        Array.from({ length: count }, (_, index) => ({
            definition: mover,
            hooks: emptyHooks,
            initial: { locomotion: { mode: "WALK" } },
            position: [16 + (index % 40) * 0.5, 1 + (index % (moveRows - 2))],
        })),
        { rows: moveRows, columns: moveColumns, rngState: 7 },
    );
    return { state, commands: noCommands };
}

function durationInitial(duration, remaining = duration) {
    return {
        ...effectInitial,
        expiration: { type: "DURATION", duration, remaining, rate: [] },
    };
}

// Reinstallation uses the actual Effect end/install protocol (including its
// Lifetime graph and group reconciliation), and cannot add unbounded effects.
// The phase is staggered at installation; on removal for another reason there
// is no renewal.
function recurring(definition, duration) {
    const result = {
        ...definition,
        onEnd(state, self, reason) {
            state = definition.onEnd?.(state, self, reason) ?? state;
            return reason === "EXPIRED"
                ? install(state, self.ref.host, result, durationInitial(duration)).state
                : state;
        },
    };
    return result;
}

const shelterDuration = 3 * TICKS_PER_SECOND;
const pulseDuration = 4 * TICKS_PER_SECOND;
const pulseInterval = TICKS_PER_SECOND / 2;

// Shelter exercises a real group and receiving Hook; the independent pulse
// makes that Hook do work. Both durations count down, expire and re-install.
const ward = recurring(shelter(0.25), shelterDuration);
const pulse = recurring(
    {
        id: "bench/periodic-hit",
        group: null,
        initialize: () => ({}),
        onTick(state, self) {
            const host = self.ref.host.get(state);
            if (state.tick % pulseInterval !== host.ref.id % pulseInterval) {
                return state;
            }
            return hurt(state, host, "PHYSICAL", 20, "BUFF", false);
        },
    },
    pulseDuration,
);

function installStaggered(state, unit, definition, duration, offset = 0) {
    return install(
        state,
        ref(unit),
        definition,
        durationInitial(duration, 1 + ((unit.ref.id + offset) % duration)),
    ).state;
}

const effectHost = {
    id: "bench/effect-host",
    hooks: emptyHooks.set(entered, {
        id: "bench/effects-start",
        priority: 0,
        invoke(state, unit) {
            state = installStaggered(state, unit, ward, shelterDuration);
            state = installStaggered(state, unit, pulse, pulseDuration, 17);
            return { state, value: undefined };
        },
    }),
    presence: {},
    // A load-isolation fixture, not a game stat: keep the receiving pipeline
    // active without making the target invincible or introducing spawn churn.
    vitality: vitality(1_000_000_000),
};

function createEffects(count) {
    const columns = 20;
    const state = battle(
        Array.from({ length: count }, (_, index) => ({
            definition: effectHost,
            hooks: emptyHooks,
            initial: {},
            position: [index % columns, Math.floor(index / columns)],
        })),
        { rows: Math.ceil(count / columns), columns, rngState: 7 },
    );
    return { state, commands: noCommands };
}

export const pressureScenarios = [
    ...sizes.map((count) => ({
        id: `move-${count}`,
        description: `${count} continuously moving units on fixed lanes`,
        defaultTicks: 600,
        create: () => createMovement(count),
    })),
    ...sizes.map((count) => ({
        id: `effects-${count}`,
        description: `${count} durable hosts, ${2 * count} renewing duration effects, periodic HP damage`,
        defaultTicks: 300,
        create: () => createEffects(count),
    })),
];
