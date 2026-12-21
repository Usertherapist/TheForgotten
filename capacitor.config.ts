import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.theforgotten.game',
  appName: 'THE FORGOTTEN',
  webDir: 'dist',
  backgroundColor: '#06090f',
  android: {
    allowMixedContent: false,
    backgroundColor: '#06090f',
    webContentsDebuggingEnabled: false,
  },
};

export default config;
