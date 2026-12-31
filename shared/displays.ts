export interface DisplayInfo {
  id: number;
  /** Nome do monitor no Windows, se houver. */
  label: string;
  width: number;
  height: number;
  primary: boolean;
  /** É o monitor em que a janela do VIceStation está agora. */
  app: boolean;
}
