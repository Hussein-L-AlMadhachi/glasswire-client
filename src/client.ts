interface RPCResponse<T = any> {
    success: boolean;
    data?: T;
    error?: string;
    code?: number;
    noResponse?: boolean;
}

// used for protocol version compatibility for future changes in RPC protocol
const api_version = 2

export interface RPCConfig {
    url: string;
}

export class RPC {
    public url: string;

    private auth_callback = async () => { }

    [key: string]: any;

    constructor(url: string | RPCConfig) {
        const urlString = typeof url === 'string' ? url : url.url;
        this.url = urlString.endsWith("/") ? urlString.slice(0, -1) : urlString;
    }

    load(...method: string[]): void {
        for (const name of method) {
            this[name] = (...args: any[]) => this.call(name, args);
        }
    }

    async call<T = any>(name: string, params: any[]): Promise<T> {
        let response: Response;

        try {
            response = await fetch(`${this.url}/call`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ method: name, params, version: api_version }),
            });
        } catch (e) {
            throw new Error(`RPC Network Error while calling ${name} from ${this.url}: ${e}`);
        }

        let data: RPCResponse<T> | { error: string } | null = null;
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
            try {
                data = await response.json();
            } catch (e) {
                // ignore invalid json
            }
        }

        if (!response.ok) {
            if (response.status === 403) {
                await this.auth_callback();
            }
            
            const errorMsg = data?.error ? data.error : `${response.status} ${response.statusText}`;
            throw new Error(`RPC function error from backend: ${name}()\t ${errorMsg}`);
        }

        if (!data) {
            throw new Error(`RPC function error from backend: ${name}()\t No JSON response`);
        }

        if ('success' in data && !data.success) {
            throw new Error(`RPC function error from backend: ${name}()\t ${data.error?.toString()}`);
        }

        return (data as RPCResponse<T>).data as T;
    }
}

