import Cairo from 'cairo';
import {cloudShadowPosition, solarShadowScale} from './daylight.js';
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

export function landscape(cr, w, h, season, light = 1) {
    const sky = new Cairo.LinearGradient(0, 0, 0, h);
    const night = [0.035, 0.075, 0.15];
    const skyTone = season.sky.map((channel, index) => night[index] + (channel - night[index]) * light);
    const horizonTone = [0.13, 0.17, 0.27].map((channel, index) =>
        channel + (season.horizon[index] - channel) * light);
    sky.addColorStopRGB(0, ...skyTone);
    sky.addColorStopRGB(0.66, ...horizonTone);
    cr.setSource(sky);
    cr.paint();
    cr.scale(w / 1000, h / 600);
    const round = h / w * 1000 / 600;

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
    cr.setSourceRGBA(0.025, 0.04, 0.09, Math.max(0, 0.44 - light) * 0.48);
    cr.paint();
}

export function stars(cr, w, h, light, t) {
    if (light.daylight > 0.04)
        return;
    cr.scale(w / 1000, h / 600);
    for (let i = 0; i < 42; i++) {
        const x = (i * 173 + 37) % 1000;
        const y = 24 + (i * 79) % 205;
        const alpha = 0.35 + (Math.sin(t * 1.7 + i * 2.3) + 1) * 0.3;
        cr.setSourceRGBA(0.91, 0.94, 1, alpha);
        cr.arc(x, y, i % 7 === 0 ? 1.5 : 0.8, 0, Math.PI * 2);
        cr.fill();
    }
}

export function sun(cr, w, h, light) {
    cr.scale(w / 1000, h / 600);
    const x = light.x * 1000;
    const y = light.y * 600;
    const round = h / w * 1000 / 600;
    cr.save();
    cr.translate(x, y);
    cr.scale(round, 1);
    if (light.daylight < 0.04) {
        ellipse(cr, 3, 4, 36, 36, '11192e');
        ellipse(cr, 0, 0, 35, 35, 'edf0cd');
        ellipse(cr, 12, -5, 31, 31, '182641');
        cr.restore();
        return;
    }
    const radius = 35 + light.daylight * 14;
    if (light.daylight > 0.45) {
        const alpha = (light.daylight - 0.45) * 0.25;
        const halo = new Cairo.RadialGradient(0, 0, radius * 0.55, 0, 0, radius * 2.0);
        halo.addColorStopRGBA(0, 1, 0.78, 0.4, alpha);
        halo.addColorStopRGBA(1, 1, 0.78, 0.4, 0);
        cr.setSource(halo);
        cr.paint();
    }
    ellipse(cr, 0, 0, radius, radius, light.daylight > 0.6 ? 'ffdc78' : 'f2a85e');
    cr.restore();
}

export function treeShadow(cr, w, h, light) {
    if (light.daylight < 0.04)
        return;
    cr.scale(w / 1000, h / 600);
    for (const [x, y, size] of TREE_SITES) {
        const distance = Math.abs(x - light.x * 1000) / 1000;
        const length = (solarShadowScale(light.elevation) + distance * 0.65) * size;
        const direction = x < light.x * 1000 ? -1 : 1;
        const shade = 0.1 + light.daylight * 0.08;
        const shadow = new Cairo.LinearGradient(x, y, x + direction * 90 * length * size, y + 10 * size);
        shadow.addColorStopRGBA(0, 0.09, 0.14, 0.16, shade);
        shadow.addColorStopRGBA(1, 0.09, 0.14, 0.16, 0);
        cr.setSource(shadow);
        cr.save();
        cr.translate(x + direction * 42 * length * size, y + 5 * size);
        cr.scale(50 * length * size, 8 * size);
        cr.arc(0, 0, 1, 0, Math.PI * 2);
        cr.fill();
        cr.restore();
    }
}

