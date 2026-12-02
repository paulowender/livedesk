import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {bird, cloud, dog, drawing, landscape, leaf, person, tree, TREE_SITES} from './park.js';
import {LeafFall, LEAF_LIMIT} from './leaves.js';
import {MODES, SEASONS, seasonForDate} from './seasons.js';

export default class ParqueVivo extends Extension {
    enable() {
        this.keyboard = Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
        this.settings = this.getSettings();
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
        this.keyboard = null;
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
        this.landscape = drawing(width, height, (cr, w, h) => landscape(cr, w, h, this.season));
        this.scene.add_child(this.landscape);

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
        this.personState = {};
        this.person = drawing(50 * unit, 79 * unit, (cr, w, h) => person(cr, w, h, this.personState));
        this.scene.add_child(this.person);
        this.dogState = {};
        this.dog = drawing(78 * unit, 46 * unit, (cr, w, h) => dog(cr, w, h, this.dogState));
        this.scene.add_child(this.dog);
        this.birds = Array.from({length: 4}, (_, index) => {
            const actor = drawing(20 * unit, 15 * unit, (cr, w, h) => bird(cr, w, h, this.t + index * 0.16));
            this.scene.add_child(actor);
            return actor;
        });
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
        const visitButton = new St.Button({
            label: 'Interagir', can_focus: true, style_class: 'parque-vivo-control',
            accessible_name: 'Interagir com o parque em tamanho real.',
        });
        visitButton.connect('clicked', () => this.openVisit(monitor));
        toolbar.add_child(visitButton);
        this.frame.add_child(toolbar);
        this.preview = new St.Button({
            child: clone,
            can_focus: true,
            accessible_name: 'Parque Vivo. Mostrar a área de trabalho ou voltar às janelas.',
            style_class: 'parque-vivo-image',
        });
        this.preview.connect('clicked', () => this.toggleDesktop());
        this.frame.add_child(this.preview);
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

    toggleDesktop() {
        // shortcut: usa Super+D, configurado no Zorin de teste, adaptar ao atalho do usuário ao distribuir.
        for (const [key, state] of [
            [Clutter.KEY_Super_L, Clutter.KeyState.PRESSED],
            [Clutter.KEY_d, Clutter.KeyState.PRESSED],
            [Clutter.KEY_d, Clutter.KeyState.RELEASED],
            [Clutter.KEY_Super_L, Clutter.KeyState.RELEASED],
        ])
            this.keyboard.notify_keyval(GLib.get_monotonic_time(), key, state);
    }

    animate() {
        if (!this.scene)
            return;

        const {width, height} = this.scene;
        const t = (GLib.get_monotonic_time() - this.startedAt) / 1e6;
        this.t = t;
        if (t >= this.nextSeasonCheck) {
            this.nextSeasonCheck = t + 60;
            this.updateSeason();
        }
        const dt = Math.min(0.15, t - (this.lastFrame ?? t));
        this.lastFrame = t;
        const wind = 0.76 + 0.35 * Math.sin(t * 0.47) + 0.14 * Math.sin(t * 1.73);
        for (const cloud of this.clouds) {
            const span = width + cloud.actor.width;
            cloud.x = (cloud.x + dt * wind * height * 0.021 * cloud.speed) % span;
            cloud.actor.set_position(cloud.x - cloud.actor.width, cloud.y);
        }
        for (const [index, tree] of this.trees.entries())
            tree.rotation_angle_z = wind * (1.2 + Math.sin(t * 1.35 + index) * 1.1);

        this.animateLeaves(t, dt, wind);

        const dogPhase = t % 24;
        const walking = dogPhase < 10 || (dogPhase >= 13 && dogPhase < 23);
        const dogProgress = dogPhase < 13 ? Math.min(dogPhase, 10) / 10 : Math.max(23 - dogPhase, 0) / 10;
        const dogX = 0.25 + dogProgress * 0.5;
        Object.assign(this.dogState, {t, walking, direction: dogPhase < 13 ? 1 : -1});
        this.dog.set_position(width * dogX - this.dog.width / 2, height * 0.8 - this.dog.height);
        this.dog.queue_repaint();

        const stroll = (t + 4) % 48;
        const sitting = stroll >= 11 && stroll < 22;
        let personX;
        if (stroll < 11)
            personX = 0.25 + 0.302 * stroll / 11;
        else if (stroll < 22)
            personX = 0.552;
        else if (stroll < 33)
            personX = 0.552 + 0.23 * (stroll - 22) / 11;
        else
            personX = 0.782 - 0.532 * (stroll - 33) / 15;
        Object.assign(this.personState, {t, sitting, direction: stroll < 33 ? 1 : -1});
        const personY = sitting ? 0.721 : 0.754 + Math.sin(personX * 6) * 0.012;
        this.person.set_position(width * personX - this.person.width / 2, height * personY - this.person.height);
        this.person.queue_repaint();

        const flight = (t % 30) / 20;
        for (const [index, actor] of this.birds.entries()) {
            const x = flight * 1.23 - 0.06 - index * 0.027;
            actor.set_position(width * x, height * (0.34 - flight * 0.14 + Math.sin(t * 0.8) * 0.018 + index * 0.017));
            actor.queue_repaint();
        }
    }
}
