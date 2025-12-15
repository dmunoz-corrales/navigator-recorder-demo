export interface AudioEncoder {
  encode(blob: Blob): Promise<Blob>;
  encodeSlice(
    blob: Blob,
    startTime: number
  ): Promise<{ blob: Blob; duration: number }>;
}

