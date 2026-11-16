import "server-only";

export type ScanResult = "CLEAN" | "INFECTED" | "PENDING";

export interface ScannerPort {
  scan(buffer: Buffer): Promise<ScanResult>;
}

export class StubScanner implements ScannerPort {
  async scan(_buffer: Buffer): Promise<ScanResult> {
    void _buffer;
    return "CLEAN";
  }
}

export const scanner: ScannerPort = new StubScanner();
