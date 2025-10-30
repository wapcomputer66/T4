export interface NetworkStatus {
  isOnline: boolean;
  connectionType?: string;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
}

class NetworkDetector {
  private listeners: ((status: NetworkStatus) => void)[] = [];
  private currentStatus: NetworkStatus = {
    isOnline: navigator.onLine
  };
  private checkInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.setupEventListeners();
    this.startPeriodicCheck();
  }

  private setupEventListeners() {
    window.addEventListener('online', () => {
      this.updateStatus({ ...this.currentStatus, isOnline: true });
    });

    window.addEventListener('offline', () => {
      this.updateStatus({ ...this.currentStatus, isOnline: false });
    });
  }

  private startPeriodicCheck() {
    // Check every 3 seconds
    this.checkInterval = setInterval(async () => {
      const status = await this.checkNetworkStatus();
      this.updateStatus(status);
    }, 3000);
  }

  private async checkNetworkStatus(): Promise<NetworkStatus> {
    try {
      // Get connection info if available
      const connection = (navigator as any).connection || 
                        (navigator as any).mozConnection || 
                        (navigator as any).webkitConnection;

      // Basic connectivity check using multiple methods
      const checks = [
        this.fetchWithTimeout('/api/health', 2000),
        this.fetchWithTimeout('https://httpbin.org/json', 3000),
        this.pingCheck()
      ];

      const results = await Promise.allSettled(checks);
      const hasConnection = results.some(result => 
        result.status === 'fulfilled' && result.value === true
      );

      const status: NetworkStatus = {
        isOnline: hasConnection,
        connectionType: connection?.type,
        effectiveType: connection?.effectiveType,
        downlink: connection?.downlink,
        rtt: connection?.rtt
      };

      return status;
    } catch (error) {
      console.log('Network check failed:', error);
      return {
        isOnline: false,
        connectionType: undefined,
        effectiveType: undefined,
        downlink: undefined,
        rtt: undefined
      };
    }
  }

  private async fetchWithTimeout(url: string, timeout: number): Promise<boolean> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        method: 'HEAD',
        signal: controller.signal,
        cache: 'no-cache'
      });
      clearTimeout(timeoutId);
      return response.ok || response.status === 0; // 0 for CORS opaque responses
    } catch (error) {
      clearTimeout(timeoutId);
      return false;
    }
  }

  private async pingCheck(): Promise<boolean> {
    return new Promise((resolve) => {
      const img = new Image();
      const timeout = setTimeout(() => {
        img.src = '';
        resolve(false);
      }, 2000);

      img.onload = () => {
        clearTimeout(timeout);
        resolve(true);
      };

      img.onerror = () => {
        clearTimeout(timeout);
        resolve(false);
      };

      // Use a reliable CDN for ping
      img.src = `https://www.google.com/favicon.ico?t=${Date.now()}`;
    });
  }

  private updateStatus(status: NetworkStatus) {
    const statusChanged = status.isOnline !== this.currentStatus.isOnline;
    this.currentStatus = status;
    
    if (statusChanged) {
      this.listeners.forEach(listener => listener(status));
    }
  }

  public getStatus(): NetworkStatus {
    return this.currentStatus;
  }

  public addListener(listener: (status: NetworkStatus) => void) {
    this.listeners.push(listener);
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index > -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  public forceCheck() {
    this.checkNetworkStatus().then(status => {
      this.updateStatus(status);
    });
  }

  public destroy() {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }
    this.listeners = [];
  }
}

export const networkDetector = new NetworkDetector();