import * as THREE from "three";
import type { BoardOverlay, TileCoord } from "../scene/index.js";
import { GroundLines } from "./ground-lines.js";
import { roundToEven } from "./space.js";

type HeightAt = (tile: TileCoord) => number;

export class RouteMesh {
    readonly mesh = new THREE.Mesh(
        new THREE.BufferGeometry(),
        new THREE.MeshBasicMaterial({ color: 0xff997b, toneMapped: false }),
    );
    private signature = "";
    private readonly heights = new Map<string, { tile: TileCoord; height: number }>();

    sync(routes: BoardOverlay["routes"], heightAt: HeightAt): void {
        this.mesh.visible = !!routes?.length;
        if (!routes?.length) {
            return;
        }

        const signature = routes.map((route) => route.join(";")).join("|");
        if (signature === this.signature && !this.heightChanged(heightAt)) {
            return;
        }

        this.signature = signature;
        this.heights.clear();
        const lines = new GroundLines();
        for (const route of routes) {
            for (let i = 1; i < route.length; i++) {
                this.segment(lines, route[i - 1]!, route[i]!, heightAt);
            }
        }
        this.mesh.geometry.dispose();
        this.mesh.geometry = lines.geometry();
    }

    dispose(): void {
        this.mesh.geometry.dispose();
        this.mesh.material.dispose();
    }

    private heightChanged(heightAt: HeightAt): boolean {
        for (const { tile, height } of this.heights.values()) {
            if (heightAt(tile) !== height) {
                return true;
            }
        }

        return false;
    }

    private segment(lines: GroundLines, from: TileCoord, to: TileCoord, heightAt: HeightAt): void {
        const dx = to[0] - from[0];
        const dz = from[1] - to[1];
        const length = Math.hypot(dx, dz);
        if (length === 0) {
            return;
        }

        const ux = dx / length;
        const uz = dz / length;
        const count = Math.round(length * 8);
        for (let i = 0; i < count; i++) {
            const distance = ((i + 0.5) * length) / count;
            const x = from[0] + distance * ux;
            const z = -from[1] + distance * uz;
            const tile: TileCoord = [roundToEven(x), roundToEven(-z)];
            const key = tile.join(",");
            let sample = this.heights.get(key);
            if (!sample) {
                sample = { tile, height: heightAt(tile) };
                this.heights.set(key, sample);
            }
            const y = sample.height + 0.04;
            if (i % 8 === 5) {
                for (const side of [-0.078, 0.078]) {
                    lines.stroke(
                        x - ux * 0.05 - uz * side,
                        z - uz * 0.05 + ux * side,
                        x + ux * 0.04,
                        z + uz * 0.04,
                        0.038,
                        y,
                    );
                }
            } else {
                lines.stroke(
                    x - ux * 0.036,
                    z - uz * 0.036,
                    x + ux * 0.036,
                    z + uz * 0.036,
                    0.026,
                    y,
                );
            }
        }
    }
}
