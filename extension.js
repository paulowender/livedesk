import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {getAppFavorites} from 'resource:///org/gnome/shell/ui/appFavorites.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {bird, dog, drawing, landscape, person} from './park.js';

const BUTTON_WIDTH = 40;
const BUTTON_SPACING = 4;

export default class ParqueVivo extends Extension {
    enable() {
        this.keyboard = Clutter.get_default_backend().get_default_seat()
            .create_virtual_device(Clutter.InputDeviceType.KEYBOARD_DEVICE);
        this.startedAt = GLib.get_monotonic_time();
        this.favorites = getAppFavorites();
        this.favoritesSignal = this.favorites.connect('changed', () => this.refreshFavorites());
        this.monitorSignal = Main.layoutManager.connect('monitors-changed', () => this.setupScene());
        if (Main.layoutManager._startingUp) {
            this.startupSignal = Main.layoutManager.connect('startup-complete', () => {
                Main.layoutManager.disconnect(this.startupSignal);
                this.startupSignal = 0;
                Main.overview.hide();
            });
        }
        this.setupScene();
        this.animation = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 50, () => {
            this.animate();
            this.updateLauncher();
            return GLib.SOURCE_CONTINUE;
        });
    }

    disable() {
        if (this.animation)
            GLib.Source.remove(this.animation);
        if (this.monitorSignal)
            Main.layoutManager.disconnect(this.monitorSignal);
        if (this.startupSignal)
            Main.layoutManager.disconnect(this.startupSignal);
        this.favorites?.disconnect(this.favoritesSignal);
        this.favorites = null;
        this.animation = this.monitorSignal = this.startupSignal = 0;
        this.clearScene();
        this.keyboard = null;
    }

    clearScene() {
        if (this.launcher) {
            Main.layoutManager.removeChrome(this.launcher);
            this.launcher.destroy();
        }
        this.launcher = this.favoriteRow = this.favoriteScroll = null;
        if (this.preview) {
            Main.layoutManager.removeChrome(this.preview);
            this.preview.destroy();
        }
        this.scene?.destroy();
        this.preview = this.scene = null;
        this.dog = this.person = this.birds = null;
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
        this.scene.add_child(drawing(width, height, landscape));

        const unit = height / 600;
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
        this.animate();

        const previewWidth = Math.min(204, Math.round(width / 5));
        const previewHeight = Math.round(previewWidth * height / width);
        const clone = new Clutter.Clone({source: this.scene, width: previewWidth, height: previewHeight});
        this.preview = new St.Button({
            child: clone,
            can_focus: true,
            accessible_name: 'Parque Vivo. Mostrar a área de trabalho ou voltar às janelas.',
            style: 'padding: 3px; border: 1px solid #d9c9a5; border-radius: 5px; background: #171e1b;',
        });
        this.preview.set_position(x + width - previewWidth - 25, y + 78);
        this.preview.connect('clicked', () => this.toggleDesktop());
        Main.layoutManager.addTopChrome(this.preview, {trackFullscreen: true});
        this.setupLauncher(monitor);
        this.updateLauncher();
    }

    setupLauncher(monitor) {
        this.launcher = new St.BoxLayout({style_class: 'parque-vivo-launcher', visible: false});
        this.favoriteRow = new St.BoxLayout({style: `spacing: ${BUTTON_SPACING}px;`});
        this.favoriteScroll = new St.ScrollView({
            hscrollbar_policy: St.PolicyType.AUTOMATIC,
            vscrollbar_policy: St.PolicyType.NEVER,
            overlay_scrollbars: true,
        });
        this.favoriteScroll.set_child(this.favoriteRow);
        this.launcher.add_child(this.favoriteScroll);

        const actions = [
            ['view-app-grid-symbolic', 'Todos os aplicativos', () => Main.overview.showApps()],
            ['preferences-system-notifications-symbolic', 'Notificações e calendário', () => Main.panel.toggleCalendar()],
            ['emblem-system-symbolic', 'Configurações rápidas', () => Main.panel.toggleQuickSettings()],
        ];
        const actionRow = new St.BoxLayout({style: `spacing: ${BUTTON_SPACING}px;`});
        for (const [icon_name, name, activate] of actions)
            actionRow.add_child(this.launcherButton(new St.Icon({icon_name, icon_size: 20}), name, activate));
        this.launcher.add_child(actionRow);

        const updatePosition = () => {
            const workArea = Main.layoutManager.getWorkAreaForMonitor(monitor.index);
            this.launcher.set_position(
                Math.round(workArea.x + (workArea.width - this.launcher.width) / 2),
                Math.round(workArea.y + workArea.height - this.launcher.height - 20),
            );
        };
        this.launcher.connect('notify::allocation', updatePosition);
        global.display.connectObject('workareas-changed', updatePosition, this.launcher);
        Main.layoutManager.addTopChrome(this.launcher, {trackFullscreen: true});
        this.refreshFavorites();
    }

    launcherButton(icon, name, activate) {
        const button = new St.Button({
            style_class: 'parque-vivo-launcher-button',
            width: BUTTON_WIDTH,
            child: icon,
            accessible_name: name,
            can_focus: true,
            track_hover: true,
        });
        button.connect('clicked', activate);
        return button;
    }

    refreshFavorites() {
        if (!this.favoriteRow)
            return;
        this.favoriteRow.destroy_all_children();
        const apps = this.favorites.getFavorites();
        for (const app of apps)
            this.favoriteRow.add_child(this.launcherButton(app.create_icon_texture(29), app.get_name(), () => app.activate()));
        const naturalWidth = Math.max(0, apps.length * (BUTTON_WIDTH + BUTTON_SPACING) - BUTTON_SPACING);
        this.favoriteScroll.width = Math.min(naturalWidth, Math.max(0, Main.layoutManager.primaryMonitor.width - 190));
        this.favoriteScroll.visible = apps.length > 0;
    }

    updateLauncher() {
        if (!this.launcher)
            return;
        const overview = Main.overview.visible;
        this.preview.visible = !overview;
        const primary = Main.layoutManager.primaryIndex;
        const windowOnDesktop = global.get_window_actors().some(actor => {
            const window = actor.meta_window;
            const type = window.get_window_type();
            return actor.mapped && window.get_monitor() === primary &&
                (type === Meta.WindowType.NORMAL || type === Meta.WindowType.DIALOG ||
                    type === Meta.WindowType.MODAL_DIALOG || type === Meta.WindowType.UTILITY);
        });
        this.launcher.visible = !overview && !windowOnDesktop;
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