export function cloudShadow(cr, w, h, clouds, light) {
    if (light.daylight < 0.04)
        return;
    cr.scale(w / 1000, h / 600);
    for (const cloud of clouds) {
        const {x, y} = cloudShadowPosition(cloud.x, cloud.actor.width, cloud.y, w, h);
        const length = 70 + light.daylight * 120;
        const direction = light.x < 0.5 ? 1 : -1;
        const shadow = new Cairo.LinearGradient(x, y, x + direction * length, y + 10);
        shadow.addColorStopRGBA(0, 0.12, 0.17, 0.2, 0.14);
        shadow.addColorStopRGBA(1, 0.12, 0.17, 0.2, 0);
        cr.setSource(shadow);
        cr.save();
        cr.translate(x, y);
        cr.scale(length, 1);
        cr.arc(0, 0, 18, 0, Math.PI * 2);
        cr.arc(direction * 0.28, 4, 22, 0, Math.PI * 2);
        cr.arc(direction * 0.58, -1, 16, 0, Math.PI * 2);
        cr.fill();
        cr.restore();
    }
}

export function lampPosts(cr, w, h, light) {
    cr.scale(w / 1000, h / 600);
    const glow = Math.max(0, 0.34 - light.daylight) / 0.34;
    for (const [x, ground] of [[278, 411], [744, 405]]) {
        if (glow > 0) {
            const halo = new Cairo.RadialGradient(x, ground - 54, 2, x, ground - 48, 74);
            halo.addColorStopRGBA(0, 1, 0.81, 0.43, glow * 0.28);
            halo.addColorStopRGBA(1, 1, 0.81, 0.43, 0);
            cr.setSource(halo);
            cr.paint();
        }
        ellipse(cr, x, ground, 12, 3, '394b3e');
        line(cr, '263b3a', 4, [[x, ground], [x, ground - 51]]);
        line(cr, '263b3a', 5, [[x - 8, ground - 51], [x + 8, ground - 51]]);
        ellipse(cr, x, ground - 53, 5, 3, glow > 0.15 ? 'ffe0a0' : '777b6b');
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
    if (state.resting) {
        ellipse(cr, 36, 29, 22, 10, 'b97545');
        line(cr, 'a6623c', 5, [[25, 31], [22, 37], [31, 38]]);
        line(cr, 'a6623c', 5, [[45, 31], [48, 37], [39, 38]]);
        line(cr, 'ae6b40', 4, [[18, 27], [10, 25], [7, 21]]);
        ellipse(cr, 57, 24, 9, 7, 'd09257');
        ellipse(cr, 55, 27, 4, 6, '744633');
        ellipse(cr, 65, 25, 2, 2, '332b29');
        return;
    }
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
    const swing = state.sitting ? 0 : Math.sin(state.t * (state.running ? 14 : 8)) * (state.running ? 11 : 8);
    if (state.sitting) {
        line(cr, '344847', 6, [[22, 48], [37, 48], [36, 60]]);
        line(cr, '415957', 6, [[22, 49], [33, 51], [32, 59]]);
    } else {
        ellipse(cr, 25, 74, 15, 3, '756b54');
        line(cr, '344847', 6, [[24, 48], [24 + swing, 71]]);
        line(cr, '415957', 6, [[25, 48], [25 - swing, 72]]);
    }
    const shirt = state.role === 'guard' ? '526878' : state.running ? '698d78' : 'ac6657';
    line(cr, shirt, 14, [[24, 30], [22, 47]]);
    line(cr, shirt, 5, [[26, 31], [27, 40], [state.sitting ? 34 : 25 + swing / 2, 47]]);
    ellipse(cr, 25, 18, 7, 8, 'd2a17d');
    ellipse(cr, 23, 15, 7, 5, state.role === 'guard' ? '273847' : '463e35');
    if (state.role === 'guard') {
        line(cr, '273847', 4, [[17, 13], [29, 13]]);
        line(cr, 'f1d28d', 2, [[30, 42], [37, 48]]);
    }
}

export function familyPicnic(cr, w, h, t) {
    cr.scale(w / 140, h / 86);
    shape(cr, 'a9514b', () => {
        cr.moveTo(10, 77);
        cr.lineTo(132, 77);
        cr.lineTo(119, 84);
        cr.lineTo(20, 84);
    });
    for (const [x, color, size] of [[47, 'c87962', 1], [82, '648174', 1], [111, 'd2a65f', 0.77]]) {
        cr.save();
        cr.translate(x, 0);
        cr.scale(size, size);
        ellipse(cr, 0, 74, 10, 2, '655d49');
        line(cr, '354847', 4, [[-3, 58], [-6, 72]]);
        line(cr, '415957', 4, [[3, 58], [6, 72]]);
        line(cr, color, 9, [[0, 40], [0, 61]]);
        line(cr, color, 3, [[0, 45], [8, 53 + Math.sin(t * 1.6) * 2]]);
        ellipse(cr, 0, 33, 6, 7, 'd2a17d');
        ellipse(cr, -1, 30, 6, 4, '463e35');
        cr.restore();
    }
    ellipse(cr, 99, 75, 6, 5, 'bd8652');
}

export function parkVisitor(cr, w, h, kind, t) {
    cr.scale(w / 44, h / 32);
    const coat = kind === 'cat' ? 'bc8050' : '777d77';
    ellipse(cr, 21, 29, 16, 2.5, '756b54');
    line(cr, coat, 4, [[12, 20], [7, 16], [5, 11 + Math.sin(t * 2) * 2]]);
    ellipse(cr, 23, 19, 12, 7, coat);
    line(cr, coat, 4, [[17, 22], [15, 28]]);
    line(cr, coat, 4, [[29, 22], [31, 28]]);
    ellipse(cr, 35, 15, 7, 6, coat);
    if (kind === 'cat') {
        shape(cr, coat, () => {
            cr.moveTo(30, 12);
            cr.lineTo(31, 5);
            cr.lineTo(35, 10);
            cr.lineTo(38, 5);
            cr.lineTo(40, 13);
        });
    } else {
        line(cr, 'd5b4a0', 4, [[38, 17], [43, 19]]);
    }
    ellipse(cr, 37, 14, 1, 1, '242723');
}

export function bird(cr, w, h, t, perched = false, night = false) {
    if (perched) {
        cr.scale(w / 20, h / 15);
        line(cr, '566149', 1, [[2, 12], [18, 12]]);
        ellipse(cr, 9, 8, 5, 3, 'f4f1df');
        ellipse(cr, 14, 5, 2.5, 2.5, 'f4f1df');
        shape(cr, 'e6b36a', () => {
            cr.moveTo(16, 5);
            cr.lineTo(19, 6);
            cr.lineTo(16, 7);
        });
        line(cr, 'f4f1df', 1, [[7, 10], [6, 12], [9, 12], [10, 10]]);
        return;
    }
    const wing = Math.sin(t * 11) * h / 3;
    line(cr, night ? 'f4f1df' : '354a48', Math.max(1.2, w / 17), [[0.1 * w, h / 2 - wing], [0.3 * w, h / 2 - wing / 3],
        [w / 2, h / 2 + 1], [0.7 * w, h / 2 - wing / 3], [0.9 * w, h / 2 - wing]]);
}

export function kiteChildren(cr, w, h, t) {
    cr.scale(w / 150, h / 110);
    const kiteX = 121 + Math.sin(t * 1.1) * 7;
    const kiteY = 13 + Math.sin(t * 1.7) * 5;
    line(cr, '655c52', 0.8, [[81, 57], [kiteX, kiteY + 7]]);
    for (const [x, tunic, hair] of [[48, 'ce725f', '503d34'], [76, '7185a0', '3e3833']]) {
        ellipse(cr, x, 105, 12, 2, '756b54');
        line(cr, '354847', 3, [[x - 2, 77], [x - 4, 101]]);
        line(cr, '415957', 3, [[x + 2, 77], [x + 5, 101]]);
        line(cr, tunic, 8, [[x, 60], [x, 79]]);
        line(cr, tunic, 3, [[x, 63], [x + (x === 76 ? 7 : -6), 70]]);
        ellipse(cr, x, 52, 5, 6, 'd2a17d');
        ellipse(cr, x - 1, 49, 5, 3, hair);
    }
    cr.save();
    cr.translate(kiteX, kiteY);
    cr.rotate(Math.sin(t * 1.3) * 0.12);
    shape(cr, 'd97960', () => {
        cr.moveTo(0, -9);
        cr.lineTo(8, 0);
        cr.lineTo(0, 9);
        cr.lineTo(-8, 0);
    });
    line(cr, 'f0d7a2', 1, [[0, -8], [0, 8], [-7, 0], [7, 0]]);
    cr.restore();
    line(cr, 'd9bd89', 1, [[kiteX, kiteY + 10], [kiteX - 5, kiteY + 17], [kiteX + 3, kiteY + 23]]);
}
