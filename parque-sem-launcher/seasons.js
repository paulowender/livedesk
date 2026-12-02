export const MODES = ['auto', 'summer', 'autumn', 'winter', 'spring'];
export const SEASONS = {
    summer: {
        name: 'Verão', sky: [0.23, 0.40, 0.46], horizon: [0.95, 0.77, 0.58],
        meadow: '4c654e', foreground: '354e42', crowns: ['344e46', '3b5a4b', '4c6a52'],
        leaves: ['ae9856', '778b4f', 'aab46e'], leafCount: 8,
    },
    autumn: {
        name: 'Outono', sky: [0.29, 0.37, 0.44], horizon: [0.97, 0.72, 0.48],
        meadow: '79764c', foreground: '505141', crowns: ['714a3d', '97613e', 'bf814b'],
        leaves: ['c2773d', 'e6ab52', 'a4543a'], leafCount: 18,
    },
    winter: {
        name: 'Inverno', sky: [0.24, 0.36, 0.45], horizon: [0.70, 0.73, 0.68],
        meadow: '6b7464', foreground: '424f49', crowns: ['485849', '556450', '626e59'],
        leaves: ['988b60', '827855', 'a89a6d'], leafCount: 4,
    },
    spring: {
        name: 'Primavera', sky: [0.27, 0.45, 0.53], horizon: [0.97, 0.81, 0.69],
        meadow: '5b7451', foreground: '405c4c', crowns: ['49624c', '637a53', '789162'],
        leaves: ['adbc71', 'cabc6e', 'd2a089'], leafCount: 10,
    },
};

export function seasonForDate(date) {
    return MODES[1 + Math.floor(((date.getMonth() + 1) % 12) / 3)];
}
