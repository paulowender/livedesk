export const LEAF_LIMIT = 64;

export class LeafFall {
    constructor(random = Math.random) {
        this.random = random;
        this.leaves = [];
    }

    scatter({x, y, ground}, count) {
        for (let i = 0; i < count && this.leaves.length < LEAF_LIMIT; i++) {
            const spread = this.random() - 0.5;
            this.leaves.push({
                x: x + spread * 0.065,
                y,
                ground: ground + spread * 0.055,
                falling: true,
                speed: 0.11 + this.random() * 0.08,
                phase: this.random() * Math.PI * 2,
                tone: Math.floor(this.random() * 3),
                angle: spread * 90,
            });
        }
    }

    advance(dt, wind) {
        for (let i = this.leaves.length - 1; i >= 0; i--) {
            const leaf = this.leaves[i];
            leaf.phase += dt * 6;
            if (leaf.falling) {
                leaf.x += dt * (wind * 0.069 + Math.sin(leaf.phase) * 0.022);
                leaf.y = Math.min(leaf.ground, leaf.y + dt * leaf.speed);
                leaf.falling = leaf.y < leaf.ground;
                leaf.angle += dt * 145;
            } else if (wind >= 1.05) {
                leaf.x += dt * wind * 0.15;
                leaf.y = leaf.ground - (wind - 1) * (0.07 + 0.04 * Math.sin(leaf.phase));
                leaf.angle += dt * 250;
            } else {
                leaf.y = leaf.ground;
            }
            if (leaf.x > 1.025)
                this.leaves.splice(i, 1);
        }
    }
}
