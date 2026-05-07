/**
 * HTTP-based webcam capture and streaming utility.
 * Captures frames from the browser camera via getUserMedia(),
 * sends them as JPEG over HTTP POST, and receives processed frames.
 */

export interface WebcamConfig {
  width?: number;
  height?: number;
  facingMode?: "user" | "environment";
  fps?: number;
}

export interface HttpConfig {
  url: string;
}

export type FrameCallback = (frameDataUrl: string, fps: number) => void;
export type StatusCallback = (status: ConnectionStatus) => void;

export type ConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "error"
  | "camera_denied";

const DEFAULT_WEBCAM: WebcamConfig = {
  width: 640,
  height: 480,
  facingMode: "user",
  fps: 10,
};

const DEFAULT_HTTP: HttpConfig = {
  url: "http://localhost:8000/tryon",
};

export class TryOnStream {
  private webcamConfig: Required<WebcamConfig>;
  private httpConfig: Required<HttpConfig>;

  private mediaStream: MediaStream | null = null;
  private videoElement: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private canvasCtx: CanvasRenderingContext2D | null = null;
  
  private captureInterval: ReturnType<typeof setInterval> | null = null;
  
  private onFrame: FrameCallback | null = null;
  private onStatus: StatusCallback | null = null;
  private _status: ConnectionStatus = "disconnected";
  private _isCapturing = false;
  private _isProcessing = false;
  private _frameCount = 0;
  private _lastFpsTime = performance.now();

  constructor(
    webcamConfig: WebcamConfig = {},
    httpConfig: HttpConfig = { url: DEFAULT_HTTP.url }
  ) {
    this.webcamConfig = { ...DEFAULT_WEBCAM, ...webcamConfig } as Required<WebcamConfig>;
    this.httpConfig = { ...DEFAULT_HTTP, ...httpConfig } as Required<HttpConfig>;
  }

  get status(): ConnectionStatus {
    return this._status;
  }

  get isCapturing(): boolean {
    return this._isCapturing;
  }

  async start(
    onFrame: FrameCallback,
    onStatus: StatusCallback,
    videoElement?: HTMLVideoElement
  ): Promise<void> {
    this.onFrame = onFrame;
    this.onStatus = onStatus;

    this.canvas = document.createElement("canvas");
    this.canvas.width = this.webcamConfig.width;
    this.canvas.height = this.webcamConfig.height;
    this.canvasCtx = this.canvas.getContext("2d");

    await this.startCamera(videoElement);
    
    this.setStatus("connected");
    this.startCapture();
  }

  stop(): void {
    this.stopCapture();
    this.stopCamera();
    this.setStatus("disconnected");
  }

  private async startCamera(videoEl?: HTMLVideoElement): Promise<void> {
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: this.webcamConfig.width },
          height: { ideal: this.webcamConfig.height },
          facingMode: this.webcamConfig.facingMode,
        },
        audio: false,
      });

      this.videoElement = videoEl || document.createElement("video");
      this.videoElement.srcObject = this.mediaStream;
      this.videoElement.playsInline = true;
      this.videoElement.muted = true;
      await this.videoElement.play();
    } catch (err) {
      console.error("Camera access denied:", err);
      this.setStatus("camera_denied");
      throw err;
    }
  }

  private stopCamera(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.videoElement) {
      this.videoElement.srcObject = null;
      this.videoElement = null;
    }
  }

  private startCapture(): void {
    if (this._isCapturing) return;
    this._isCapturing = true;

    const intervalMs = Math.floor(1000 / this.webcamConfig.fps);
    this.captureInterval = setInterval(() => {
      this.captureAndSend();
    }, intervalMs);
  }

  private stopCapture(): void {
    this._isCapturing = false;
    if (this.captureInterval) {
      clearInterval(this.captureInterval);
      this.captureInterval = null;
    }
  }

  private captureAndSend(): void {
    if (
      !this.videoElement ||
      !this.canvasCtx ||
      !this.canvas ||
      this._isProcessing
    ) {
      return;
    }

    this.canvasCtx.drawImage(
      this.videoElement,
      0,
      0,
      this.canvas.width,
      this.canvas.height
    );

    this._isProcessing = true;
    this.canvas.toBlob((blob) => {
      if (!blob) {
        this._isProcessing = false;
        return;
      }

      const formData = new FormData();
      formData.append("file", blob, "frame.jpg");

      fetch(this.httpConfig.url, {
        method: "POST",
        body: formData,
      })
        .then((res) => {
          if (!res.ok) throw new Error("Network error");
          return res.blob();
        })
        .then((resultBlob) => {
          const resultUrl = URL.createObjectURL(resultBlob);
          
          this._frameCount++;
          const now = performance.now();
          let currentFps = 0;
          if (now - this._lastFpsTime >= 1000) {
            currentFps = this._frameCount / ((now - this._lastFpsTime) / 1000);
            this._frameCount = 0;
            this._lastFpsTime = now;
          }

          if (this.onFrame) {
            this.onFrame(resultUrl, currentFps);
          }
        })
        .catch((err) => {
          console.error("Try-on HTTP error:", err);
        })
        .finally(() => {
          this._isProcessing = false;
        });

    }, "image/jpeg", 0.7);
  }

  private setStatus(status: ConnectionStatus): void {
    this._status = status;
    this.onStatus?.(status);
  }
}

