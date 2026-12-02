import Cairo from 'cairo';
import St from 'gi://St';

export const TREE_SITES = [[55, 453, 1.38], [192, 415, 0.72], [870, 438, 1.04], [983, 465, 1.49]];

function color(cr, value) {
    cr.setSourceRGB(...value.match(/../g).map(channel => parseInt(channel, 16) / 255));
}

function shape(cr, fill, draw) {
    color(cr, fill);
    cr.newPath();
    draw();
    cr.fill();
}

function ellipse(cr, x, y, rx, ry, fill) {
    shape(cr, fill, () => {
        cr.save();
        cr.translate(x, y);
        cr.scale(rx, ry);
        cr.arc(0, 0, 1, 0, Math.PI * 2);
        cr.restore();
    });
}

function line(cr, fill, width, points) {
    color(cr, fill);
    cr.setLineWidth(width);
    cr.setLineCap(Cairo.LineCap.ROUND);
    cr.newPath();
    cr.moveTo(...points[0]);
    for (const point of points.slice(1))
        cr.lineTo(...point);
    cr.stroke();
}

export function drawing(width, height, draw) {
    const actor = new St.DrawingArea({width, height});
    actor.connect('repaint', () => {
        const cr = actor.get_context();
        try {
            const [w, h] = actor.get_surface_size();
            draw(cr, w, h);
        } finally {
            cr.$dispose();
        }
    });
    return actor;
}

export function landscape(cr, w, h, season) {
    const sky = new Cairo.LinearGradient(0, 0, 0, h);
    sky.addColorStopRGB(0, ...season.sky);
    sky.addColorStopRGB(0.66, ...season.horizon);
    cr.setSource(sky);
    cr.paint();
    cr.scale(w / 1000, h / 600);
    const round = h / w * 1000 / 600;
    ellipse(cr, 716, 168, 49 * round, 49, 'ffd49a');

    shape(cr, '859387', () => {
        cr.moveTo(0, 328);
        cr.curveTo(135, 264, 215, 224, 386, 314);
        cr.curveTo(551, 426, 682, 234, 1000, 287);
        cr.lineTo(1000, 600);
        cr.lineTo(0, 600);
    });
    shape(cr, '556f69', () => {
        cr.moveTo(0, 340);
        cr.curveTo(192, 405, 162, 306, 358, 335);
        cr.curveTo(560, 378, 676, 259, 1000, 340);
        cr.lineTo(1000, 600);
        cr.lineTo(0, 600);
    });
    shape(cr, season.meadow, () => {
        cr.moveTo(0, 385);
        cr.curveTo(380, 329, 638, 411, 1000, 353);
        cr.lineTo(1000, 600);
        cr.lineTo(0, 600);
    });
    shape(cr, 'b39a72', () => {
        cr.moveTo(0, 440);
        cr.curveTo(310, 405, 629, 480, 1000, 422);
        cr.lineTo(1000, 480);
        cr.curveTo(632, 534, 300, 460, 0, 496);
    });
    shape(cr, season.foreground, () => {
        cr.moveTo(0, 541);
        cr.curveTo(309, 505, 658, 609, 1000, 510);
        cr.lineTo(1000, 600);
        cr.lineTo(0, 600);
    });

    for (const [x, base, size] of TREE_SITES) {
        cr.save();
        cr.translate(x, base);
        cr.scale(size * round, size);
        ellipse(cr, 16, 2, 50, 8, '405444');
        cr.restore();
    }

    cr.save();
    cr.translate(552, 431);
    cr.scale(round, 1);
    ellipse(cr, 4, 2, 49, 5, '394e40');
    line(cr, '303f36', 4, [[-30, 1], [-30, -28]]);
    line(cr, '303f36', 4, [[30, 1], [30, -28]]);
    line(cr, 'b88d62', 7, [[-35, -29], [35, -29]]);
    line(cr, 'd0a477', 5, [[-35, -19], [35, -19]]);
    line(cr, '8c634c', 7, [[-37, -8], [37, -8]]);
    cr.restore();

    for (let i = 0; i < 68; i++) {
        const x = (i * 137.31) % 1000;
        const y = 542 + (i * 19) % 60;
        line(cr, i % 4 ? '52705a' : 'c0a56b', 1.2, [[x, y], [x - 2 * round, y - 4]]);
    }
}

