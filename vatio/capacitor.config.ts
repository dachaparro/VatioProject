import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'co.edu.poli.vatio',
  appName: 'Vatio',
  webDir: 'dist/vatio/browser',
  android: {
    // Android 15 dibuja la app detrás de la barra de estado; Capacitor ajusta los márgenes.
    adjustMarginsForEdgeToEdge: 'auto',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      launchAutoHide: true,
      backgroundColor: '#14245C',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      backgroundColor: '#14245C',
      style: 'DARK',
      overlaysWebView: false,
    },
    LocalNotifications: {
      iconColor: '#2346D3',
    },
  },
};

export default config;
