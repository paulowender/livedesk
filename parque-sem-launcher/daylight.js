const LATITUDE = -15.6747;
const LONGITUDE = -58.0853;
const rad = degrees => degrees * Math.PI / 180;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function solarShadowScale(elevation) {
    return 0.45 + (1 - Math.sin(rad(Math.max(0, elevation)))) * 0.55;
}

export function cloudShadowPosition(cloudX, cloudWidth, cloudY, sceneWidth, sceneHeight) {
    return {
        x: (cloudX + cloudWidth * 0.36) * 1000 / sceneWidth,
        y: 365 + cloudY / sceneHeight * 15,
    };
}

export function daylightAt(date, latitude = LATITUDE, longitude = LONGITUDE) {
    const start = new Date(date.getFullYear(), 0, 0);
    const day = Math.floor((date - start) / 86400000);
    const hour = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
    const gamma = 2 * Math.PI / 365 * (day - 1 + (hour - 12) / 24);
    const equation = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma)
        - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
    const declination = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma)
        - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma)
        - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
    const timezone = -date.getTimezoneOffset() / 60;
    const solarNoon = (720 - 4 * longitude - equation + timezone * 60) / 60;
    const latitudeRad = rad(latitude);
    const hourAngleAtHorizon = Math.acos(clamp((Math.sin(rad(-0.833)) - Math.sin(latitudeRad) * Math.sin(declination))
        / (Math.cos(latitudeRad) * Math.cos(declination)), -1, 1)) * 180 / Math.PI;
    const sunrise = solarNoon - hourAngleAtHorizon / 15;
    const sunset = solarNoon + hourAngleAtHorizon / 15;
    const solarMinutes = hour * 60 + equation + 4 * longitude - 60 * timezone;
    const hourAngle = rad(solarMinutes / 4 - 180);
    const elevation = Math.asin(Math.sin(latitudeRad) * Math.sin(declination)
        + Math.cos(latitudeRad) * Math.cos(declination) * Math.cos(hourAngle)) * 180 / Math.PI;
    const progress = clamp((hour - sunrise) / (sunset - sunrise), 0, 1);
    const aboveHorizon = hour >= sunrise && hour <= sunset;
    return {
        hour,
        sunrise,
        sunset,
        x: 0.04 + progress * 0.92,
        y: 0.515 - Math.sin(Math.PI * progress) * 0.39,
        elevation,
        daylight: aboveHorizon ? clamp((elevation + 6) / 20, 0, 1) : 0,
    };
}
