import { readFile } from 'node:fs/promises';
import { platform } from 'node:os';
import { join } from 'node:path';
import { app, BrowserWindow, Menu, nativeImage } from 'electron';

const YOUTUBE_TV_URL =
    'https://www.youtube.com/tv?env_forceFullAnimation=1&env_enableWebSpeech=1&env_enableVoice=1#/';

const YOUTUBE_TV_USER_AGENT =
    'LG Browser/8.00.00 (webOS.TV-2022), _TV_O18/23.20.35 (LG, OLED65C4RLA.DRUQLJP, wireless)';

const CONFIG_KEY = 'ytaf-configuration';

function isKioskLaunch(): boolean {
    return (
        platform() === 'linux' &&
        (process.argv.includes('-kiosk') ||
            process.argv.includes('--kiosk') ||
            Boolean(process.env.SteamGameId))
    );
}

export class Renderer {
    private readonly window: BrowserWindow;
    private userScript = '';

    constructor() {
        Menu.setApplicationMenu(null);
        const kiosk = isKioskLaunch();

        this.window = new BrowserWindow({
            width: 1280,
            height: 800,
            titleBarStyle: platform() === 'darwin' ? 'hiddenInset' : 'default',
            autoHideMenuBar: true,
            fullscreen: kiosk,
            kiosk,
            fullscreenable: true,
            title: 'YouTube TV',
            backgroundColor: '#000000',
            icon: nativeImage.createFromPath(join(app.getAppPath(), 'build', 'icon.png')),
            webPreferences: {
                nodeIntegration: false,
                webSecurity: true,
                contextIsolation: true,
                sandbox: true
            }
        });

        this.window.webContents.setUserAgent(YOUTUBE_TV_USER_AGENT);
        this.window.webContents.on('dom-ready', () => {
            void this.injectUserScript();
        });
        this.window.webContents.on('before-input-event', (event, input) => {
            const key = input.key.toUpperCase();
            const devTools = key === 'F12' || (input.control && input.shift && key === 'I');

            if (devTools) {
                event.preventDefault();
                this.toggleDevTools();
            } else if (key === 'F10') {
                event.preventDefault();
                void this.dispatchRemoteKey(404, 'Green', 'Green');
            } else if (key === 'F9') {
                event.preventDefault();
                void this.dispatchRemoteKey(48, '0', 'Digit0');
            } else if (key === 'F5') {
                event.preventDefault();
                this.window.webContents.reload();
            } else if (key === 'F11') {
                event.preventDefault();
                this.window.setKiosk(false);
                this.window.setFullScreen(!this.window.isFullScreen());
            }
        });
        this.window.webContents.on('render-process-gone', (_event, details) => {
            console.error('[Renderer] process exited', details.reason, details.exitCode);
        });
        this.window.on('closed', () => app.quit());

        void this.window.loadURL(YOUTUBE_TV_URL, {
            userAgent: YOUTUBE_TV_USER_AGENT
        });
    }

    public focus(): void {
        if (this.window.isMinimized()) this.window.restore();
        this.window.show();
        this.window.focus();
    }

    private toggleDevTools(): void {
        if (this.window.webContents.isDevToolsOpened()) {
            this.window.webContents.closeDevTools();
        } else {
            this.window.webContents.openDevTools({ mode: 'right', activate: true });
        }
    }

    private async prepareDesktopShortcuts(): Promise<void> {
        await this.window.webContents.executeJavaScript(
            `(() => {
                const key = ${JSON.stringify(CONFIG_KEY)};
                let config = {};
                try { config = JSON.parse(localStorage.getItem(key) || '{}') || {}; }
                catch { config = {}; }
                if (!config.shortcut_key_0 || config.shortcut_key_0 === 'none') {
                    config.shortcut_key_0 = 'toggle_voice_over_translation';
                    localStorage.setItem(key, JSON.stringify(config));
                }
            })()`
        );
    }

    private async injectUserScript(): Promise<void> {
        try {
            if (!this.userScript) {
                this.userScript = await readFile(join(__dirname, 'userScript.js'), 'utf8');
            }
            await this.prepareDesktopShortcuts();
            const prefix = `(() => {
                if (window.__ytafSteamDeckInjected) return 'already-injected';
                Object.defineProperty(window, '__ytafSteamDeckInjected', {
                    value: true,
                    configurable: false,
                    enumerable: false,
                    writable: false
                });
            `;
            const suffix = `\nreturn 'injected';\n})()`;
            await this.window.webContents.executeJavaScript(
                prefix + this.userScript + suffix,
                true
            );
        } catch (error) {
            console.error('[Renderer] user script injection failed', error);
        }
    }

    private dispatchRemoteKey(keyCode: number, key: string, code: string): Promise<unknown> {
        return this.window.webContents.executeJavaScript(
            `(() => {
                const target = document.activeElement || document.body || document.documentElement;
                if (!target) return false;
                const event = new KeyboardEvent('keydown', {
                    key: ${JSON.stringify(key)},
                    code: ${JSON.stringify(code)},
                    bubbles: true,
                    cancelable: true
                });
                for (const property of ['keyCode', 'which', 'charCode']) {
                    Object.defineProperty(event, property, { get: () => ${keyCode} });
                }
                return target.dispatchEvent(event);
            })()`
        );
    }

    public set urlByDial(value: string) {
        if (typeof value !== 'string' || value.length < 1) return;
        this.window.setKiosk(false);
        this.window.setFullScreen(true);
        void this.window.loadURL(YOUTUBE_TV_URL + value, {
            userAgent: YOUTUBE_TV_USER_AGENT
        });
    }
}
