import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {bird, cloud, cloudShadow, dog, drawing, familyPicnic, kiteChildren, landscape, lampPosts, leaf, parkVisitor, person, stars, sun, tree, treeShadow, TREE_SITES} from './park.js';
import {LeafFall, LEAF_LIMIT} from './leaves.js';
import {MODES, SEASONS, seasonForDate} from './seasons.js';
import {daylightAt} from './daylight.js';
import {activitiesAt, createDailyPlan, guardPatrolAt, parkDayKey, pickUnoccupiedTree} from './director.js';

const BIRD_PERCHES = [[92, 292], [176, 325], [850, 310], [967, 294]];

function birdPerchPosition(index, actor, width, height) {
    const [x, y] = BIRD_PERCHES[index];
    return [width * x / 1000 - actor.width / 2, height * y / 600];
}

export default class ParqueVivo extends Extension {
    enable() {
        this.settings = this.getSettings();
        this.previewCollapsed = true;
        this.dayPlan = createDailyPlan(new Date());
        this.seasonMode = this.settings.get_string('season');
        this.nextSeasonCheck = 0;
        this.leafFall = new LeafFall();
        this.nextLeaf = 0;
        this.leafTree = 0;
        this.startedAt = GLib.get_monotonic_time();
        this.monitorSignal = Main.layoutManager.connect('monitors-changed', () => this.setupScene());
        this.setupScene();
        this.animation = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 50, () => {
            this.animate();
            return GLib.SOURCE_CONTINUE;
        });
    }

    disable() {
        if (this.animation)
            GLib.Source.remove(this.animation);
        if (this.monitorSignal)
            Main.layoutManager.disconnect(this.monitorSignal);
        this.animation = this.monitorSignal = 0;
        this.clearScene();
        this.leafFall = null;
        this.settings = null;
    }

    clearScene() {
        this.closeVisit();
        if (this.frame) {
            Main.layoutManager.removeChrome(this.frame);
            this.frame.destroy();
        }
        this.scene?.destroy();
        this.frame = this.preview = this.seasonButton = this.scene = this.landscape = null;
        this.dog = this.person = this.birds = null;
        this.clouds = this.trees = this.leaves = null;
        this.lamps = this.stars = this.kite = this.picnic = this.visitor = null;
        this.birdHomes = this.birdFlights = null;
        this.visitorTree = this.visitorStart = this.visitorKind = null;
        this.visitorClimbed = false;
    }

    setupScene() {
        this.clearScene();
        // shortcut: anima apenas o monitor principal, ampliar após validar a experiência.
        const monitor = Main.layoutManager.primaryMonitor;
        if (!monitor)
            return;

        const {x, y, width, height} = monitor;
        this.scene = new Clutter.Actor({x, y, width, height, clip_to_allocation: true});
        Main.layoutManager._backgroundGroup.add_child(this.scene);
        this.t = 0;
        const now = new Date();
        if (this.dayPlan.dateKey !== parkDayKey(now))
            this.dayPlan = createDailyPlan(now);
        this.activities = activitiesAt(now, this.dayPlan);
        this.light = daylightAt(now);
        this.light.night = 1 - this.light.daylight;
        this.landscape = drawing(width, height, (cr, w, h) => landscape(cr, w, h, this.season, this.light.daylight));
        this.scene.add_child(this.landscape);
        this.stars = drawing(width, height, (cr, w, h) => stars(cr, w, h, this.light, this.t));
        this.scene.add_child(this.stars);
        this.treeShadows = drawing(width, height, (cr, w, h) => treeShadow(cr, w, h, this.light));
        this.scene.add_child(this.treeShadows);
        this.cloudShadows = drawing(width, height, (cr, w, h) => cloudShadow(cr, w, h, this.clouds, this.light));
        this.scene.add_child(this.cloudShadows);
        this.sun = drawing(width, height, (cr, w, h) => sun(cr, w, h, this.light));
        this.scene.add_child(this.sun);

        const unit = height / 600;
        this.clouds = [[0.06, 0.17, 0.24], [0.35, 0.28, 0.17], [0.65, 0.13, 0.23], [0.83, 0.33, 0.20]]
            .map(([x, y, scale], index) => {
                const actor = drawing(width * scale, 30 * unit, cloud);
                this.scene.add_child(actor);
                return {actor, x: x * width, y: y * height, speed: 0.65 + 0.16 * index};
            });
        this.trees = TREE_SITES.map(([x, y, size], index) => {
            const actor = drawing(136 * unit * size, 164 * unit * size,
                (cr, w, h) => tree(cr, w, h, this.season));
            actor.set_position(width * x / 1000 - actor.width / 2, height * y / 600 - 158 * unit * size);
            actor.set_pivot_point(0.5, 158 / 164);
            actor.reactive = true;
            const click = new Clutter.ClickAction();
            click.connect('clicked', action => {
                if (action.get_button() === Clutter.BUTTON_PRIMARY)
                    this.scatterLeaves(index, 7);
            });
            actor.add_action(click);
            this.scene.add_child(actor);
            return actor;
        });
        this.visitorKind = null;
        this.visitorTree = null;
        this.visitorStart = null;
        this.visitorClimbed = false;
        this.visitor = drawing(44 * unit, 32 * unit,
            (cr, w, h) => parkVisitor(cr, w, h, this.visitorKind ?? 'cat', this.t));
        this.visitor.hide();
        this.scene.add_child(this.visitor);
        this.lamps = drawing(width, height, (cr, w, h) => lampPosts(cr, w, h, this.light));
        this.scene.add_child(this.lamps);
        this.personState = {};
        this.person = drawing(50 * unit, 79 * unit, (cr, w, h) => person(cr, w, h, this.personState));
        this.person.hide();
        this.scene.add_child(this.person);
        this.dogState = {};
        this.dog = drawing(78 * unit, 46 * unit, (cr, w, h) => dog(cr, w, h, this.dogState));
        this.dog.hide();
        this.scene.add_child(this.dog);
        this.birdHomes = [0, 1, 2, 3];
        this.birdFlights = Array(4).fill(null);
        this.birds = Array.from({length: 4}, (_, index) => {
            const actor = drawing(20 * unit, 15 * unit,
                (cr, w, h) => bird(cr, w, h, this.t + index * 0.16,
                    this.light.daylight < 0.04 && !this.birdFlights[index], this.light.daylight < 0.04));
            actor.set_position(...birdPerchPosition(index, actor, width, height));
            this.scene.add_child(actor);
            return actor;
        });
        this.kite = drawing(150 * unit, 110 * unit, (cr, w, h) => kiteChildren(cr, w, h, this.t));
        this.kite.hide();
        this.scene.add_child(this.kite);
        this.picnic = drawing(140 * unit, 86 * unit, (cr, w, h) => familyPicnic(cr, w, h, this.t));
        this.picnic.hide();
        this.scene.add_child(this.picnic);
        this.leaves = Array.from({length: LEAF_LIMIT}, () => {
            const view = {tone: 0};
            const actor = drawing(10 * unit, 7 * unit,
                (cr, w, h) => leaf(cr, w, h, this.season.leaves[view.tone]));
            actor.set_pivot_point(0.5, 0.5);
            actor.hide();
            this.scene.add_child(actor);
            view.actor = actor;
            return view;
        });
        this.updateSeason();
        this.lastFrame = null;
        this.animate();

        this.setupPreview(monitor);
    }

    setupPreview(monitor) {
        const {width, height} = monitor;
        const previewWidth = Math.min(204, Math.round(width / 5));
        const previewHeight = Math.round(previewWidth * height / width);
        const clone = new Clutter.Clone({source: this.scene, width: previewWidth, height: previewHeight});
        this.frame = new St.BoxLayout({vertical: true, style_class: 'parque-vivo-frame'});
        const toolbar = new St.BoxLayout({style_class: 'parque-vivo-toolbar'});
        this.seasonButton = new St.Button({can_focus: true, style_class: 'parque-vivo-control', x_expand: true});
        this.seasonButton.connect('clicked', () => {
            this.seasonMode = MODES[(MODES.indexOf(this.seasonMode) + 1) % MODES.length];
            this.settings.set_string('season', this.seasonMode);
            this.updateSeason();
        });
        const handle = new St.Bin({
            child: new St.Label({text: 'Mover'}),
            reactive: true,
            track_hover: true,
            can_focus: true,
            style_class: 'parque-vivo-control',
            accessible_name: 'Mover miniatura. Arraste ou use as setas.',
        });
        toolbar.add_child(handle);
        toolbar.add_child(this.seasonButton);
        const collapseButton = new St.Button({
            can_focus: true, style_class: 'parque-vivo-control',
        });
        toolbar.add_child(collapseButton);
        this.frame.add_child(toolbar);
        this.preview = new St.Button({
            child: clone,
            can_focus: true,
            accessible_name: 'Parque Vivo. Abrir o parque em tamanho real.',
            style_class: 'parque-vivo-image',
        });
        this.preview.connect('clicked', () => this.openVisit(monitor));
        this.frame.add_child(this.preview);
        const updateCollapse = () => {
            const collapsed = this.previewCollapsed;
            this.preview.visible = !collapsed;
            collapseButton.label = collapsed ? 'Reabrir' : 'Encolher';
            collapseButton.accessible_name = collapsed ? 'Reabrir miniatura' : 'Encolher miniatura';
            if (collapsed)
                this.frame.add_style_class_name('parque-vivo-pill');
            else
                this.frame.remove_style_class_name('parque-vivo-pill');
        };
        collapseButton.connect('clicked', () => {
            this.previewCollapsed = !this.previewCollapsed;
            updateCollapse();
        });
        updateCollapse();
        Main.layoutManager.addTopChrome(this.frame, {trackFullscreen: true});
        this.updateSeason();

        const bounds = () => {
            const work = Main.layoutManager.getWorkAreaForMonitor(monitor.index);
            const [frameWidth, frameHeight] = this.frame.get_size();
            return {
                left: work.x + 12, top: work.y + 12,
                travelX: Math.max(0, work.width - frameWidth - 24),
                travelY: Math.max(0, work.height - frameHeight - 24),
            };
        };
        const move = (x, y, save = false) => {
            const {left, top, travelX, travelY} = bounds();
            const relativeX = Math.max(0, Math.min(x - left, travelX));
            const relativeY = Math.max(0, Math.min(y - top, travelY));
            this.frame.set_position(Math.round(left + relativeX), Math.round(top + relativeY));
            if (save && travelX > 0)
                this.settings.set_double('preview-x', relativeX / travelX);
            if (save && travelY > 0)
                this.settings.set_double('preview-y', relativeY / travelY);
        };
        const restorePosition = () => {
            const {left, top, travelX, travelY} = bounds();
            move(left + travelX * this.settings.get_double('preview-x'),
                top + travelY * this.settings.get_double('preview-y'));
        };
        restorePosition();
        let layoutWidth;
        let layoutHeight;
        this.frame.connect('notify::allocation', () => {
            const [width, height] = this.frame.get_size();
            if (width === layoutWidth && height === layoutHeight)
                return;
            layoutWidth = width;
            layoutHeight = height;
            restorePosition();
        });
        global.display.connectObject('workareas-changed', restorePosition, this.frame);

        let grab = null;
        let origin;
        handle.connect('button-press-event', (_actor, event) => {
            if (event.get_button() !== Clutter.BUTTON_PRIMARY)
                return Clutter.EVENT_PROPAGATE;
            const [x, y] = event.get_coords();
            origin = [this.frame.x - x, this.frame.y - y];
            grab = global.stage.grab(handle);
            return Clutter.EVENT_STOP;
        });
        handle.connect('motion-event', (_actor, event) => {
            if (!grab)
                return Clutter.EVENT_PROPAGATE;
            const [x, y] = event.get_coords();
            move(origin[0] + x, origin[1] + y);
            return Clutter.EVENT_STOP;
        });
        handle.connect('button-release-event', (_actor, event) => {
            if (!grab || event.get_button() !== Clutter.BUTTON_PRIMARY)
                return Clutter.EVENT_PROPAGATE;
            grab.dismiss();
            grab = null;
            move(this.frame.x, this.frame.y, true);
            return Clutter.EVENT_STOP;
        });
        handle.connect('destroy', () => grab?.dismiss());
        handle.connect('key-press-event', (_actor, event) => {
            const step = ({
                [Clutter.KEY_Left]: [-16, 0], [Clutter.KEY_Right]: [16, 0],
                [Clutter.KEY_Up]: [0, -16], [Clutter.KEY_Down]: [0, 16],
            })[event.get_key_symbol()];
            if (!step)
                return Clutter.EVENT_PROPAGATE;
            move(this.frame.x + step[0], this.frame.y + step[1], true);
            return Clutter.EVENT_STOP;
        });
    }

    openVisit(monitor) {
        if (this.visit)
            return;
        const work = Main.layoutManager.getWorkAreaForMonitor(monitor.index);
        const sceneX = monitor.x - work.x;
        const sceneY = monitor.y - work.y;
        const visit = new St.Widget({
            x: work.x, y: work.y, width: work.width, height: work.height,
            reactive: true, can_focus: true, clip_to_allocation: true,
            layout_manager: new Clutter.FixedLayout(),
        });
        this.visit = visit;
        visit.add_child(new Clutter.Clone({
            source: this.scene, x: sceneX, y: sceneY, width: monitor.width, height: monitor.height,
        }));
        const controls = [];
        for (const [index, tree] of this.trees.entries()) {
            const left = Math.max(0, tree.x + sceneX);
            const right = Math.min(work.width, tree.x + tree.width + sceneX);
            const target = new St.Button({
                x: left, y: tree.y + sceneY, width: right - left, height: tree.height,
                can_focus: true, style_class: 'parque-vivo-tree-target',
                accessible_name: `Balançar árvore ${index + 1}`,
            });
            target.connect('clicked', () => this.scatterLeaves(index, 7));
            visit.add_child(target);
            controls.push(target);
        }
        const close = new St.Button({
            label: 'Voltar', can_focus: true, x: 16, y: 16,
            style_class: 'parque-vivo-control parque-vivo-visit-close',
        });
        close.connect('clicked', () => this.closeVisit());
        visit.add_child(close);
        controls.push(close);
        visit.connect('key-press-event', (_actor, event) => {
            const key = event.get_key_symbol();
            if (key === Clutter.KEY_Escape) {
                this.closeVisit();
                return Clutter.EVENT_STOP;
            }
            if (key === Clutter.KEY_Tab || key === Clutter.KEY_ISO_Left_Tab) {
                const focused = controls.indexOf(global.stage.get_key_focus());
                const reverse = key === Clutter.KEY_ISO_Left_Tab || (event.get_state() & Clutter.ModifierType.SHIFT_MASK);
                controls[(focused + (reverse ? -1 : 1) + controls.length) % controls.length].grab_key_focus();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        });
        Main.layoutManager.addTopChrome(visit);
        this.visitGrab = Main.pushModal(visit);
        if (this.visitGrab.get_seat_state() !== Clutter.GrabState.ALL)
            this.closeVisit();
        else
            close.grab_key_focus();
    }

    closeVisit() {
        if (!this.visit)
            return;
        Main.popModal(this.visitGrab);
        Main.layoutManager.removeChrome(this.visit);
        this.visit.destroy();
        this.visit = this.visitGrab = null;
    }

    scatterLeaves(index, count) {
        const [x, y, size] = TREE_SITES[index];
        this.leafFall.scatter({x: x / 1000, y: (y - 112 * size) / 600, ground: y / 600}, count);
    }

    animateLeaves(t, dt, wind) {
        if (t >= this.nextLeaf) {
            this.scatterLeaves(this.leafTree, 1);
            this.leafTree = (this.leafTree + 1) % TREE_SITES.length;
            this.nextLeaf = t + 21 / this.season.leafCount;
        }
        this.leafFall.advance(dt, wind);
        const {width, height} = this.scene;
        for (const [index, view] of this.leaves.entries()) {
            const {actor} = view;
            const data = this.leafFall.leaves[index];
            actor.visible = Boolean(data);
            if (!data)
                continue;
            if (view.tone !== data.tone) {
                view.tone = data.tone;
                actor.queue_repaint();
            }
            actor.set_position(data.x * width, data.y * height);
            actor.rotation_angle_z = data.angle;
        }
    }

    updateSeason() {
        const automatic = this.seasonMode === 'auto';
        const season = SEASONS[automatic ? seasonForDate(new Date()) : this.seasonMode];
        if (this.season !== season) {
            this.season = season;
            for (const actor of [this.landscape, ...this.trees, ...this.leaves.map(leaf => leaf.actor)])
                actor.queue_repaint();
        }
        if (this.seasonButton) {
            const label = automatic ? `Auto · ${season.name}` : season.name;
            this.seasonButton.label = label;
            this.seasonButton.accessible_name = `${label}. Clique para trocar a estação.`;
        }
    }

    animate() {
        if (!this.scene)
            return;

        const {width, height} = this.scene;
        const t = (GLib.get_monotonic_time() - this.startedAt) / 1e6;
        this.t = t;
        const now = new Date();
        if (this.dayPlan.dateKey !== parkDayKey(now))
            this.dayPlan = createDailyPlan(now);
        this.activities = activitiesAt(now, this.dayPlan);
        const light = daylightAt(now);
        light.night = 1 - light.daylight;
        if (Math.abs(light.x - this.light.x) > 0.001 || Math.abs(light.daylight - this.light.daylight) > 0.005) {
            this.light = light;
            for (const actor of [this.landscape, this.stars, this.treeShadows, this.cloudShadows, this.sun, this.lamps])
                actor.queue_repaint();
            for (const tree of this.trees)
                tree.queue_repaint();
        }
        if (t >= this.nextSeasonCheck) {
            this.nextSeasonCheck = t + 60;
            this.updateSeason();
        }
        const dt = Math.min(0.15, t - (this.lastFrame ?? t));
        this.lastFrame = t;
        if (this.light.daylight < 0.04)
            this.stars.queue_repaint();
        const wind = 0.76 + 0.35 * Math.sin(t * 0.47) + 0.14 * Math.sin(t * 1.73);
        for (const cloud of this.clouds) {
            const span = width + cloud.actor.width;
            cloud.x = (cloud.x + dt * wind * height * 0.021 * cloud.speed) % span;
            cloud.actor.set_position(cloud.x - cloud.actor.width, cloud.y);
        }
        this.cloudShadows.queue_repaint();
        for (const [index, tree] of this.trees.entries())
            tree.rotation_angle_z = wind * (1.2 + Math.sin(t * 1.35 + index) * 1.1);

        this.animateLeaves(t, dt, wind);

        this.updateVisitor(t, now, width, height);

        const dogPhase = t % 24;
        const walking = dogPhase < 8 || (dogPhase >= 12 && dogPhase < 20);
        const dogX = dogPhase < 8 ? 0.24 + dogPhase * 0.04
            : dogPhase < 12 ? 0.56
                : dogPhase < 20 ? 0.56 - (dogPhase - 12) * 0.04 : 0.24;
        Object.assign(this.dogState, {t, walking, resting: !walking, direction: dogPhase < 12 ? 1 : -1});
        this.dog.visible = this.activities.activity === 'dog-walk';
        this.dog.set_position(width * dogX - this.dog.width / 2, height * 0.8 - this.dog.height);
        this.dog.queue_repaint();

        const stroll = (t + 4) % 48;
        const sitting = (stroll >= 11 && stroll < 22) || stroll >= 39;
        let personX;
        if (stroll < 11)
            personX = 0.25 + 0.302 * stroll / 11;
        else if (stroll < 22)
            personX = 0.552;
        else if (stroll < 33)
            personX = 0.552 + 0.23 * (stroll - 22) / 11;
        else if (stroll < 39)
            personX = 0.782 - 0.532 * (stroll - 33) / 15;
        else
            personX = 0.552;
        const patrol = this.activities.guard ? guardPatrolAt(t) : null;
        if (patrol)
            personX = patrol.x;
        const resting = sitting && !this.activities.guard;
        const personVisible = this.activities.guard || ['dog-walk', 'jogger'].includes(this.activities.activity);
        Object.assign(this.personState, {
            t, sitting: resting, direction: patrol?.direction ?? (stroll < 33 ? 1 : -1),
            role: this.activities.guard ? 'guard' : this.activities.activity,
            running: this.activities.activity === 'jogger',
        });
        this.person.visible = personVisible;
        const personY = patrol ? 0.84 : resting ? 0.721 : 0.754 + Math.sin(personX * 6) * 0.012;
        this.person.set_position(width * personX - this.person.width / 2, height * personY - this.person.height);
        this.person.queue_repaint();

        const flight = (t % 30) / 20;
        const perched = this.light.daylight < 0.04;
        for (const [index, actor] of this.birds.entries()) {
            const escaping = this.birdFlights[index];
            if (perched && escaping) {
                const progress = Math.min(1, (t - escaping.startedAt) / 3.2);
                actor.set_position(escaping.fromX + (escaping.toX - escaping.fromX) * progress,
                    escaping.fromY + (escaping.toY - escaping.fromY) * progress - Math.sin(progress * Math.PI) * height * 0.11);
                if (progress >= 1)
                    this.birdFlights[index] = null;
            } else if (perched) {
                actor.set_position(...birdPerchPosition(this.birdHomes[index], actor, width, height));
            } else {
                const x = flight * 1.23 - 0.06 - index * 0.027;
                actor.set_position(width * x, height * (0.34 - flight * 0.14 + Math.sin(t * 0.8) * 0.018 + index * 0.017));
                this.birdFlights[index] = null;
            }
            actor.queue_repaint();
        }
        this.kite.visible = this.activities.activity === 'kite';
        if (this.kite.visible) {
            this.kite.set_position(width * 0.32, height * 0.53);
            this.kite.queue_repaint();
        }
        this.picnic.visible = this.activities.activity === 'picnic';
        if (this.picnic.visible) {
            this.picnic.set_position(width * 0.39, height * 0.75 - this.picnic.height);
            this.picnic.queue_repaint();
        }
    }

    updateVisitor(t, now, width, height) {
        const {visitor, visitorStart} = this.activities;
        if (visitorStart !== this.visitorStart) {
            this.visitorStart = visitorStart;
            this.visitorKind = visitor;
            this.visitorTree = visitor ? pickUnoccupiedTree([], Math.random, TREE_SITES.length) : null;
            this.visitorClimbed = false;
        }
        this.visitor.visible = Boolean(visitor && this.visitorTree !== null);
        if (!this.visitor.visible)
            return;

        const [treeX, groundY, size] = TREE_SITES[this.visitorTree];
        const elapsed = Math.max(0, (now.getTime() - visitorStart) / 1000);
        const climb = Math.min(1, elapsed / 8);
        const y = groundY - (groundY - (groundY - 120 * size)) * climb;
        this.visitor.set_position(width * treeX / 1000 - this.visitor.width / 2,
            height * y / 600 - this.visitor.height);
        this.visitor.queue_repaint();

        if (climb >= 1 && !this.visitorClimbed) {
            this.visitorClimbed = true;
            for (const [index, home] of this.birdHomes.entries()) {
                if (home !== this.visitorTree)
                    continue;
                const destination = pickUnoccupiedTree([this.visitorTree], Math.random, TREE_SITES.length);
                if (destination === null)
                    continue;
                const actor = this.birds[index];
                const [toX, toY] = birdPerchPosition(destination, actor, width, height);
                this.birdFlights[index] = {
                    fromX: actor.x, fromY: actor.y, toX, toY, startedAt: t,
                };
                this.birdHomes[index] = destination;
            }
        }
    }
}
