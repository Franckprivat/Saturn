import { hashLockCode, verifyLockCode } from './chat-lock';
import { exportDate } from './conversations.service';

describe('code secret des discussions verrouillées', () => {
  it('vérifie le bon code et refuse les autres', () => {
    const stored = hashLockCode('2580');
    expect(stored).not.toContain('2580');
    expect(verifyLockCode('2580', stored)).toBe(true);
    expect(verifyLockCode('0000', stored)).toBe(false);
    expect(verifyLockCode('', stored)).toBe(false);
    expect(verifyLockCode('abcd', stored)).toBe(false);
    expect(verifyLockCode('2580', null)).toBe(false);
  });

  it('sale chaque empreinte différemment', () => {
    expect(hashLockCode('1234')).not.toEqual(hashLockCode('1234'));
  });
});

describe('export de discussion', () => {
  it("date les messages à l'heure de l'appareil", () => {
    const d = new Date('2027-01-01T13:07:00.000Z');
    expect(exportDate(d)).toBe('01/01/2027 13:07');
    // Paris en hiver : getTimezoneOffset() = -60
    expect(exportDate(d, -60)).toBe('01/01/2027 14:07');
  });
});
