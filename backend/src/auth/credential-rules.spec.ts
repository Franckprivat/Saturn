import {
  emailDomainAcceptsMail,
  isValidEmailFormat,
  nicknameProblem,
  passwordProblems,
} from './credential-rules';
import { promises as dns, type MxRecord } from 'dns';

describe('passwordProblems', () => {
  it('accepte un mot de passe complet', () => {
    expect(passwordProblems('Saturne2027!')).toEqual([]);
    expect(passwordProblems('Élan-vital9')).toEqual([]);
  });

  it('liste chaque règle manquante', () => {
    expect(passwordProblems('abc')).toEqual([
      'au moins 10 caractères',
      'une majuscule',
      'un chiffre',
      'un symbole (!, ?, #, @…)',
    ]);
    expect(passwordProblems('Motdepasse1')).toEqual([
      'un symbole (!, ?, #, @…)',
    ]);
    expect(passwordProblems('MOTDEPASSE1!')).toEqual(['une minuscule']);
  });

  it("ne compte pas l'espace comme un symbole", () => {
    expect(passwordProblems('Mot de passe 1')).toContain(
      'un symbole (!, ?, #, @…)',
    );
  });

  it('refuse une valeur absente', () => {
    expect(passwordProblems(undefined)).toHaveLength(1);
  });
});

describe('isValidEmailFormat', () => {
  it.each([
    'jean@exemple.com',
    'Jean.Dupont+tag@mail.exemple.fr',
    ' a_b@x.io ',
  ])('accepte %s', (email) => expect(isValidEmailFormat(email)).toBe(true));

  it.each([
    'jean',
    'jean@gmail',
    'a@b',
    '.jean@exemple.com',
    'jean.@exemple.com',
    'je..an@exemple.com',
    'jean@-exemple.com',
    'jean@exemple.c',
    'jean dupont@exemple.com',
    'jean@exemple.123',
  ])('refuse %s', (email) => expect(isValidEmailFormat(email)).toBe(false));
});

describe('nicknameProblem', () => {
  it('accepte lettres accentuées, chiffres, _ . -', () => {
    expect(nicknameProblem('léa_m.2-b')).toBeNull();
  });

  it('refuse trop court, trop long, espace et @', () => {
    expect(nicknameProblem('ab')).toMatch(/entre 3 et 30/);
    expect(nicknameProblem('a'.repeat(31))).toMatch(/entre 3 et 30/);
    expect(nicknameProblem('jean dupont')).toMatch(/pas d’espace/);
    expect(nicknameProblem('jean@x')).toMatch(/pas d’espace/);
    expect(nicknameProblem('')).toBe('Choisis un pseudo');
  });
});

describe('emailDomainAcceptsMail', () => {
  afterEach(() => jest.restoreAllMocks());
  const noRecord = Object.assign(new Error('nope'), { code: 'ENOTFOUND' });

  it('accepte un domaine avec MX', async () => {
    jest
      .spyOn(dns, 'resolveMx')
      .mockResolvedValue([{ exchange: 'mx.exemple.com', priority: 10 }]);
    await expect(emailDomainAcceptsMail('a@exemple.com')).resolves.toBe(true);
  });

  /** Le domaine de référence (gmail.com) a un MX, les autres selon `mx`. */
  function mockDns(mx: (domain: string) => Promise<MxRecord[]>) {
    jest
      .spyOn(dns, 'resolveMx')
      .mockImplementation((d) =>
        d === 'gmail.com'
          ? Promise.resolve([
              { exchange: 'gmail-smtp-in.l.google.com', priority: 5 },
            ])
          : mx(d),
      );
    jest.spyOn(dns, 'resolve4').mockRejectedValue(noRecord);
    jest.spyOn(dns, 'resolve6').mockRejectedValue(noRecord);
  }

  it("refuse un domaine qui n'existe pas", async () => {
    mockDns(() => Promise.reject(noRecord));
    await expect(emailDomainAcceptsMail('a@gmial.comm')).resolves.toBe(false);
  });

  it('refuse un MX nul (RFC 7505)', async () => {
    mockDns(() => Promise.resolve([{ exchange: '.', priority: 0 }]));
    await expect(emailDomainAcceptsMail('a@exemple.com')).resolves.toBe(false);
  });

  it('laisse passer quand le DNS ne connaît aucun domaine', async () => {
    jest.spyOn(dns, 'resolveMx').mockRejectedValue(noRecord);
    jest.spyOn(dns, 'resolve4').mockRejectedValue(noRecord);
    jest.spyOn(dns, 'resolve6').mockRejectedValue(noRecord);
    await expect(emailDomainAcceptsMail('a@gmial.comm')).resolves.toBe(true);
  });

  it('laisse passer quand le DNS est en panne', async () => {
    jest
      .spyOn(dns, 'resolveMx')
      .mockRejectedValue(Object.assign(new Error('x'), { code: 'ETIMEOUT' }));
    await expect(emailDomainAcceptsMail('a@exemple.com')).resolves.toBe(true);
  });
});
