import { isAllowedPushEndpoint } from './push-endpoint';

describe('isAllowedPushEndpoint', () => {
  it('accepte les services de push des navigateurs', () => {
    for (const url of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://web.push.apple.com/QGx',
      'https://wns2-par02p.notify.windows.com/w/?token=abc',
    ]) {
      expect(isAllowedPushEndpoint(url)).toBe(true);
    }
  });

  it('refuse les adresses internes et les imitations', () => {
    for (const url of [
      'https://localhost/push',
      'https://127.0.0.1/push',
      'https://10.0.0.5/push',
      'https://169.254.169.254/latest/meta-data',
      'http://fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com:8443/fcm/send/abc',
      'https://fcm.googleapis.com.attaquant.com/x',
      'https://evilfcm.googleapis.com.example/x',
      'https://user:pass@fcm.googleapis.com/x',
      'pas une url',
      42,
    ]) {
      expect(isAllowedPushEndpoint(url)).toBe(false);
    }
  });
});
