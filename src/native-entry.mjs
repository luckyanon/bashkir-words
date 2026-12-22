import { Capacitor, registerPlugin, SystemBars, SystemBarType, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Preferences } from '@capacitor/preferences';
import { Haptics } from '@capacitor/haptics';
window.Capacitor = Capacitor;
if (Capacitor.isNativePlatform()) {
  SystemBars.setStyle({bar: SystemBarType.StatusBar, style: SystemBarsStyle.Dark}).catch(() => {});
}
const BackgroundMotion=registerPlugin('BackgroundMotion');
const DailyGift=registerPlugin('DailyGift');
window.BashkirNativePlugins = { App, Preferences, Haptics, BackgroundMotion, DailyGift };
import('./main.mjs').catch(() => {
  document.querySelector('#app').textContent = 'Не удалось запустить игру. Обновите Android System WebView.';
});

