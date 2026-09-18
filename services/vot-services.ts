import { ChildProcess, spawn } from 'node:child_process';
import {
    chmodSync,
    closeSync,
    existsSync,
    mkdirSync,
    openSync,
    renameSync,
    statSync
} from 'node:fs';
import { get as httpGet } from 'node:http';
import { join } from 'node:path';
import { app } from 'electron';

type ServiceName = 'vot-proxy' | 'vot-audio' | 'vot-pairing';

const SERVICES: ReadonlyArray<{ name: ServiceName; port: number }> = [
    { name: 'vot-proxy', port: 8766 },
    { name: 'vot-audio', port: 8767 },
    { name: 'vot-pairing', port: 8768 }
];

const wait = (milliseconds: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

function health(port: number, expectedService: ServiceName): Promise<boolean> {
    return new Promise((resolve) => {
        const request = httpGet(
            {
                host: '127.0.0.1',
                port,
                path: '/health',
                timeout: 750
            },
            (response) => {
                const chunks: Buffer[] = [];
                response.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
                response.on('end', () => {
                    try {
                        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
                        resolve(response.statusCode === 200 && body.service === expectedService);
                    } catch {
                        resolve(false);
                    }
                });
            }
        );
        request.on('timeout', () => request.destroy());
        request.on('error', () => resolve(false));
    });
}

export class VotServices {
    private readonly children = new Map<ServiceName, ChildProcess>();
    private stopping = false;
    private logDescriptor: number | null = null;

    private serviceRoot(): string {
        return app.isPackaged
            ? join(process.resourcesPath, 'vot-service')
            : join(__dirname, '..', 'vot-service');
    }

    private dataRoot(): string {
        return join(app.getPath('userData'), 'vot');
    }

    private openLog(dataRoot: string): number {
        const logFile = join(dataRoot, 'services.log');
        if (existsSync(logFile) && statSync(logFile).size > 2 * 1024 * 1024) {
            const previousLog = join(dataRoot, 'services.previous.log');
            if (existsSync(previousLog)) {
                // Opening with truncation keeps cleanup recoverable and scoped
                // to this application's own log directory.
                closeSync(openSync(previousLog, 'w', 0o600));
            }
            renameSync(logFile, previousLog);
        }
        const descriptor = openSync(logFile, 'a', 0o600);
        chmodSync(logFile, 0o600);
        return descriptor;
    }

    async start(): Promise<void> {
        const serviceRoot = this.serviceRoot();
        const dataRoot = this.dataRoot();
        const cacheRoot = join(dataRoot, 'audio-cache');
        const secretRoot = join(dataRoot, 'secrets');
        const secretFile = join(secretRoot, 'yandex-oauth.json');

        for (const directory of [dataRoot, cacheRoot, secretRoot]) {
            mkdirSync(directory, { recursive: true, mode: 0o700 });
            chmodSync(directory, 0o700);
        }

        this.logDescriptor = this.openLog(dataRoot);
        const environment: NodeJS.ProcessEnv = {
            ...process.env,
            ELECTRON_RUN_AS_NODE: '1',
            VOT_AUDIO_PLATFORM: 'desktop',
            VOT_AUDIO_CACHE_DIR: cacheRoot,
            VOT_AUDIO_MPG123_BIN: '/usr/bin/mpg123',
            VOT_AUDIO_OUTPUT_MODULE: 'pulse',
            VOT_YANDEX_SECRET_FILE: secretFile
        };

        for (const service of SERVICES) {
            if (await health(service.port, service.name)) continue;
            const script = join(serviceRoot, `${service.name}.cjs`);
            if (!existsSync(script)) {
                throw new Error(`VOT service is missing: ${script}`);
            }
            const child = spawn(process.execPath, [script], {
                cwd: serviceRoot,
                env: environment,
                stdio: ['ignore', this.logDescriptor, this.logDescriptor]
            });
            this.children.set(service.name, child);
            child.once('exit', () => this.children.delete(service.name));
        }

        const deadline = Date.now() + 12_000;
        for (const service of SERVICES) {
            while (!(await health(service.port, service.name))) {
                if (Date.now() >= deadline) {
                    throw new Error(`${service.name} did not become ready`);
                }
                await wait(150);
            }
        }
    }

    async stop(): Promise<void> {
        if (this.stopping) return;
        this.stopping = true;
        const children = [...this.children.values()];
        for (const child of children) {
            if (child.exitCode === null) child.kill('SIGTERM');
        }
        await Promise.race([
            Promise.all(
                children.map(
                    (child) =>
                        new Promise<void>((resolve) => {
                            if (child.exitCode !== null) resolve();
                            else child.once('exit', () => resolve());
                        })
                )
            ),
            wait(3_000)
        ]);
        for (const child of children) {
            if (child.exitCode === null) child.kill('SIGKILL');
        }
        this.children.clear();
        if (this.logDescriptor !== null) {
            closeSync(this.logDescriptor);
            this.logDescriptor = null;
        }
    }
}
