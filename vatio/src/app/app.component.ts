import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { addIcons } from 'ionicons';
import {
  add,
  addCircleOutline,
  alertCircle,
  alertCircleOutline,
  barChartOutline,
  bulbOutline,
  cameraOutline,
  checkmarkCircle,
  checkmarkCircleOutline,
  chevronForward,
  cloudUploadOutline,
  downloadOutline,
  flashOutline,
  gameControllerOutline,
  homeOutline,
  imagesOutline,
  laptopOutline,
  notificationsOutline,
  phonePortraitOutline,
  remove,
  restaurantOutline,
  settingsOutline,
  shirtOutline,
  snowOutline,
  speedometerOutline,
  thermometerOutline,
  timeOutline,
  trashOutline,
  tvOutline,
  warning,
  warningOutline,
  waterOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-root',
  imports: [IonApp, IonRouterOutlet],
  template: `<ion-app><ion-router-outlet></ion-router-outlet></ion-app>`,
})
export class AppComponent {
  constructor(router: Router) {
    addIcons({
      add,
      addCircleOutline,
      alertCircle,
      alertCircleOutline,
      barChartOutline,
      bulbOutline,
      cameraOutline,
      checkmarkCircle,
      checkmarkCircleOutline,
      chevronForward,
      cloudUploadOutline,
      downloadOutline,
      flashOutline,
      gameControllerOutline,
      homeOutline,
      imagesOutline,
      laptopOutline,
      notificationsOutline,
      phonePortraitOutline,
      remove,
      restaurantOutline,
      settingsOutline,
      shirtOutline,
      snowOutline,
      speedometerOutline,
      thermometerOutline,
      timeOutline,
      trashOutline,
      tvOutline,
      warning,
      warningOutline,
      waterOutline,
    });
    // Barra de estado con el azul de la marca y texto claro.
    if (Capacitor.isNativePlatform()) {
      StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined);
      StatusBar.setBackgroundColor({ color: '#14245C' }).catch(() => undefined);
    }
    // Al tocar una notificación se abre el Inicio (flujo de navegación).
    LocalNotifications.addListener('localNotificationActionPerformed', () => {
      router.navigateByUrl('/tabs/inicio');
    }).catch(() => undefined);
  }
}
