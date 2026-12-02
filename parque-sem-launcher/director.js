function addEpisode(episodes, date, type, openHour, closeHour, minDuration, maxDuration, random, details = {}) {
    if (random() >= details.chance)
        return;
    const duration = minDuration + Math.floor(random() * (maxDuration - minDuration + 1));
    const opensAt = new Date(date.getFullYear(), date.getMonth(), date.getDate(), openHour);
    const closesAt = new Date(date.getFullYear(), date.getMonth(), date.getDate(), closeHour);
    if (closeHour <= openHour)
        closesAt.setDate(closesAt.getDate() + 1);
    const latestStart = closesAt.getTime() - duration * 60000;
    const startMinutes = Math.floor((latestStart - opensAt.getTime()) / 60000);
    const startsAt = new Date(opensAt.getTime() + Math.floor(random() * (startMinutes + 1)) * 60000);
    const {chance, animal, ...episodeDetails} = details;
    if (animal === 'random')
        episodeDetails.animal = random() < 0.5 ? 'cat' : 'opossum';
    episodes.push({type, details: episodeDetails, startsAt, endsAt: new Date(startsAt.getTime() + duration * 60000)});
}

function dateKey(date) {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function parkDayKey(date) {
    const day = new Date(date);
    if (day.getHours() < 5)
        day.setDate(day.getDate() - 1);
    return dateKey(day);
}

export function guardPatrolAt(seconds) {
    const progress = (seconds % 36) / 18;
    return {
        x: Math.round((0.18 + 0.66 * (progress <= 1 ? progress : 2 - progress)) * 1000) / 1000,
        direction: progress <= 1 ? 1 : -1,
    };
}

export function walkerPathAt(seconds) {
    const phase = ((seconds % 60) + 60) % 60;
    if (phase < 12)
        return {x: 0.25 + 0.302 * phase / 12, sitting: false, direction: 1};
    if (phase < 22)
        return {x: 0.552, sitting: true, direction: 1};
    if (phase < 34)
        return {x: 0.552 + 0.23 * (phase - 22) / 12, sitting: false, direction: 1};
    if (phase < 42)
        return {x: 0.782 - 0.23 * (phase - 34) / 8, sitting: false, direction: -1};
    if (phase < 52)
        return {x: 0.552, sitting: true, direction: -1};
    return {x: 0.552 - 0.302 * (phase - 52) / 8, sitting: false, direction: -1};
}

export function createDailyPlan(date, random = Math.random) {
    const planDate = new Date(date);
    if (planDate.getHours() < 5)
        planDate.setDate(planDate.getDate() - 1);
    const episodes = [];
    const weekend = planDate.getDay() === 0 || planDate.getDay() === 6;
    addEpisode(episodes, planDate, 'dog-walk', 6, 9, 18, 25, random, {chance: 0.48});
    addEpisode(episodes, planDate, 'picnic', 11, 15, 25, 45, random, {chance: weekend ? 0.72 : 0.12});
    addEpisode(episodes, planDate, 'kite', 15, 17, 15, 30, random, {chance: 0.55});
    addEpisode(episodes, planDate, 'jogger', 18, 21, 15, 30, random, {chance: 0.62});
    addEpisode(episodes, planDate, 'wildlife', 22, 5, 2, 4, random,
        {chance: 0.38, animal: 'random'});
    return {dateKey: dateKey(planDate), episodes};
}

export function activitiesAt(date, plan) {
    const episode = plan.episodes.find(({startsAt, endsAt}) => date >= startsAt && date < endsAt);
    const hour = date.getHours();
    return {
        activity: episode?.type ?? null,
        visitor: episode?.type === 'wildlife' ? episode.details.animal : null,
        visitorStart: episode?.type === 'wildlife' ? episode.startsAt.getTime() : null,
        guard: (hour >= 22 || hour < 5) && date.getMinutes() < 4,
    };
}

export function pickUnoccupiedTree(occupiedTrees, random = Math.random, treeCount = 4) {
    const occupied = new Set(occupiedTrees);
    const available = Array.from({length: treeCount}, (_, index) => index).filter(index => !occupied.has(index));
    return available.length ? available[Math.min(available.length - 1, Math.floor(random() * available.length))] : null;
}
