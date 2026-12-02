import assert from 'node:assert/strict';
import {test} from 'node:test';
import {daylightAt} from '../daylight.js';
import {cloudShadowPosition, solarShadowScale} from '../daylight.js';

process.env.TZ = 'America/Cuiaba';

test('Mirassol sun follows the calendar, location and visible screen arc', () => {
    const at = (hour, minute = 0) => daylightAt(new Date(2026, 11, 2, hour, minute));
    const afternoon = at(16, 9);
    const sunset = at(18, 12);
    const night = at(20);
    assert.ok(afternoon.daylight > 0.8);
    assert.ok(afternoon.x > 0.75 && afternoon.x < 0.9);
    assert.ok(afternoon.y < 0.5);
    assert.ok(Math.abs(sunset.sunset - 18.2) < 0.15);
    assert.ok(sunset.y > 0.5);
    assert.equal(night.daylight, 0);
    assert.equal(night.y, 0.515);
    assert.ok(at(12).y < afternoon.y);
});

test('solar and cloud shadows stay proportional to the scene', () => {
    assert.ok(solarShadowScale(82) < solarShadowScale(8));
    assert.ok(solarShadowScale(82) < 1 && solarShadowScale(8) < 1.5);
    const shadow = cloudShadowPosition(500, 200, 100, 1920, 1080);
    assert.ok(shadow.x > 0 && shadow.x < 1000);
    assert.ok(shadow.y > 350 && shadow.y < 390);
});

