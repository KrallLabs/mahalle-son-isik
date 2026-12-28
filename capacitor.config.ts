import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mahalle.sonisik',
  appName: 'Mahalle: Son Işık',
  webDir: 'dist/client',
  android: {
    allowMixedContent: false,
  },
};

export default config;
