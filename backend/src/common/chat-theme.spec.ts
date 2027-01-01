import { BadRequestException } from '@nestjs/common';
import { validateBubble, validateWallpaper } from './chat-theme';

describe('thème de discussion', () => {
  it('accepte les fonds illustrés, les couleurs unies et les photos', () => {
    expect(validateWallpaper('preset:cocoon')).toBe('preset:cocoon');
    expect(validateWallpaper('color:#E8DCCB')).toBe('color:#e8dccb');
    expect(
      validateWallpaper('url:/uploads/a.jpg#fit=cover&x=50&y=40&o=80'),
    ).toBe('url:/uploads/a.jpg#fit=cover&x=50&y=40&o=80');
    expect(validateWallpaper(null)).toBeNull();
    expect(validateWallpaper('')).toBeNull();
  });

  it('refuse les fonds dangereux ou mal formés', () => {
    for (const bad of [
      'url:javascript:alert(1)',
      'color:red',
      'preset:<x>',
      'url:data:image/png;base64,AA',
    ])
      expect(() => validateWallpaper(bad)).toThrow(BadRequestException);
  });

  it('valide la couleur des messages', () => {
    expect(validateBubble('#2563eb|#60a5fa')).toBe('#2563EB|#60A5FA');
    expect(validateBubble(null)).toBeNull();
    expect(() => validateBubble('blue')).toThrow(BadRequestException);
  });
});
