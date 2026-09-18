/**
 * YouTube TV Desktop Client.
 * Copyright (c) 2021 Marcos Rodríguez Yélamo <marcosylrg@gmail.com>
 *
 * MIT License
 * For more information, visit https://github.com/marcosrg9/YouTubeTV.
 */

import { app } from 'electron';
import { Renderer } from './renderers/main/main.renderer';
import { VotServices } from './services/vot-services';

class Main {
    public renderer!: Renderer;

    private readonly votServices = new VotServices();
    private shutdownComplete = false;
    private shutdownStarted = false;

    constructor() {
        app.setName('YouTube TV');
        app.commandLine.appendSwitch('remote-debugging-address', '127.0.0.1');
        app.commandLine.appendSwitch('remote-debugging-port', '9222');

        if (!app.requestSingleInstanceLock()) {
            app.quit();
            return;
        }

        app.on('second-instance', () => {
            this.renderer?.focus();
        });

        app.on('before-quit', (event) => {
            if (this.shutdownComplete) return;
            event.preventDefault();
            if (this.shutdownStarted) return;
            this.shutdownStarted = true;
            void this.votServices.stop().finally(() => {
                this.shutdownComplete = true;
                app.quit();
            });
        });

        app.on('window-all-closed', () => app.quit());

        void app.whenReady().then(async () => {
            try {
                await this.votServices.start();
            } catch (error) {
                console.error('[VOT] desktop services failed to start', error);
            }

            this.renderer = new Renderer();
        });
    }
}

export default new Main();
