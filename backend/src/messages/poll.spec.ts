import { BadRequestException } from '@nestjs/common';
import { normalizePoll } from './messages.service';

describe('sondages : validation', () => {
  it('garde les options non vides et sans doublon, numérotées', () => {
    const poll = normalizePoll({
      question: '  Resto ce soir ? ',
      options: ['Pizza', ' ', 'pizza', 'Sushi', 42],
      multiple: true,
    });
    expect(poll).toEqual({
      question: 'Resto ce soir ?',
      options: [
        { id: 'o1', text: 'Pizza' },
        { id: 'o2', text: 'Sushi' },
      ],
      multiple: true,
    });
  });

  it('refuse un sondage sans question ou avec moins de deux options', () => {
    expect(() => normalizePoll({ question: '', options: ['a', 'b'] })).toThrow(
      BadRequestException,
    );
    expect(() => normalizePoll({ question: 'Q', options: ['a', 'A'] })).toThrow(
      BadRequestException,
    );
  });

  it('refuse plus de 12 options', () => {
    const options = Array.from({ length: 13 }, (_, i) => `Option ${i}`);
    expect(() => normalizePoll({ question: 'Q', options })).toThrow(
      BadRequestException,
    );
  });

  it('une seule réponse par défaut', () => {
    expect(normalizePoll({ question: 'Q', options: ['a', 'b'] }).multiple).toBe(
      false,
    );
  });
});