export function cloud(cr, w, h) {
    cr.scale(w / 260, h / 47);
    const tone = new Cairo.LinearGradient(0, 0, 0, 47);
    tone.addColorStopRGBA(0, 1, 0.90, 0.76, 0.45);
    tone.addColorStopRGBA(1, 0.83, 0.75, 0.68, 0.15);
    cr.setSource(tone);
    cr.moveTo(3, 29);
    cr.curveTo(24, 26, 31, 17, 59, 19);
    cr.curveTo(82, 2, 108, 0, 136, 12);
    cr.curveTo(156, 8, 178, 12, 191, 22);
    cr.curveTo(213, 19, 233, 27, 258, 30);
    cr.curveTo(212, 37, 59, 38, 3, 29);
    cr.fill();
    ellipse(cr, 146, 42, 55, 2, 'b6a79a');
}

export function tree(cr, w, h, season) {
    cr.scale(w / 136, h / 164);
    cr.translate(68, 158);
    line(cr, '3e4035', 10, [[0, 0], [-5, -59], [-3, -117]]);
    line(cr, '3e4035', 5, [[-4, -49], [24, -86]]);
    const [shade, mid, light] = season.crowns;
    ellipse(cr, -9, -111, 45, 43, shade);
    ellipse(cr, 27, -99, 32, 33, mid);
    ellipse(cr, -23, -126, 29, 28, light);
}

export function leaf(cr, w, h, tone) {
    cr.scale(w / 12, h / 8);
    shape(cr, tone, () => {
        cr.moveTo(1, 5);
        cr.curveTo(4, 0, 9, 0, 12, 2);
        cr.curveTo(9, 7, 5, 8, 1, 5);
    });
    line(cr, '766341', 0.65, [[0, 6], [8, 3]]);
}

export function dog(cr, w, h, state) {
    cr.scale(w / 78, h / 46);
    if (state.direction < 0) {
        cr.translate(78, 0);
        cr.scale(-1, 1);
    }
    ellipse(cr, 37, 41, 27, 4, '756b54');
    const stride = Math.sin(state.t * 16) * (state.walking ? 7 : 0);
    const head = state.walking ? 19 : 31;
    line(cr, '673e2e', 3, [[26, 27], [22 + stride, 39]]);
    line(cr, '673e2e', 3, [[49, 27], [51 - stride, 39]]);
    line(cr, 'ae6b40', 4, [[22, 24], [12, 21], [7, 13 + Math.sin(state.t * 9) * 3]]);
    ellipse(cr, 36, 25, 19, 9, 'b97545');
    line(cr, 'a6623c', 4, [[30, 26], [29 - stride, 40]]);
    line(cr, 'a6623c', 4, [[53, 25], [53 + stride, 40]]);
    line(cr, 'a6623c', 8, [[48, 23], [57, head]]);
    ellipse(cr, 60, head, 9, 7, 'd09257');
    ellipse(cr, 56, head + 3, 4, 7, '744633');
    ellipse(cr, 67, head + 2, 5, 3, 'e6aa72');
    ellipse(cr, 70, head + 1, 2, 2, '332b29');
}

export function person(cr, w, h, state) {
    cr.scale(w / 50, h / 79);
    if (state.direction < 0) {
        cr.translate(50, 0);
        cr.scale(-1, 1);
    }
    cr.translate(0, state.sitting ? 17 : 0);
    const swing = state.sitting ? 0 : Math.sin(state.t * 8) * 8;
    if (state.sitting) {
        line(cr, '344847', 6, [[22, 48], [37, 48], [36, 60]]);
        line(cr, '415957', 6, [[22, 49], [33, 51], [32, 59]]);
    } else {
        ellipse(cr, 25, 74, 15, 3, '756b54');
        line(cr, '344847', 6, [[24, 48], [24 + swing, 71]]);
        line(cr, '415957', 6, [[25, 48], [25 - swing, 72]]);
    }
    line(cr, 'ac6657', 14, [[24, 30], [22, 47]]);
    line(cr, 'c17c66', 5, [[26, 31], [27, 40], [state.sitting ? 34 : 25 + swing / 2, 47]]);
    ellipse(cr, 25, 18, 7, 8, 'd2a17d');
    ellipse(cr, 23, 15, 7, 5, '463e35');
}

export function bird(cr, w, h, t) {
    const wing = Math.sin(t * 11) * h / 3;
    line(cr, '354a48', Math.max(1.2, w / 17), [[0.1 * w, h / 2 - wing], [0.3 * w, h / 2 - wing / 3],
        [w / 2, h / 2 + 1], [0.7 * w, h / 2 - wing / 3], [0.9 * w, h / 2 - wing]]);
}
