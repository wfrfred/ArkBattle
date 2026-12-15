import { createHash } from "node:crypto";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseArgs } from "node:util";
import { installInstrumentation } from "./instrument.mjs";
import { TraceRecorder } from "./writer.mjs";

const usage = `Usage: node packages/battle/bench/collections/trace/record.mjs --out <trace.jsonl> [options]

  --scenario <id>   One Core benchmark scenario (default: extreme-18)
  --ticks <n>       Override scenario's tick count
  --out <file>      JSONL trace; a distribution summary is written to <file>.summary.json
  --help            Show this help
`;

function untimed(recorder, callback) {
    const paused = recorder.paused;
    recorder.paused = true;
    try {
        return callback();
    } finally {
        recorder.paused = paused;
    }
}

async function main() {
    const { values } = parseArgs({
        options: {
            scenario: { type: "string" },
            ticks: { type: "string" },
            out: { type: "string" },
            help: { type: "boolean" },
        },
    });
    if (values.help) {
        console.log(usage);
        return;
    }
    if (values.out === undefined) throw new Error("--out is required");
    const out = resolve(values.out);
    mkdirSync(dirname(out), { recursive: true });
    const recorder = new TraceRecorder(out);
    let instrumentation;
    let result;
    try {
        // All Core/scenario imports must follow installation; otherwise static
        // empty Stores and module initialization escape the trace.
        instrumentation = await installInstrumentation(recorder);
        const { step } = await import("../../../dist/core/battle/index.js");
        const { observation, observeCommand } = await import("../../core/measure.mjs");
        const { battleScenarios } = await import("../../core/scenarios/battle.mjs");
        const { pressureScenarios } = await import("../../core/scenarios/pressure.mjs");
        instrumentation.assertCoverage();
        const scenarioId = values.scenario ?? "extreme-18";
        const scenario = [...battleScenarios, ...pressureScenarios].find(
            ({ id }) => id === scenarioId,
        );
        if (!scenario) throw new Error(`Unknown scenario "${scenarioId}"`);
        const ticks = values.ticks === undefined ? scenario.defaultTicks : Number(values.ticks);
        if (
            !Number.isSafeInteger(ticks) ||
            ticks < 1 ||
            (values.ticks !== undefined && !/^\d+$/.test(values.ticks))
        ) {
            throw new Error("--ticks expects a positive safe integer");
        }

        let { state, commands } = scenario.create();
        const observed = createHash("sha256");
        observed.update(untimed(recorder, () => observation(state)));
        const initialTick = state.tick;
        recorder.start(initialTick);
        for (let index = 0; index < ticks; index++) {
            // Match bench/core/measure.mjs: external input production and observable
            // digest scans belong outside the measured step workload.
            const nextCommands = untimed(recorder, () => commands(state));
            observed.update("\n");
            observed.update(
                untimed(recorder, () =>
                    JSON.stringify(nextCommands.map((command) => observeCommand(state, command))),
                ),
            );
            state = step(state, nextCommands);
            recorder.tick(state.tick);
            observed.update("\n");
            observed.update(untimed(recorder, () => observation(state)));
        }
        result = {
            schema: 1,
            scenario: scenario.id,
            ticks,
            initialTick,
            finalTick: state.tick,
            observableDigest: observed.digest("hex"),
            finalDigest: createHash("sha256")
                .update(untimed(recorder, () => observation(state)))
                .digest("hex"),
            node: process.version,
            ...recorder.summary(),
        };
    } finally {
        recorder.close();
        instrumentation?.restore();
    }
    result.bytes = statSync(out).size;
    writeFileSync(out + ".summary.json", JSON.stringify(result, null, 2) + "\n");
    console.log(
        `${result.scenario}: ${result.ticks} ticks; ${result.rows} rows, ${result.versions} versions, ${(result.bytes / 1048576).toFixed(2)} MiB`,
    );
    for (const [kind, stats] of Object.entries(result.phases.battle)) {
        const { operations: op, iteration: it } = stats;
        console.log(
            `  ${kind}: get ${op.get}, has ${op.has}, size ${op.size}, set ${op.set}, delete ${op.delete}, clone ${op.clone}, iterate ${op.open} | consumed ${it.consumed}/${it.offered}, mean ${it.meanConsumed.toFixed(2)}, breaks ${it.earlyBreaks} | previous-version reads ${stats.priorVersionReads}`,
        );
    }
    console.log(`Observable trace: ${result.observableDigest}`);
    console.log(`Distribution summary: ${out}.summary.json`);
}

main().catch((error) => {
    console.error(error instanceof Error ? error.stack : String(error));
    process.exitCode = 1;
});
